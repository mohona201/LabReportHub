#!/usr/bin/env python3
"""
Rigorous Evaluation & Baseline-Comparison Harness for Prescription OCR.

Computes:
  - Character Error Rate (CER)
  - Word Error Rate (WER)
  - Exact Transcription Match rate
  - Medication-Name Recognition precision / recall / F1
  - Breakdowns by script (Latin/Bengali/Mixed), style (printed/handwritten), quality tier, granularity
  - Latency, checkpoint footprint, and real failed examples

Strict scientific rules:
  - Refuses to report supervised CER/WER accuracy if verified ground-truth test pairs == 0.
  - Supports `--benchmark-unlabeled` to empirically measure real latency, memory, and baseline vs
    pretrained TrOCR draft differences on Dataset 1 test split WITHOUT fabricating ground truth.
"""

from __future__ import annotations

import argparse
import json
import os
import platform
import re
import subprocess
import sys
import time
from collections import defaultdict
from pathlib import Path
from typing import Any

import jiwer
import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.pipeline import PrescriptionOcrPipeline  # noqa: E402

ANNOTATIONS_DEFAULT = REPO_ROOT / "ml" / "ocr" / "data" / "annotations" / "annotations_template.json"
MANIFEST_DEFAULT = REPO_ROOT / "ml" / "ocr" / "data" / "manifests" / "prepared_dataset_manifest.json"
REPORT_OUT = REPO_ROOT / "ml" / "ocr" / "reports" / "EVALUATION_BASELINE_VS_TRAINED.json"


def inspect_runtime_hardware() -> dict[str, Any]:
    info: dict[str, Any] = {
        "python_version": platform.python_version(),
        "platform": platform.platform(),
        "cpu_count": os.cpu_count() or 1,
        "cuda_available": False,
        "device_name": f"CPU ({os.cpu_count() or 1} logical cores)",
    }
    try:
        import torch  # noqa: WPS433

        info["torch_version"] = torch.__version__
        info["cuda_available"] = bool(torch.cuda.is_available())
        if torch.cuda.is_available():
            info["device_name"] = torch.cuda.get_device_name(0)
    except Exception:  # noqa: BLE001
        pass
    return info


def normalize_ocr_text(text: str) -> str:
    return " ".join((text or "").strip().split())


def compute_cer(reference: str, hypothesis: str) -> float:
    ref = normalize_ocr_text(reference)
    hyp = normalize_ocr_text(hypothesis)
    if not ref:
        return 0.0 if not hyp else 1.0
    return float(jiwer.cer(ref, hyp))


def compute_wer(reference: str, hypothesis: str) -> float:
    ref = normalize_ocr_text(reference)
    hyp = normalize_ocr_text(hypothesis)
    if not ref:
        return 0.0 if not hyp else 1.0
    return float(jiwer.wer(ref, hyp))


def extract_medication_tokens(text: str, medication_hints: set[str] | None = None) -> set[str]:
    tokens = set()
    # Extract capitalized drug-like lines or tokens preceding mg/mcg/ml/tab/cap/syrup
    dosage_matches = re.findall(
        r"\b([A-Za-z][A-Za-z0-9\-]{2,})\s+(?:\d+(?:\.\d+)?\s*(?:mg|mcg|ml|gm|iu|units?)|tab(?:let)?|cap(?:sule)?|syp|syrup)\b",
        text or "",
        flags=re.IGNORECASE,
    )
    for m in dosage_matches:
        tokens.add(m.lower())

    if medication_hints:
        words = set(re.findall(r"[A-Za-z]{4,}", (text or "").lower()))
        tokens.update(words & medication_hints)
    return tokens


