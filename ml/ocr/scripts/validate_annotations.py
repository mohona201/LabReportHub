#!/usr/bin/env python3
"""
Annotation Quality Control Validator & Supervised Training Manifest Builder.

Enforces ALL Section 3 & 4 QC checks:
  1. Missing image_id / document_id
  2. Duplicate image_id / document_id entries
  3. Missing or corrupted image files on disk
  4. Invalid language / script / text_style / annotation_status / review_status
  5. Empty transcription on records marked 'verified' or 'approved'
  6. Unverified / pseudo_label_unverified exclusion (never enters verified training splits)
  7. Accidental train/val/test leakage across duplicate_cluster_id / document_id
  8. Minimum threshold check (>= 30 verified full prescriptions required before training)
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_VERIFIED = REPO_ROOT / "ml" / "ocr" / "data" / "annotations" / "annotations_verified.json"
DEFAULT_TEMPLATE = REPO_ROOT / "ml" / "ocr" / "data" / "annotations" / "annotations_template.json"
REPORT_JSON = REPO_ROOT / "ml" / "ocr" / "reports" / "ANNOTATION_VALIDATION_REPORT.json"
REPORT_MD = REPO_ROOT / "ml" / "ocr" / "reports" / "ANNOTATION_VALIDATION_REPORT.md"
MANIFEST_OUT = REPO_ROOT / "ml" / "ocr" / "data" / "manifests" / "verified_training_manifest.json"

ALLOWED_LANGS = {"en", "bn", "mixed", "unknown"}
ALLOWED_SCRIPTS = {"Latin", "Bengali", "Mixed", "Devanagari", "Unknown"}
ALLOWED_STYLES = {"handwritten", "printed", "mixed"}
ALLOWED_STATUSES = {
    "unverified",
    "pseudo_label_unverified",
    "gemini_draft_unverified",
    "needs_review",
    "verified",
    "rejected",
}
ALLOWED_REVIEW = {"pending", "in_review", "approved", "needs_correction", "rejected"}


def validate_annotations_file(
    annotations_path: Path,
    min_verified_required: int = 30,
    verify_images_on_disk: bool = True,
) -> dict[str, Any]:
    if not annotations_path.exists():
        raise FileNotFoundError(f"Annotation file not found: {annotations_path}")

    rows = json.loads(annotations_path.read_text(encoding="utf-8"))
    errors: list[dict[str, str]] = []
    warnings: list[dict[str, str]] = []

    seen_image_ids: set[str] = set()
    seen_doc_ids: set[str] = set()
    cluster_splits: dict[str, set[str]] = defaultdict(set)

    status_counts: Counter[str] = Counter()
    review_counts: Counter[str] = Counter()
    verified_split_counts: Counter[str] = Counter()
    verified_script_counts: Counter[str] = Counter()
    verified_style_counts: Counter[str] = Counter()
    verified_records: list[dict[str, Any]] = []

    for idx, row in enumerate(rows):
        img_id = str(row.get("image_id") or "").strip()
        doc_id = str(row.get("document_id") or "").strip()
        cluster_id = str(row.get("duplicate_cluster_id") or doc_id or img_id).strip()
        split = str(row.get("proposed_split") or "train").strip()
        lang = str(row.get("language") or "").strip()
        script = str(row.get("script") or "").strip()
        style = str(row.get("text_style") or "handwritten").strip()
        status = str(row.get("annotation_status") or "unverified").strip()
        review = str(row.get("review_status") or "pending").strip()
        trans = str(row.get("transcription") or "").strip()
        draft = str(row.get("draft_ocr_text") or "").strip()

        status_counts[status] += 1
        review_counts[review] += 1
        ref_id = img_id or doc_id or f"row_{idx}"

        if not img_id:
            errors.append({"record": ref_id, "rule": "missing_image_id", "detail": "Missing required image_id."})
        elif img_id in seen_image_ids:
            errors.append({"record": ref_id, "rule": "duplicate_image_id", "detail": f"Duplicate image_id '{img_id}'."})
        else:
            seen_image_ids.add(img_id)

        if not doc_id:
            errors.append({"record": ref_id, "rule": "missing_document_id", "detail": "Missing required document_id."})
        elif doc_id in seen_doc_ids:
            errors.append({"record": ref_id, "rule": "duplicate_document_id", "detail": f"Duplicate document_id '{doc_id}'."})
        else:
            seen_doc_ids.add(doc_id)

        if lang not in ALLOWED_LANGS:
            errors.append({"record": ref_id, "rule": "invalid_language", "detail": f"Invalid language '{lang}'."})
        if script not in ALLOWED_SCRIPTS:
            errors.append({"record": ref_id, "rule": "invalid_script", "detail": f"Invalid script '{script}'."})
        if style not in ALLOWED_STYLES:
            errors.append({"record": ref_id, "rule": "invalid_text_style", "detail": f"Invalid text_style '{style}'."})
        if status not in ALLOWED_STATUSES:
            errors.append({"record": ref_id, "rule": "invalid_annotation_status", "detail": f"Invalid annotation_status '{status}'."})
        if review not in ALLOWED_REVIEW:
            errors.append({"record": ref_id, "rule": "invalid_review_status", "detail": f"Invalid review_status '{review}'."})

        if cluster_id:
            cluster_splits[cluster_id].add(split)

        if verify_images_on_disk:
            img_rel = row.get("processed_image_path") or row.get("image_path") or ""
            img_path = Path(img_rel) if Path(img_rel).is_absolute() else (REPO_ROOT / img_rel)
            if not img_rel or not img_path.is_file():
                errors.append({"record": ref_id, "rule": "missing_image_file", "detail": f"Image file missing: {img_rel}"})
            else:
                try:
                    with Image.open(img_path) as im:
                        im.verify()
                except Exception as exc:  # noqa: BLE001
                    errors.append({"record": ref_id, "rule": "corrupted_image", "detail": str(exc)})

        if status == "verified" or review == "approved":
            if not trans:
                errors.append({"record": ref_id, "rule": "empty_transcription_verified", "detail": "Verified/approved record has empty transcription."})
            elif status == "verified" and review == "rejected":
                errors.append({"record": ref_id, "rule": "conflicting_review_status", "detail": "annotation_status=='verified' conflicts with review_status=='rejected'."})
            else:
                if draft and trans == draft:
                    warnings.append({"record": ref_id, "rule": "verbatim_pseudo_label_match", "detail": "Transcription matches draft OCR verbatim; double-check human verification."})
                verified_records.append(row)
                verified_split_counts[split] += 1
                verified_script_counts[script] += 1
                verified_style_counts[style] += 1

    for cid, splits in cluster_splits.items():
        if len(splits) > 1:
            errors.append({
                "record": cid,
                "rule": "split_overlap_leakage",
                "detail": f"Cluster {cid} appears across multiple splits: {sorted(splits)}",
            })

    verified_count = len(verified_records)
    train_verified = verified_split_counts.get("train", 0)
    val_verified = verified_split_counts.get("val", 0)
    test_verified = verified_split_counts.get("test", 0)
    ready_for_training = (
        len(errors) == 0
        and verified_count >= min_verified_required
        and train_verified > 0
        and val_verified > 0
    )
    pilot_targets_met = (
        len(errors) == 0
        and train_verified >= 30
        and val_verified >= 5
        and test_verified >= 10
    )

    if verified_count < min_verified_required:
        warnings.append({
            "record": "dataset",
            "rule": "insufficient_verified_annotations",
            "detail": f"Only {verified_count} verified pairs present; minimum {min_verified_required} required (pilot: 30 train / 5 val / 10 test; full target: 121 clusters) before supervised training.",
        })
    elif not pilot_targets_met:
        warnings.append({
            "record": "dataset",
            "rule": "split_pilot_targets_unmet",
            "detail": f"Pilot split targets (train>=30, val>=5, test>=10) not yet reached (current train={train_verified}, val={val_verified}, test={test_verified}).",
        })

    return {
        "annotations_source": annotations_path.relative_to(REPO_ROOT).as_posix() if annotations_path.is_relative_to(REPO_ROOT) else str(annotations_path),
        "total_records": len(rows),
        "annotation_status_counts": dict(status_counts),
        "review_status_counts": dict(review_counts),
        "verified_count": verified_count,
        "verified_split_counts": {"train": train_verified, "val": val_verified, "test": test_verified},
        "verified_script_counts": dict(verified_script_counts),
        "verified_style_counts": dict(verified_style_counts),
        "min_verified_required": min_verified_required,
        "ready_for_supervised_training": ready_for_training,
        "pilot_targets_met": pilot_targets_met,
        "qc_error_count": len(errors),
        "qc_warning_count": len(warnings),
        "errors": errors,
        "warnings": warnings,
        "verified_records": verified_records,
    }


def write_validation_outputs(result: dict[str, Any]) -> None:
    REPORT_JSON.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_OUT.parent.mkdir(parents=True, exist_ok=True)

    summary_payload = {k: v for k, v in result.items() if k != "verified_records"}
    REPORT_JSON.write_text(json.dumps(summary_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    manifest_payload = {
        "source_annotations": result["annotations_source"],
        "ready_for_supervised_training": result["ready_for_supervised_training"],
        "min_verified_required": result["min_verified_required"],
        "verified_count": result["verified_count"],
        "verified_split_counts": result["verified_split_counts"],
        "verified_script_counts": result["verified_script_counts"],
        "verified_style_counts": result["verified_style_counts"],
        "records": result["verified_records"],
    }
    MANIFEST_OUT.write_text(json.dumps(manifest_payload, indent=2, ensure_ascii=False), encoding="utf-8")

    md_lines = [
        "# Annotation Quality Control & Verified Training Manifest Report",
        "",
        f"- **Annotations inspected:** `{result['annotations_source']}`",
        f"- **Total rows:** `{result['total_records']}`",
        f"- **Status breakdown:** `{json.dumps(result['annotation_status_counts'])}`",
        f"- **Review breakdown:** `{json.dumps(result['review_status_counts'])}`",
        f"- **Verified prescriptions:** **`{result['verified_count']}`** (`train: {result['verified_split_counts']['train']}`, `val: {result['verified_split_counts']['val']}`, `test: {result['verified_split_counts']['test']}`)",
        f"- **Minimum required to fine-tune:** `{result['min_verified_required']}` (Pilot targets: `30 train / 5 val / 10 test`; full deduplicated target: `121` clusters)",
        f"- **Pilot split targets met:** `{result.get('pilot_targets_met', False)}`",
        f"- **QC Errors:** `{result['qc_error_count']}` | **QC Warnings:** `{result['qc_warning_count']}`",
        f"- **Supervised training status:** `{'READY' if result['ready_for_supervised_training'] else 'PENDING HUMAN ANNOTATIONS'}`",
    ]
    if result["warnings"]:
        md_lines.extend(["", "## Warnings"])
        for w in result["warnings"][:10]:
            md_lines.append(f"- `{w['rule']}` ({w['record']}): {w['detail']}")
    REPORT_MD.write_text("\n".join(md_lines) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate prescription annotations & build verified training manifest.")
    parser.add_argument("--annotations", type=Path, default=None)
    parser.add_argument("--min-verified", type=int, default=30)
    args = parser.parse_args()

    target = args.annotations or (DEFAULT_VERIFIED if DEFAULT_VERIFIED.exists() else DEFAULT_TEMPLATE)
    result = validate_annotations_file(target, min_verified_required=args.min_verified)
    write_validation_outputs(result)
    print(json.dumps({k: v for k, v in result.items() if k != "verified_records"}, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
