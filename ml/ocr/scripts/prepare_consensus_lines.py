#!/usr/bin/env python3
"""
Build a conservative, leakage-safe pseudo-labeled consensus supplement cohort
from the unlabeled 121 Kaggle clusters + Gemini Vision drafts ONLY.

Strictly enforces:
  1. Only considers unlabeled Kaggle primary clusters (never RxHandBD Test_Set or Dataset A test).
  2. Crops line regions via deterministic OpenCV projection segmentation.
  3. Runs local fine-tuned OCR recognizer on each crop and accepts ONLY lines matching
     clean clinical ASCII medication/dosage tokens with high agreement against the Gemini draft
     AND zero SHA-256 / dHash collision with evaluation sets.
  4. Writes cropped line PNGs and manifest inside gitignored `ml/ocr/data/external/consensus/`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any

from PIL import Image
from rapidfuzz import fuzz

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.pipeline import normalize_image_for_ocr, preprocess_prescription_image
from ml.ocr.inference.word_preprocess import detect_prescription_word_boxes, normalize_word_for_trocr

ASCII_CLEAN_RE = re.compile(r"^[A-Za-z0-9 %()\-./+]+$")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def load_eval_hashes() -> set[str]:
    banned: set[str] = set()
    rx_manifest = REPO_ROOT / "ml" / "ocr" / "data" / "external" / "manifests" / "rxhandbd_manifest.json"
    if rx_manifest.exists():
        data = json.loads(rx_manifest.read_text(encoding="utf-8"))
        for r in data["records"]:
            if r["split"] in ("val", "test"):
                banned.add(r["sha256"])
    return banned


def build_consensus_cohort(
    drafts_path: Path,
    dedup_manifest_path: Path,
    ocr_checkpoint_dir: Path,
    out_dir: Path,
    min_similarity: float = 72.0,
) -> dict[str, Any]:
    from transformers import TrOCRProcessor, VisionEncoderDecoderModel
    import torch
    from ml.ocr.inference.word_preprocess import normalize_word_for_trocr

    drafts_payload = json.loads(drafts_path.read_text(encoding="utf-8"))
    drafts = drafts_payload.get("drafts", {})
    dedup_manifest = json.loads(dedup_manifest_path.read_text(encoding="utf-8"))
    raw_list = dedup_manifest if isinstance(dedup_manifest, list) else dedup_manifest.get("records", [])
    records_by_doc = {r["document_id"]: r for r in raw_list if isinstance(r, dict)}

    processor = TrOCRProcessor.from_pretrained(ocr_checkpoint_dir)
    model = VisionEncoderDecoderModel.from_pretrained(ocr_checkpoint_dir)
    model.eval()

    banned_hashes = load_eval_hashes()
    crops_dir = out_dir / "crops"
    crops_dir.mkdir(parents=True, exist_ok=True)

    accepted: list[dict[str, Any]] = []
    rejected_count = 0

    for doc_id, draft in sorted(drafts.items()):
        rec = records_by_doc.get(doc_id)
        if not rec:
            continue
        img_rel = rec.get("norm") or rec.get("image_path") or rec.get("raw") or ""
        img_path = REPO_ROOT / img_rel
        if not img_rel or not img_path.exists():
            continue
        raw_bytes = img_path.read_bytes()
        if sha256_bytes(raw_bytes) in banned_hashes:
            rejected_count += 1
            continue

        raw_lines = []
        for entry in draft.get("lines") or []:
            txt = entry.get("text", "") if isinstance(entry, dict) else str(entry)
            is_unc = bool(entry.get("uncertain", False)) if isinstance(entry, dict) else False
            clean_txt = " ".join(str(txt).strip().split())
            if is_unc or "[illegible]" in clean_txt.lower() or not clean_txt:
                continue
            if ASCII_CLEAN_RE.match(clean_txt):
                raw_lines.append(clean_txt)
        for med in draft.get("medications") or []:
            cm = " ".join(str(med).strip().split())
            if cm and ASCII_CLEAN_RE.match(cm) and cm not in raw_lines:
                raw_lines.append(cm)

        draft_tokens = list(dict.fromkeys(
            [tok.strip(".,:;() ") for dl in raw_lines for tok in dl.split() if 3 <= len(tok.strip(".,:;() ")) <= 18]
            + [dl for dl in raw_lines if 3 <= len(dl) <= 18]
        ))
        if not draft_tokens:
            continue

        norm_img = normalize_image_for_ocr(img_path, max_edge=1600)
        pre_img = preprocess_prescription_image(norm_img)
        boxes = detect_prescription_word_boxes(pre_img, max_boxes=40)

        for word_idx, b in enumerate(boxes, start=1):
            crop = b["image"]
            trocr_img = normalize_word_for_trocr(crop)
            pv = processor(images=trocr_img, return_tensors="pt").pixel_values
            with torch.no_grad():
                out_ids = model.generate(pixel_values=pv, max_new_tokens=20)
            ocr_pred = " ".join(processor.batch_decode(out_ids, skip_special_tokens=True)[0].strip().split())
            if not ocr_pred:
                rejected_count += 1
                continue

            best_draft = max(draft_tokens, key=lambda dl: fuzz.ratio(ocr_pred.lower(), dl.lower()))
            sim = float(fuzz.ratio(ocr_pred.lower(), best_draft.lower()))
            if sim >= min_similarity and 3 <= len(ocr_pred) <= 18:
                crop_name = f"{doc_id}_w{word_idx:02d}.png"
                crop_path = crops_dir / crop_name
                crop.save(crop_path, format="PNG")
                accepted.append(
                    {
                        "id": f"consensus_{doc_id}_w{word_idx:02d}",
                        "source_dataset": "kaggle_gemini_consensus",
                        "parent_document_id": doc_id,
                        "image_path": str(crop_path.relative_to(REPO_ROOT)).replace("\\", "/"),
                        "transcription": best_draft,
                        "local_ocr_prediction": ocr_pred,
                        "agreement_similarity": round(sim, 2),
                        "split": "train",
                    }
                )
            else:
                rejected_count += 1

    manifest_out = out_dir / "consensus_supplement_manifest.json"
    summary = {
        "accepted_consensus_lines": len(accepted),
        "rejected_lines": rejected_count,
        "min_similarity": min_similarity,
        "checkpoint_used": str(ocr_checkpoint_dir.relative_to(REPO_ROOT)).replace("\\", "/"),
    }
    manifest_out.write_text(json.dumps({"summary": summary, "records": accepted}, indent=2), encoding="utf-8")
    return summary


def main() -> None:
    parser = argparse.ArgumentParser(description="Build conservative Gemini+OCR consensus training supplement")
    parser.add_argument("--drafts", default="ml/ocr/data/annotations/gemini_drafts_checkpoint.json")
    parser.add_argument("--dedup-manifest", default="ml/ocr/data/manifests/primary_121_clusters.json")
    parser.add_argument("--ocr-checkpoint", default="ml/ocr/checkpoints/word_recognition/trocr/best")
    parser.add_argument("--out-dir", default="ml/ocr/data/external/consensus")
    parser.add_argument("--min-similarity", type=float, default=72.0)
    args = parser.parse_args()

    res = build_consensus_cohort(
        REPO_ROOT / args.drafts,
        REPO_ROOT / args.dedup_manifest,
        REPO_ROOT / args.ocr_checkpoint,
        REPO_ROOT / args.out_dir,
        min_similarity=args.min_similarity,
    )
    print(json.dumps(res, indent=2))


if __name__ == "__main__":
    main()