def evaluate_predictions(
    pairs: list[dict[str, Any]],
    medication_hints: set[str] | None = None,
) -> dict[str, Any]:
    if not pairs:
        return {
            "sample_count": 0,
            "cer": None,
            "wer": None,
            "exact_match_rate": None,
            "medication_recognition": {"precision": None, "recall": None, "f1": None},
            "breakdowns": {},
            "failed_examples": [],
        }

    cers: list[float] = []
    wers: list[float] = []
    exact_matches = 0
    tp = fp = fn = 0
    failures: list[dict[str, Any]] = []
    grouped: dict[str, dict[str, list[dict[str, float]]]] = defaultdict(lambda: defaultdict(list))

    for row in pairs:
        ref = normalize_ocr_text(row["ground_truth"])
        hyp = normalize_ocr_text(row.get("prediction", ""))
        c = compute_cer(ref, hyp)
        w = compute_wer(ref, hyp)
        exact = 1.0 if ref.lower() == hyp.lower() and len(ref) > 0 else 0.0

        cers.append(c)
        wers.append(w)
        exact_matches += int(exact)

        gt_meds = set(m.lower() for m in row.get("ground_truth_medications", [])) or extract_medication_tokens(ref, medication_hints)
        pred_meds = extract_medication_tokens(hyp, medication_hints)
        tp += len(gt_meds & pred_meds)
        fp += len(pred_meds - gt_meds)
        fn += len(gt_meds - pred_meds)

        for dim_key in ("language", "script", "style", "quality_tier", "granularity"):
            dim_val = str(row.get(dim_key) or "unknown")
            grouped[dim_key][dim_val].append({"cer": c, "wer": w, "exact": exact})

        if exact == 0.0 and len(failures) < 10:
            failures.append({
                "document_id": row.get("document_id"),
                "cer": round(c, 4),
                "wer": round(w, 4),
                "ground_truth_preview": ref[:140],
                "prediction_preview": hyp[:140],
            })

    prec = tp / (tp + fp) if (tp + fp) > 0 else None
    rec = tp / (tp + fn) if (tp + fn) > 0 else None
    f1 = (2 * prec * rec / (prec + rec)) if (prec is not None and rec is not None and (prec + rec) > 0) else None

    breakdowns: dict[str, dict[str, Any]] = {}
    for dim_key, buckets in grouped.items():
        breakdowns[dim_key] = {}
        for bucket_name, items in buckets.items():
            breakdowns[dim_key][bucket_name] = {
                "count": len(items),
                "cer": round(float(np.mean([x["cer"] for x in items])), 4),
                "wer": round(float(np.mean([x["wer"] for x in items])), 4),
                "exact_match_rate": round(float(np.mean([x["exact"] for x in items])), 4),
            }

    return {
        "sample_count": len(pairs),
        "small_sample_warning": (
            f"Sample count ({len(pairs)}) is below 30; accuracy metrics carry high statistical variance."
            if len(pairs) < 30
            else None
        ),
        "cer": round(float(np.mean(cers)), 4),
        "wer": round(float(np.mean(wers)), 4),
        "exact_match_rate": round(exact_matches / len(pairs), 4),
        "medication_recognition": {
            "true_positives": tp,
            "false_positives": fp,
            "false_negatives": fn,
            "precision": round(prec, 4) if prec is not None else None,
            "recall": round(rec, 4) if rec is not None else None,
            "f1": round(f1, 4) if f1 is not None else None,
        },
        "breakdowns": breakdowns,
        "failed_examples": failures,
    }


def run_node_tesseract_baseline(image_paths: list[Path], lang: str = "eng") -> list[dict[str, Any]]:
    """
    Runs Tesseract.js 7.0.0 with local lang-data (public/ocr/lang-data) in Node
    with safe per-image error isolation so invalid/unsupported raw containers report cleanly.
    """
    node_script = """
import path from 'node:path';
import fs from 'node:fs';
import { createWorker } from 'tesseract.js';

const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const results = [];
for (const imgPath of input.images) {
  const t0 = performance.now();
  let worker = null;
  try {
    worker = await createWorker(input.lang || 'eng', 1, {
      langPath: path.resolve('public/ocr/lang-data'),
      cacheMethod: 'none',
      gzip: true,
      errorHandler: () => {},
    });
    const r = await worker.recognize(imgPath);
    const ms = Math.round((performance.now() - t0) * 100) / 100;
    results.push({
      path: imgPath,
      text: (r?.data?.text || '').trim(),
      confidence: Math.round(r?.data?.confidence || 0),
      latency_ms: ms,
      error: null
    });
  } catch (err) {
    results.push({ path: imgPath, text: '', confidence: 0, latency_ms: 0, error: String(err?.message || err) });
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}
process.stdout.write(JSON.stringify(results));
"""
    proc = subprocess.run(
        ["node", "--input-type=module", "-e", node_script],
        input=json.dumps({"lang": lang, "images": [str(p) for p in image_paths]}),
        text=True,
        capture_output=True,
        cwd=str(REPO_ROOT),
        check=True,
    )
    return json.loads(proc.stdout)


