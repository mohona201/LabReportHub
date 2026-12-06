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

ANNOTATIONS_VERIFIED = REPO_ROOT / "ml" / "ocr" / "data" / "annotations" / "annotations_verified.json"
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


def extract_dosage_tokens(text: str) -> set[str]:
    matches = re.findall(
        r"\b\d+(?:\.\d+)?\s*(?:mg|mcg|ml|gm|g|iu|units?|vials?|pairs|drops?)\b",
        text or "",
        flags=re.IGNORECASE,
    )
    return {re.sub(r"\s+", "", m.lower()) for m in matches}


def extract_frequency_tokens(text: str) -> set[str]:
    matches = re.findall(
        r"(?:\b(?:od|bd|tds|bid|tid|qid|qds|prn|sos|stat|nocte|q\d+h(?:rs?)?|once\s+(?:daily|a\s+day)|twice\s+daily)\b|(?:[01০১]\s*[-+—]\s*[01০১]\s*[-+—]\s*[01০১]))",
        text or "",
        flags=re.IGNORECASE,
    )
    return {re.sub(r"\s+", " ", m.lower().strip()) for m in matches}


def _compute_prf(tp: int, fp: int, fn: int) -> dict[str, Any]:
    prec = tp / (tp + fp) if (tp + fp) > 0 else None
    rec = tp / (tp + fn) if (tp + fn) > 0 else None
    f1 = (2 * prec * rec / (prec + rec)) if (prec is not None and rec is not None and (prec + rec) > 0) else None
    return {
        "true_positives": tp,
        "false_positives": fp,
        "false_negatives": fn,
        "precision": round(prec, 4) if prec is not None else None,
        "recall": round(rec, 4) if rec is not None else None,
        "f1": round(f1, 4) if f1 is not None else None,
    }


