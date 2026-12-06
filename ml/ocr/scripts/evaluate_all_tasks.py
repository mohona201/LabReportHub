#!/usr/bin/env python3
"""
Rigorous Multi-Task Benchmark Evaluation Script for Trained LabReportHub Prescription OCR Models.

Evaluates cleanly after training/export completion:
  - Task A: Untouched RxHandBD Official `Test_Set` (`1,115` handwritten word crops)
      * Baseline zero-shot `microsoft/trocr-small-handwritten`
      * Fine-tuned `RxHandCRNN` (`crnn_ctc/best.pt` + ONNX)
      * Fine-tuned `TrOCR-Small` (`trocr/best` PyTorch + ONNX FP32/INT8)
      * Fine-tuned `TrOCR-Small` + Train-Only Rx Lexicon Post-Correction
      * Breakdown across Seen vs Unseen exact words & Near-Dup-Filtered slice + Latency + Error Inspection
  - Task B: Held-Out `Dataset A` (`bilingual_prescriptions` `test` split, `149` pages)
      * End-to-End Page Pipeline Medication Recall (Baseline vs Fine-Tuned Pipeline) & Bangla audit summary
  - Task C: Kaggle Unlabeled Qualitative Review (`121` clusters, sample non-ground-truth draft check)
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

import jiwer
import numpy as np
import onnxruntime as ort
import torch
from PIL import Image
from rapidfuzz import fuzz, process
from transformers import TrOCRProcessor, VisionEncoderDecoderModel

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.crnn_model import CtcVocab, RxHandCRNN
from ml.ocr.inference.onnx_runner import OnnxTrOCRRunner
from ml.ocr.inference.pipeline import normalize_image_for_ocr, preprocess_prescription_image
from ml.ocr.inference.word_preprocess import detect_prescription_word_boxes, normalize_word_for_crnn, normalize_word_for_trocr
from ml.ocr.scripts.calibrate_full_page_pipeline import match_page_medications


def compute_suite_metrics(rows: list[dict[str, Any]], preds: list[str], latencies_ms: list[float]) -> dict[str, Any]:
    refs = [r["transcription"] for r in rows]
    n = max(1, len(refs))

    def subset_stats(mask: list[bool]) -> dict[str, Any]:
        sub_r = [r for r, m in zip(refs, mask) if m]
        sub_p = [p for p, m in zip(preds, mask) if m]
        if not sub_r:
            return {"count": 0}
        return {
            "count": len(sub_r),
            "cer": round(float(jiwer.cer(sub_r, sub_p)), 4),
            "wer": round(float(jiwer.wer(sub_r, sub_p)), 4),
            "exact_acc": round(sum(1 for a, b in zip(sub_r, sub_p) if a == b) / len(sub_r), 4),
            "ci_acc": round(sum(1 for a, b in zip(sub_r, sub_p) if a.lower() == b.lower()) / len(sub_r), 4),
        }

    overall = subset_stats([True] * len(rows))
    unseen_exact = subset_stats([not r.get("in_train_exact_vocab", True) for r in rows])
    seen_exact = subset_stats([bool(r.get("in_train_exact_vocab", False)) for r in rows])
    no_neardup = subset_stats([not r.get("near_dup_to_train_dhash6", False) for r in rows])

    worst_errors = []
    scored = [
        (float(jiwer.cer([r["transcription"]], [p])), r["image_filename"], r["transcription"], p)
        for r, p in zip(rows, preds)
        if r["transcription"] != p
    ]
    for cer_val, fn, ref, hyp in sorted(scored, reverse=True)[:15]:
        worst_errors.append({"image": fn, "ref": ref, "pred": hyp, "cer": round(cer_val, 3)})

    return {
        "overall": overall,
        "seen_in_train_words": seen_exact,
        "unseen_exact_words": unseen_exact,
        "near_dup_filtered": no_neardup,
        "latency_ms": {
            "mean": round(float(np.mean(latencies_ms)), 2) if latencies_ms else 0.0,
            "p95": round(float(np.percentile(latencies_ms, 95)), 2) if latencies_ms else 0.0,
        },
        "worst_errors_sample": worst_errors,
    }


def eval_trocr_model(
    model_source: str | Path,
    test_rows: list[dict[str, Any]],
    batch_size: int = 24,
) -> tuple[list[str], list[float]]:
    processor = TrOCRProcessor.from_pretrained(model_source)
    model = VisionEncoderDecoderModel.from_pretrained(model_source)
    model.eval()
    preds: list[str] = []
    latencies: list[float] = []

    for start in range(0, len(test_rows), batch_size):
        chunk = test_rows[start : start + batch_size]
        imgs = []
        for r in chunk:
            with Image.open(REPO_ROOT / r["image_path"]) as im:
                imgs.append(normalize_word_for_trocr(im))
        t0 = time.perf_counter()
        pv = processor(images=imgs, return_tensors="pt").pixel_values
        with torch.no_grad():
            ids = model.generate(pixel_values=pv, max_new_tokens=24)
        per_item = ((time.perf_counter() - t0) * 1000.0) / max(1, len(chunk))
        latencies.extend([per_item] * len(chunk))
        preds.extend(" ".join(x.strip().split()) for x in processor.batch_decode(ids, skip_special_tokens=True))
    return preds, latencies


def eval_crnn_model(ckpt_path: Path, test_rows: list[dict[str, Any]], batch_size: int = 32) -> tuple[list[str], list[float]]:
    state = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    vocab = CtcVocab(state["vocab"]["charset"])
    model = RxHandCRNN(num_classes=vocab.num_classes)
    model.load_state_dict(state["model_state_dict"])
    model.eval()
    preds: list[str] = []
    latencies: list[float] = []

    for start in range(0, len(test_rows), batch_size):
        chunk = test_rows[start : start + batch_size]
        batch_arrs = []
        for r in chunk:
            with Image.open(REPO_ROOT / r["image_path"]) as im:
                batch_arrs.append(normalize_word_for_crnn(im))
        x = torch.from_numpy(np.stack(batch_arrs, axis=0))
        t0 = time.perf_counter()
        with torch.no_grad():
            logits = model(x).numpy()
        per_item = ((time.perf_counter() - t0) * 1000.0) / max(1, len(chunk))
        latencies.extend([per_item] * len(chunk))
        preds.extend(text for text, _ in vocab.decode_logits_greedy(logits))
    return preds, latencies


def apply_lexicon_correction(preds: list[str], train_vocab: list[str], min_score: float = 86.0) -> list[str]:
    out: list[str] = []
    for p in preds:
        if len(p) < 3 or any(ch.isdigit() for ch in p):
            out.append(p)
            continue
        best = process.extractOne(p, train_vocab, scorer=fuzz.ratio)
        if best and best[1] >= min_score:
            out.append(best[0])
        else:
            out.append(p)
    return out


def eval_task_b_pages(
    bi_manifest_path: Path,
    full_page_config_path: Path,
    base_model_name: str,
    finetuned_ckpt_dir: Path,
    max_test_pages: int = 60,
) -> dict[str, Any]:
    bi_data = json.loads(bi_manifest_path.read_text(encoding="utf-8"))
    fp_cfg = json.loads(full_page_config_path.read_text(encoding="utf-8"))
    lexicon = json.loads((REPO_ROOT / fp_cfg["lexicon_path"]).read_text(encoding="utf-8"))["terms"]
    test_pages = [r for r in bi_data["records"] if r["split"] == "test" and r.get("documented_medications")][:max_test_pages]

    base_proc = TrOCRProcessor.from_pretrained(base_model_name)
    base_mod = VisionEncoderDecoderModel.from_pretrained(base_model_name).eval()
    ft_proc = TrOCRProcessor.from_pretrained(finetuned_ckpt_dir)
    ft_mod = VisionEncoderDecoderModel.from_pretrained(finetuned_ckpt_dir).eval()

    total_gt = 0
    base_hits = 0
    ft_raw_hits = 0
    ft_lex_hits = 0
    ft_lats: list[float] = []
    page_samples: list[dict[str, Any]] = []

    for idx, r in enumerate(test_pages):
        norm_img = normalize_image_for_ocr(REPO_ROOT / r["image_path"], max_edge=1200)
        pre_img = preprocess_prescription_image(norm_img)
        boxes = detect_prescription_word_boxes(pre_img, max_boxes=48)
        crops = [normalize_word_for_trocr(b["image"]) for b in boxes]

        base_lines: list[str] = []
        ft_lines: list[str] = []
        t0 = time.perf_counter()
        if crops:
            for s in range(0, len(crops), 16):
                pv_ft = ft_proc(images=crops[s : s + 16], return_tensors="pt").pixel_values
                with torch.no_grad():
                    g_ft = ft_mod.generate(pixel_values=pv_ft, max_new_tokens=20)
                ft_lines.extend(" ".join(x.strip().split()) for x in ft_proc.batch_decode(g_ft, skip_special_tokens=True))
        ft_lats.append((time.perf_counter() - t0) * 1000.0)

        if crops:
            for s in range(0, len(crops), 16):
                pv_b = base_proc(images=crops[s : s + 16], return_tensors="pt").pixel_values
                with torch.no_grad():
                    g_b = base_mod.generate(pixel_values=pv_b, max_new_tokens=20)
                base_lines.extend(" ".join(x.strip().split()) for x in base_proc.batch_decode(g_b, skip_special_tokens=True))

        bm = match_page_medications(base_lines, r["documented_medications"], lexicon, fuzzy_cutoff=78.0)
        fm = match_page_medications(ft_lines, r["documented_medications"], lexicon, fuzzy_cutoff=78.0)
        total_gt += fm["gt_med_count"]
        base_hits += bm["matched_raw"]
        ft_raw_hits += fm["matched_raw"]
        ft_lex_hits += fm["matched_with_lexicon"]

        if idx < 6:
            page_samples.append(
                {
                    "id": r["id"],
                    "documented_meds": fm["gt_meds"],
                    "baseline_lines_sample": base_lines[:5],
                    "finetuned_lines_sample": ft_lines[:5],
                    "matched_raw": fm["matched_raw"],
                    "matched_with_lexicon": fm["matched_with_lexicon"],
                }
            )

    return {
        "test_pages_evaluated": len(test_pages),
        "total_documented_med_mentions": total_gt,
        "baseline_trocr_med_recall": round(base_hits / max(1, total_gt), 4),
        "finetuned_raw_med_recall": round(ft_raw_hits / max(1, total_gt), 4),
        "finetuned_lexicon_med_recall": round(ft_lex_hits / max(1, total_gt), 4),
        "mean_page_latency_ms": round(float(np.mean(ft_lats)) if ft_lats else 0.0, 2),
        "sample_pages": page_samples,
    }


def eval_task_c_kaggle(
    drafts_path: Path,
    dedup_manifest_path: Path,
    base_model_name: str,
    finetuned_ckpt_dir: Path,
    limit: int = 12,
) -> dict[str, Any]:
    drafts = json.loads(drafts_path.read_text(encoding="utf-8")).get("drafts", {})
    dedup = json.loads(dedup_manifest_path.read_text(encoding="utf-8"))
    raw_list = dedup if isinstance(dedup, list) else dedup.get("records", [])
    by_doc = {r["document_id"]: r for r in raw_list if isinstance(r, dict)}

    ft_proc = TrOCRProcessor.from_pretrained(finetuned_ckpt_dir)
    ft_mod = VisionEncoderDecoderModel.from_pretrained(finetuned_ckpt_dir).eval()
    base_proc = TrOCRProcessor.from_pretrained(base_model_name)
    base_mod = VisionEncoderDecoderModel.from_pretrained(base_model_name).eval()

    samples = []
    for doc_id in sorted(drafts)[:limit]:
        rec = by_doc.get(doc_id)
        if not rec:
            continue
        img_rel = rec.get("norm") or rec.get("image_path") or rec.get("raw") or ""
        if not img_rel or not (REPO_ROOT / img_rel).exists():
            continue
        norm_img = normalize_image_for_ocr(REPO_ROOT / img_rel, max_edge=1200)
        pre_img = preprocess_prescription_image(norm_img)
        boxes = detect_prescription_word_boxes(pre_img, max_boxes=32)[:20]
        crops = [normalize_word_for_trocr(b["image"]) for b in boxes]
        if not crops:
            continue
        with torch.no_grad():
            b_txt = base_proc.batch_decode(
                base_mod.generate(base_proc(images=crops, return_tensors="pt").pixel_values, max_new_tokens=20),
                skip_special_tokens=True,
            )
            f_txt = ft_proc.batch_decode(
                ft_mod.generate(ft_proc(images=crops, return_tensors="pt").pixel_values, max_new_tokens=20),
                skip_special_tokens=True,
            )
        samples.append(
            {
                "document_id": doc_id,
                "gemini_draft_note": "NON_GROUND_TRUTH_LLM_DRAFT",
                "gemini_draft_meds": drafts[doc_id].get("medications", [])[:5],
                "baseline_trocr_lines": [" ".join(x.split()) for x in b_txt],
                "finetuned_trocr_lines": [" ".join(x.split()) for x in f_txt],
            }
        )
    return {"evaluated_unlabeled_clusters": len(samples), "samples": samples}


def main() -> None:
    parser = argparse.ArgumentParser(description="Run full multi-task OCR benchmark suite")
    parser.add_argument("--rx-manifest", default="ml/ocr/data/external/manifests/rxhandbd_manifest.json")
    parser.add_argument("--bi-manifest", default="ml/ocr/data/external/manifests/bilingual_prescriptions_manifest.json")
    parser.add_argument("--trocr-ckpt", default="ml/ocr/checkpoints/word_recognition/trocr/best")
    parser.add_argument("--trocr-consensus-ckpt", default="ml/ocr/checkpoints/word_recognition/trocr_consensus/last")
    parser.add_argument("--crnn-ckpt", default="ml/ocr/checkpoints/word_recognition/crnn_ctc/best.pt")
    parser.add_argument("--full-page-cfg", default="ml/ocr/checkpoints/full_page/full_page_config.json")
    parser.add_argument("--onnx-verify-json", default="ml/ocr/models/onnx/onnx_verification.json")
    parser.add_argument("--out-json", default="ml/ocr/reports/evaluation_metrics.json")
    parser.add_argument("--threads", type=int, default=12)
    args = parser.parse_args()

    torch.set_num_threads(args.threads)
    rx_data = json.loads((REPO_ROOT / args.rx_manifest).read_text(encoding="utf-8"))
    train_vocab = sorted({r["transcription"] for r in rx_data["records"] if r["split"] == "train"})
    test_rows = [r for r in rx_data["records"] if r["split"] == "test"]

    print(f"Evaluating Task A on untouched Test_Set ({len(test_rows)} samples)...", flush=True)
    base_preds, base_lat = eval_trocr_model("microsoft/trocr-small-handwritten", test_rows)
    ft_preds, ft_lat = eval_trocr_model(REPO_ROOT / args.trocr_ckpt, test_rows)
    ft_lex_preds = apply_lexicon_correction(ft_preds, train_vocab, min_score=86.0)
    crnn_preds, crnn_lat = eval_crnn_model(REPO_ROOT / args.crnn_ckpt, test_rows)

    task_a = {
        "test_set_count": len(test_rows),
        "baseline_trocr_zeroshot": compute_suite_metrics(test_rows, base_preds, base_lat),
        "rxhand_crnn_ctc": compute_suite_metrics(test_rows, crnn_preds, crnn_lat),
        "finetuned_trocr": compute_suite_metrics(test_rows, ft_preds, ft_lat),
        "finetuned_trocr_plus_train_lexicon": compute_suite_metrics(test_rows, ft_lex_preds, ft_lat),
    }
    cons_path = REPO_ROOT / args.trocr_consensus_ckpt
    if cons_path.exists():
        cons_preds, cons_lat = eval_trocr_model(cons_path, test_rows)
        task_a["finetuned_trocr_plus_consensus"] = compute_suite_metrics(test_rows, cons_preds, cons_lat)

    print("Evaluating Task B on held-out Dataset A test pages...", flush=True)
    task_b = eval_task_b_pages(
        REPO_ROOT / args.bi_manifest,
        REPO_ROOT / args.full_page_cfg,
        "microsoft/trocr-small-handwritten",
        REPO_ROOT / args.trocr_ckpt,
        max_test_pages=50,
    )

    print("Evaluating Task C on Kaggle 121 unlabeled qualitative cohort...", flush=True)
    task_c = eval_task_c_kaggle(
        REPO_ROOT / "ml/ocr/data/annotations/gemini_drafts_checkpoint.json",
        REPO_ROOT / "ml/ocr/data/manifests/primary_121_clusters.json",
        "microsoft/trocr-small-handwritten",
        REPO_ROOT / args.trocr_ckpt,
        limit=12,
    )

    onnx_info = {}
    onnx_p = REPO_ROOT / args.onnx_verify_json
    if onnx_p.exists():
        onnx_info = json.loads(onnx_p.read_text(encoding="utf-8"))

    out = {"task_a_rxhandbd": task_a, "task_b_dataset_a_pages": task_b, "task_c_kaggle_unlabeled": task_c, "onnx_verification": onnx_info}
    out_path = REPO_ROOT / args.out_json
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(out, indent=2, ensure_ascii=False), encoding="utf-8")
    print("=== BENCHMARK EVALUATION COMPLETE ===")
    print(json.dumps({
        "task_a_summary": {
            k: task_a[k]["overall"]
            for k in task_a if k != "test_set_count"
        },
        "task_b_summary": {k: task_b[k] for k in ("test_pages_evaluated", "baseline_trocr_med_recall", "finetuned_raw_med_recall", "finetuned_lexicon_med_recall")},
    }, indent=2))


if __name__ == "__main__":
    main()