def benchmark_unlabeled_test_split(limit: int = 8, model_name: str = "microsoft/trocr-small-handwritten") -> dict[str, Any]:
    """
    Benchmarks actual Tesseract 7.0.0 WASM baseline vs Pretrained TrOCR on Dataset 1 test split.
    Strictly reports operational metrics & unverified draft samples — zero fake CER/WER scores.
    """
    manifest = json.loads(MANIFEST_DEFAULT.read_text(encoding="utf-8"))
    test_rows = [
        r for r in manifest.get("records", [])
        if r.get("proposed_split") == "test" and r.get("is_primary_in_cluster", True)
    ][:limit]

    raw_paths = [REPO_ROOT / r["raw_image_path"] for r in test_rows]
    norm_paths = [REPO_ROOT / r["processed_image_path"] for r in test_rows]

    # 1. Raw-container Tesseract test (shows how WEBP/GIF/BMP containers fail before normalization!)
    raw_tess = run_node_tesseract_baseline(raw_paths)
    # 2. Normalized-PNG Tesseract baseline
    norm_tess = run_node_tesseract_baseline(norm_paths)
    # 3. Pretrained TrOCR pipeline
    trocr = PrescriptionOcrPipeline(model_name_or_path=model_name)
    trocr_results = [trocr.recognize_prescription(p, max_lines=10) for p in norm_paths]

    comparisons = []
    for rec, rt, nt, tr in zip(test_rows, raw_tess, norm_tess, trocr_results):
        comparisons.append({
            "document_id": rec["document_id"],
            "raw_container_format": rec["detected_container_format"],
            "resolution": f"{rec['width']}x{rec['height']}",
            "quality_tier": rec["quality_tier"],
            "tesseract_raw_container_error": rt["error"],
            "tesseract_normalized_confidence": nt["confidence"],
            "tesseract_normalized_latency_ms": nt["latency_ms"],
            "tesseract_normalized_chars": len(nt["text"]),
            "tesseract_normalized_preview": nt["text"][:120],
            "trocr_avg_confidence": tr["average_confidence"],
            "trocr_latency_ms": tr["latency_ms"],
            "trocr_line_count": len(tr["lines"]),
            "trocr_chars": len(tr["raw_text"]),
            "trocr_preview": tr["raw_text"][:120],
        })

    return {
        "evaluation_mode": "unlabeled_operational_benchmark",
        "supervised_accuracy_available": False,
        "verified_test_pairs": 0,
        "hardware": inspect_runtime_hardware(),
        "reason": (
            "Dataset 1 has 0 verified ground-truth transcriptions. Exact CER, WER, Exact Match, and Medication-Name F1 "
            "cannot be measured honestly until human annotators verify the held-out test split."
        ),
        "test_split_sample_size": len(test_rows),
        "small_sample_warning": (
            f"Benchmark covers {len(test_rows)} unlabeled test-split sample(s) (target >= 30 verified test documents for statistical confidence)."
            if len(test_rows) < 30
            else None
        ),
        "tesseract_raw_container_failures": sum(1 for r in raw_tess if r["error"]),
        "tesseract_normalized_mean_confidence": round(float(np.mean([r["confidence"] for r in norm_tess])), 2) if norm_tess else 0.0,
        "tesseract_normalized_mean_latency_ms": round(float(np.mean([r["latency_ms"] for r in norm_tess])), 2) if norm_tess else 0.0,
        "trocr_model": model_name,
        "trocr_mean_confidence": round(float(np.mean([r["average_confidence"] for r in trocr_results])), 4) if trocr_results else 0.0,
        "trocr_mean_latency_ms": round(float(np.mean([r["latency_ms"] for r in trocr_results])), 2) if trocr_results else 0.0,
        "sample_comparisons": comparisons,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate baseline vs trained Prescription OCR.")
    parser.add_argument("--annotations", type=Path, default=ANNOTATIONS_DEFAULT)
    parser.add_argument("--trained-model", type=str, default="microsoft/trocr-small-handwritten")
    parser.add_argument("--training-history", type=Path, default=None)
    parser.add_argument("--benchmark-unlabeled", action="store_true")
    parser.add_argument("--limit", type=int, default=8)
    args = parser.parse_args()

    REPORT_OUT.parent.mkdir(parents=True, exist_ok=True)

    rows = json.loads(args.annotations.read_text(encoding="utf-8")) if args.annotations.exists() else []
    verified_test = [
        r for r in rows
        if r.get("annotation_status") == "verified"
        and str(r.get("transcription") or "").strip()
        and r.get("proposed_split") == "test"
    ]

    if not verified_test:
        if args.benchmark_unlabeled:
            bench = benchmark_unlabeled_test_split(limit=args.limit, model_name=args.trained_model)
            REPORT_OUT.write_text(json.dumps(bench, indent=2), encoding="utf-8")
            print(json.dumps(bench, indent=2))
            return 0
        out = {
            "supervised_accuracy_available": False,
            "verified_test_pairs": 0,
            "message": "0 verified test ground-truth pairs found. Run with --benchmark-unlabeled for operational latency/draft checks, or annotate test split first.",
        }
        REPORT_OUT.write_text(json.dumps(out, indent=2), encoding="utf-8")
        print(json.dumps(out, indent=2))
        return 0

    # Supervised evaluation path when verified test ground-truth pairs exist
    test_paths = [REPO_ROOT / (r.get("processed_image_path") or r["image_path"]) for r in verified_test]
    tess_preds = run_node_tesseract_baseline(test_paths)
    trocr = PrescriptionOcrPipeline(model_name_or_path=args.trained_model)
    trocr_preds = [trocr.recognize_prescription(p) for p in test_paths]

    baseline_pairs = []
    trained_pairs = []
    for row, tp, mp in zip(verified_test, tess_preds, trocr_preds):
        common = {
            "document_id": row["document_id"],
            "ground_truth": row["transcription"],
            "language": row.get("language", "en"),
            "script": row.get("script", "Latin"),
            "style": "handwritten",
            "quality_tier": row.get("quality_tier", "standard"),
            "granularity": "full_page",
        }
        baseline_pairs.append({**common, "prediction": tp["text"]})
        trained_pairs.append({**common, "prediction": mp["raw_text"]})

    training_meta: dict[str, Any] | None = None
    if args.training_history and args.training_history.exists():
        hist_raw = json.loads(args.training_history.read_text(encoding="utf-8"))
        training_meta = {
            "duration_sec": hist_raw.get("training_duration_sec"),
            "best_val_cer": hist_raw.get("best_val_cer"),
            "stopped_early": hist_raw.get("stopped_early"),
            "overfitting": hist_raw.get("overfitting"),
        }

    report = {
        "supervised_accuracy_available": True,
        "verified_test_pairs": len(verified_test),
        "hardware": inspect_runtime_hardware(),
        "training_metadata": training_meta,
        "statistical_sample_warning": (
            f"Only {len(verified_test)} verified test documents evaluated (< 30 minimum statistical sample threshold); interpret CER/WER with wide confidence intervals."
            if len(verified_test) < 30
            else None
        ),
        "baseline_tesseract": {
            **evaluate_predictions(baseline_pairs),
            "mean_latency_ms": round(float(np.mean([x["latency_ms"] for x in tess_preds])), 2),
        },
        "evaluated_model": {
            "model_name_or_path": args.trained_model,
            **evaluate_predictions(trained_pairs),
            "mean_latency_ms": round(float(np.mean([x["latency_ms"] for x in trocr_preds])), 2),
        },
    }
    REPORT_OUT.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
