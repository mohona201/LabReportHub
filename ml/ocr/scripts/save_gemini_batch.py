#!/usr/bin/env python3
"""
Checkpoint Manager for Gemini Vision Prescription Draft Annotations.

Appends batches of structured Gemini Vision drafts into:
  ml/ocr/data/annotations/gemini_drafts_checkpoint.json
and merges them safely into annotations_template.json / .csv using:
  annotation_status = "gemini_draft_unverified"
NEVER auto-promotes drafts to "verified" and preserves human-reviewed entries.
"""

from __future__ import annotations

import csv
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[3]
ANN_DIR = REPO_ROOT / "ml" / "ocr" / "data" / "annotations"
CHECKPOINT_PATH = ANN_DIR / "gemini_drafts_checkpoint.json"
TEMPLATE_JSON = ANN_DIR / "annotations_template.json"
TEMPLATE_CSV = ANN_DIR / "annotations_template.csv"

REQUIRED_DRAFT_KEYS = {
    "document_id",
    "exact_visible_transcription",
    "lines",
    "medications",
    "dosages",
    "frequencies",
    "durations",
    "language",
    "script",
    "text_style",
    "uncertain_segments",
    "illegible_markers",
    "annotator_notes",
}


def load_checkpoint() -> dict[str, dict[str, Any]]:
    if not CHECKPOINT_PATH.exists():
        return {}
    raw = json.loads(CHECKPOINT_PATH.read_text(encoding="utf-8"))
    if isinstance(raw, dict):
        return raw.get("drafts", raw)
    return {}


def save_batch(records: list[dict[str, Any]], model_label: str = "Antigravity Gemini Multimodal Agent") -> dict[str, Any]:
    checkpoint = load_checkpoint()
    now_iso = datetime.now(timezone.utc).isoformat()

    for rec in records:
        missing = REQUIRED_DRAFT_KEYS - set(rec.keys())
        if missing:
            raise ValueError(f"Record {rec.get('document_id')} missing required keys: {sorted(missing)}")
        doc_id = str(rec["document_id"]).strip()
        checkpoint[doc_id] = {
            **rec,
            "image_id": rec.get("image_id") or doc_id,
            "draft_source_model": model_label,
            "annotation_status": "gemini_draft_unverified",
            "review_status": "pending",
            "drafted_at": now_iso,
        }

    CHECKPOINT_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "schema_version": "2.1.0-gemini-draft-checkpoint",
        "draft_source_model": model_label,
        "updated_at": now_iso,
        "completed_primary_clusters": len(checkpoint),
        "drafts": checkpoint,
    }
    CHECKPOINT_PATH.write_text(json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8")
    merged_summary = sync_checkpoint_into_templates(checkpoint)
    return {
        "batch_saved": len(records),
        "total_checkpointed": len(checkpoint),
        **merged_summary,
    }


def _sync_single_file(target_json: Path, target_csv: Path, checkpoint: dict[str, dict[str, Any]]) -> dict[str, Any]:
    rows: list[dict[str, Any]] = json.loads(target_json.read_text(encoding="utf-8"))
    by_cluster: dict[str, dict[str, Any]] = {}
    for row in rows:
        doc_id = str(row.get("document_id") or "").strip()
        if doc_id in checkpoint:
            by_cluster[str(row.get("duplicate_cluster_id") or doc_id)] = checkpoint[doc_id]

    for row in rows:
        doc_id = str(row.get("document_id") or "").strip()
        cid = str(row.get("duplicate_cluster_id") or doc_id)
        draft = checkpoint.get(doc_id) or by_cluster.get(cid)
        if not draft:
            continue

        row["image_id"] = row.get("image_id") or doc_id
        row["gemini_draft_text"] = draft["exact_visible_transcription"]
        row["gemini_draft_lines"] = draft["lines"]
        row["gemini_structured"] = {
            "medications": draft["medications"],
            "dosages": draft["dosages"],
            "frequencies": draft["frequencies"],
            "durations": draft["durations"],
            "uncertain_segments": draft["uncertain_segments"],
            "illegible_markers": draft["illegible_markers"],
        }
        row["gemini_draft_source_doc"] = draft["document_id"]

        # Never overwrite human-verified or human-rejected annotations!
        if row.get("annotation_status") in {"verified", "rejected", "needs_review"}:
            continue

        row["language"] = draft["language"]
        row["script"] = draft["script"]
        row["text_style"] = draft["text_style"]
        row["annotation_status"] = "gemini_draft_unverified"
        row["review_status"] = "pending"
        row["transcription"] = str(row.get("transcription") or "")
        row["annotator_notes"] = draft["annotator_notes"]

    target_json.write_text(json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8")

    if rows:
        nested_keys = {"line_transcriptions", "gemini_draft_lines", "gemini_structured"}
        all_cols: list[str] = []
        for r in rows:
            for k in r.keys():
                if k not in nested_keys and k not in all_cols:
                    all_cols.append(k)
        with target_csv.open("w", newline="", encoding="utf-8-sig") as f:
            writer = csv.DictWriter(f, fieldnames=all_cols)
            writer.writeheader()
            for r in rows:
                writer.writerow({k: r.get(k, "") for k in all_cols})

    return {
        "records": len(rows),
        "gemini_draft_unverified_rows": sum(1 for r in rows if r.get("annotation_status") == "gemini_draft_unverified"),
        "verified_rows": sum(1 for r in rows if r.get("annotation_status") == "verified"),
        "rejected_rows": sum(1 for r in rows if r.get("annotation_status") == "rejected"),
    }


def sync_checkpoint_into_templates(checkpoint: dict[str, dict[str, Any]] | None = None) -> dict[str, Any]:
    if checkpoint is None:
        checkpoint = load_checkpoint()

    tmpl_stats = _sync_single_file(TEMPLATE_JSON, TEMPLATE_CSV, checkpoint)
    verified_json = ANN_DIR / "annotations_verified.json"
    verified_csv = ANN_DIR / "annotations_verified.csv"
    ver_stats = _sync_single_file(verified_json, verified_csv, checkpoint) if verified_json.exists() else None

    return {
        "template_records": tmpl_stats["records"],
        "gemini_draft_unverified_rows": tmpl_stats["gemini_draft_unverified_rows"],
        "verified_rows": ver_stats["verified_rows"] if ver_stats else tmpl_stats["verified_rows"],
        "verified_file_summary": ver_stats,
    }


def main() -> int:
    if len(sys.argv) < 2:
        print(json.dumps({"total_checkpointed": len(load_checkpoint())}, indent=2))
        return 0
    batch_file = Path(sys.argv[1])
    records = json.loads(batch_file.read_text(encoding="utf-8"))
    res = save_batch(records)
    print(json.dumps(res, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