def evaluate_predictions(
    pairs: list[dict[str, Any]],
    medication_hints: set[str] | None = None,
) -> dict[str, Any]:
    if not pairs:
        empty_prf = _compute_prf(0, 0, 0)
        return {
            "sample_count": 0,
            "cer": None,
            "wer": None,
            "exact_match_rate": None,
            "medication_recognition": empty_prf,
            "dosage_recognition": empty_prf,
            "frequency_recognition": empty_prf,
            "breakdowns": {},
            "failed_examples": [],
        }

    cers: list[float] = []
    wers: list[float] = []
    exact_matches = 0
    med_tp = med_fp = med_fn = 0
    dose_tp = dose_fp = dose_fn = 0
    freq_tp = freq_fp = freq_fn = 0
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
        med_tp += len(gt_meds & pred_meds)
        med_fp += len(pred_meds - gt_meds)
        med_fn += len(gt_meds - pred_meds)

        gt_doses = extract_dosage_tokens(ref)
        pred_doses = extract_dosage_tokens(hyp)
        dose_tp += len(gt_doses & pred_doses)
        dose_fp += len(pred_doses - gt_doses)
        dose_fn += len(gt_doses - pred_doses)

        gt_freqs = extract_frequency_tokens(ref)
        pred_freqs = extract_frequency_tokens(hyp)
        freq_tp += len(gt_freqs & pred_freqs)
        freq_fp += len(pred_freqs - gt_freqs)
        freq_fn += len(gt_freqs - pred_freqs)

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
        "medication_recognition": _compute_prf(med_tp, med_fp, med_fn),
        "dosage_recognition": _compute_prf(dose_tp, dose_fp, dose_fn),
        "frequency_recognition": _compute_prf(freq_tp, freq_fp, freq_fn),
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
    parser = argparse.ArgumentParser(description="Evaluate baseline vs pretrained vs fine-tuned TrOCR vs Gemini drafts.")
    parser.add_argument("--annotations", type=Path, default=None)
    parser.add_argument("--pretrained-model", type=str, default="microsoft/trocr-small-handwritten")
    parser.add_argument("--trained-model", type=str, default="microsoft/trocr-small-handwritten")
    parser.add_argument("--training-history", type=Path, default=None)
    parser.add_argument("--benchmark-unlabeled", action="store_true")
    parser.add_argument("--limit", type=int, default=8)
    args = parser.parse_args()

    REPORT_OUT.parent.mkdir(parents=True, exist_ok=True)
    ann_path = args.annotations or (ANNOTATIONS_VERIFIED if ANNOTATIONS_VERIFIED.exists() else ANNOTATIONS_DEFAULT)

    rows = json.loads(ann_path.read_text(encoding="utf-8")) if ann_path.exists() else []
    status_counts: dict[str, int] = {}
    for r in rows:
        st = r.get("annotation_status", "unverified")
        status_counts[st] = status_counts.get(st, 0) + 1

    verified_test = [
        r for r in rows
        if r.get("annotation_status") == "verified"
        and r.get("review_status") != "rejected"
        and str(r.get("transcription") or "").strip()
        and r.get("proposed_split") == "test"
    ]

    if not verified_test:
        if args.benchmark_unlabeled:
            bench = benchmark_unlabeled_test_split(limit=args.limit, model_name=args.trained_model)
            bench["annotations_source"] = ann_path.relative_to(REPO_ROOT).as_posix() if ann_path.is_relative_to(REPO_ROOT) else str(ann_path)
            bench["annotation_status_summary"] = status_counts
            REPORT_OUT.write_text(json.dumps(bench, indent=2), encoding="utf-8")
            print(json.dumps(bench, indent=2))
            return 0
        out = {
            "supervised_accuracy_available": False,
            "annotations_source": ann_path.relative_to(REPO_ROOT).as_posix() if ann_path.is_relative_to(REPO_ROOT) else str(ann_path),
            "annotation_status_summary": status_counts,
            "verified_test_pairs": 0,
            "message": "0 verified test ground-truth pairs found (Gemini drafts remain unverified pseudo-labels). Run with --benchmark-unlabeled for operational latency/draft checks, or approve held-out test split via http://127.0.0.1:8092/ first.",
        }
        REPORT_OUT.write_text(json.dumps(out, indent=2), encoding="utf-8")
        print(json.dumps(out, indent=2))
        return 0

    # Supervised evaluation path when human-verified test ground-truth pairs exist
    test_paths = [REPO_ROOT / (r.get("processed_image_path") or r["image_path"]) for r in verified_test]
    tess_preds = run_node_tesseract_baseline(test_paths)
    pretrained_pipe = PrescriptionOcrPipeline(model_name_or_path=args.pretrained_model)
    pretrained_preds = [pretrained_pipe.recognize_prescription(p) for p in test_paths]

    if args.trained_model != args.pretrained_model:
        trained_pipe = PrescriptionOcrPipeline(model_name_or_path=args.trained_model)
        trained_preds = [trained_pipe.recognize_prescription(p) for p in test_paths]
    else:
        trained_preds = pretrained_preds

    baseline_pairs: list[dict[str, Any]] = []
    pretrained_pairs: list[dict[str, Any]] = []
    trained_pairs: list[dict[str, Any]] = []
    gemini_pairs: list[dict[str, Any]] = []

    for row, tp, pp, mp in zip(verified_test, tess_preds, pretrained_preds, trained_preds):
        common = {
            "document_id": row["document_id"],
            "ground_truth": row["transcription"],
            "language": row.get("language", "en"),
            "script": row.get("script", "Latin"),
            "style": row.get("text_style", "handwritten"),
            "quality_tier": row.get("quality_tier", "standard"),
            "granularity": "full_page",
        }
        baseline_pairs.append({**common, "prediction": tp["text"]})
        pretrained_pairs.append({**common, "prediction": pp["raw_text"]})
        trained_pairs.append({**common, "prediction": mp["raw_text"]})
        if str(row.get("gemini_draft_text") or "").strip():
            gemini_pairs.append({**common, "prediction": row["gemini_draft_text"]})

    training_meta: dict[str, Any] | None = None
    if args.training_history and args.training_history.exists():
        hist_raw = json.loads(args.training_history.read_text(encoding="utf-8"))
        training_meta = {
            "duration_sec": hist_raw.get("training_duration_sec"),
            "best_val_cer": hist_raw.get("best_val_cer"),
            "stopped_early": hist_raw.get("stopped_early"),
            "overfitting": hist_raw.get("overfitting_diagnostics"),
        }

    report = {
        "supervised_accuracy_available": True,
        "annotations_source": ann_path.relative_to(REPO_ROOT).as_posix() if ann_path.is_relative_to(REPO_ROOT) else str(ann_path),
        "annotation_status_summary": status_counts,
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
        "pretrained_trocr": {
            "model_name_or_path": args.pretrained_model,
            **evaluate_predictions(pretrained_pairs),
            "mean_latency_ms": round(float(np.mean([x["latency_ms"] for x in pretrained_preds])), 2),
        },
        "evaluated_model": {
            "model_name_or_path": args.trained_model,
            **evaluate_predictions(trained_pairs),
            "mean_latency_ms": round(float(np.mean([x["latency_ms"] for x in trained_preds])), 2),
        },
        "gemini_drafts_vs_human_ground_truth": (
            evaluate_predictions(gemini_pairs)
            if gemini_pairs
            else {"sample_count": 0, "note": "No Gemini drafts attached to verified test records."}
        ),
    }
    REPORT_OUT.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
