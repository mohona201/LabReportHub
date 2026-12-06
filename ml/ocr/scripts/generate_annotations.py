#!/usr/bin/env python3
"""
Annotation Preparation & Draft Pseudo-Labeling Workflow for Dataset 1.

Critical Guarantees:
  - Dataset 1 (mehaksingal/illegible-medical-prescription-images-dataset) contains 0 ground-truth labels.
  - Draft OCR outputs (--with-trocr-drafts) are strictly labeled "pseudo_label_unverified".
  - Never fabricates medicine names, dosages, strengths, or frequencies.
  - Outputs:
      * ml/ocr/data/annotations/annotation_schema.json
      * ml/ocr/data/annotations/annotations_template.json
      * ml/ocr/data/annotations/annotations_template.csv
      * ml/ocr/data/annotations/annotator.html (standalone offline human-review UI)
"""

from __future__ import annotations

import argparse
import csv
import json
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.pipeline import LOW_CONFIDENCE_BANNER, PrescriptionOcrPipeline, normalize_image_for_ocr, preprocess_prescription_image, segment_text_lines  # noqa: E402

MANIFEST_PATH = REPO_ROOT / "ml" / "ocr" / "data" / "manifests" / "prepared_dataset_manifest.json"
ANNOTATIONS_DIR = REPO_ROOT / "ml" / "ocr" / "data" / "annotations"

ANNOTATION_SCHEMA = {
    "title": "LabReportHub Prescription OCR Annotation Schema",
    "version": "1.0.0",
    "allowed_annotation_statuses": ["unverified", "pseudo_label_unverified", "needs_review", "verified", "rejected"],
    "allowed_languages": ["en", "bn", "mixed", "unknown"],
    "allowed_scripts": ["Latin", "Bengali", "Mixed", "Devanagari", "Unknown"],
    "rules": [
        "Only records with annotation_status == 'verified' and non-empty ground-truth transcription may enter supervised fine-tuning.",
        "Illegible segments must use the explicit '[UNREADABLE]' token rather than guessing drug names, dosages, or frequencies.",
        "Duplicate clusters must stay within their assigned proposed_split to prevent data leakage.",
    ],
    "required_fields": [
        "document_id",
        "image_path",
        "processed_image_path",
        "duplicate_cluster_id",
        "proposed_split",
        "language",
        "script",
        "transcription",
        "draft_ocr_text",
        "draft_ocr_confidence",
        "annotation_status",
        "unreadable_segments_present",
        "annotator_id",
        "annotator_notes",
        "source_dataset",
    ],
}


def build_annotator_html() -> str:
    return """<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>LabReportHub Prescription Ground-Truth Annotation Tool</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; margin: 0; background: #F5F1E9; color: #161616; }
    header { background: #151515; color: #fff; padding: 14px 24px; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; }
    .badge { background: #D46A1F; color: #fff; padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; }
    .banner { background: #FFF4E5; border-bottom: 1px solid #F2C99B; color: #7B3E09; padding: 10px 24px; font-size: 13px; }
    main { max-width: 1360px; margin: 20px auto; padding: 0 20px; display: grid; grid-template-columns: 1.15fr 1fr; gap: 20px; }
    @media (max-width: 900px) { main { grid-template-columns: 1fr; } }
    .card { background: #fff; border: 1px solid #E4DDD2; border-radius: 12px; padding: 18px; }
    .img-wrap { background: #1f1f1f; border-radius: 8px; padding: 12px; text-align: center; min-height: 480px; display: flex; align-items: center; justify-content: center; overflow: auto; }
    .img-wrap img { max-width: 100%; max-height: 70vh; object-fit: contain; }
    label { display: block; font-size: 12px; font-weight: 700; margin: 12px 0 4px; color: #333; }
    input, select, textarea { width: 100%; box-sizing: border-box; padding: 9px 11px; border: 1px solid #D8CFC2; border-radius: 8px; font-size: 13.5px; }
    textarea { min-height: 180px; font-family: ui-monospace, monospace; }
    .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
    button { border: none; border-radius: 8px; padding: 9px 14px; font-weight: 700; cursor: pointer; font-size: 13px; }
    .btn-primary { background: #1D1D1D; color: #fff; }
    .btn-verify { background: #2D6A4F; color: #fff; }
    .btn-orange { background: #D46A1F; color: #fff; }
    .btn-muted { background: #EAE3D7; color: #222; }
    .meta { font-size: 12px; color: #555; margin-bottom: 10px; }
  </style>
</head>
<body>
  <header>
    <div><strong>LabReportHub ML</strong> — Prescription Ground-Truth Verifier</div>
    <div><span id="counterBadge" class="badge">Load annotations_template.json to start</span></div>
  </header>
  <div class="banner">
    <strong>Clinical Labeling Rule:</strong> Pre-filled draft OCR is unverified pseudo-label text. Never guess blurred drug names, dosages, frequencies, or durations — type <code>[UNREADABLE]</code> for illegible handwriting and only mark <strong>Verified</strong> once fully checked against the image.
  </div>
  <main>
    <section class="card">
      <div class="meta">
        1. Load <code>annotations_template.json</code>: <input type="file" id="jsonLoader" accept=".json" style="width:auto;display:inline-block" />
        &nbsp; 2. Select image folder (<code>ml/ocr/data/processed/normalized_images</code>):
        <input type="file" id="imgDirLoader" webkitdirectory directory multiple style="width:auto;display:inline-block" />
      </div>
      <div class="img-wrap">
        <img id="previewImg" alt="Prescription preview" style="display:none" />
        <span id="noImgMsg" style="color:#bbb">Select JSON and normalized_images folder to preview prescriptions locally (100% offline).</span>
      </div>
      <div class="actions">
        <button class="btn-muted" onclick="step(-1)">&larr; Previous</button>
        <button class="btn-muted" onclick="step(1)">Next &rarr;</button>
        <button class="btn-muted" onclick="insertToken('[UNREADABLE]')">Insert [UNREADABLE]</button>
      </div>
    </section>

    <section class="card">
      <div class="meta" id="recordMeta">No record loaded.</div>
      <div class="row">
        <div>
          <label>Language</label>
          <select id="langField">
            <option value="en">English (en)</option>
            <option value="bn">Bengali (bn)</option>
            <option value="mixed">Mixed Script (mixed)</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>
        <div>
          <label>Script</label>
          <select id="scriptField">
            <option value="Latin">Latin</option>
            <option value="Bengali">Bengali</option>
            <option value="Mixed">Mixed</option>
            <option value="Devanagari">Devanagari</option>
            <option value="Unknown">Unknown</option>
          </select>
        </div>
      </div>

      <label>Draft Pseudo-Label OCR (Read-only Reference)</label>
      <textarea id="draftField" readonly style="min-height:85px;background:#F7F4EE"></textarea>

      <label>Verified Ground-Truth Transcription *</label>
      <textarea id="transField" placeholder="Transcribe line by line exactly as written. Use [UNREADABLE] for illegible spans..."></textarea>

      <div class="row">
        <div>
          <label>Annotation Status</label>
          <select id="statusField">
            <option value="unverified">unverified</option>
            <option value="pseudo_label_unverified">pseudo_label_unverified</option>
            <option value="needs_review">needs_review</option>
            <option value="verified">verified</option>
            <option value="rejected">rejected</option>
          </select>
        </div>
        <div>
          <label>Annotator ID</label>
          <input id="annotatorField" placeholder="e.g. clinician_01" />
        </div>
      </div>

      <label>Notes / Ambiguities</label>
      <input id="notesField" placeholder="e.g. cropped top header, faded ink on dosage..." />

      <div class="actions">
        <button class="btn-verify" onclick="markStatus('verified')">Save & Mark Verified</button>
        <button class="btn-orange" onclick="markStatus('needs_review')">Mark Needs Review</button>
        <button class="btn-muted" onclick="markStatus('rejected')">Reject Unusable Image</button>
        <button class="btn-primary" onclick="exportJson()">Export Verified JSON</button>
        <button class="btn-primary" onclick="exportCsv()">Export Verified CSV</button>
      </div>
    </section>
  </main>

  <script>
    let records = [];
    let current = 0;
    const imageMap = new Map();

    document.getElementById('imgDirLoader').addEventListener('change', (e) => {
      imageMap.clear();
      for (const f of e.target.files) {
        imageMap.set(f.name, URL.createObjectURL(f));
      }
      render();
    });

    document.getElementById('jsonLoader').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      records = JSON.parse(await f.text());
      current = 0;
      render();
    });

    function persistCurrent() {
      const rec = records[current];
      if (!rec) return;
      rec.language = document.getElementById('langField').value;
      rec.script = document.getElementById('scriptField').value;
      rec.transcription = document.getElementById('transField').value;
      rec.annotation_status = document.getElementById('statusField').value;
      rec.annotator_id = document.getElementById('annotatorField').value.trim();
      rec.annotator_notes = document.getElementById('notesField').value.trim();
      rec.unreadable_segments_present = rec.transcription.includes('[UNREADABLE]');
    }

    function render() {
      const verified = records.filter(r => r.annotation_status === 'verified').length;
      document.getElementById('counterBadge').textContent = records.length
        ? `Record ${current + 1}/${records.length} | Verified: ${verified}`
        : 'Load annotations_template.json to start';

      const rec = records[current];
      if (!rec) return;

      document.getElementById('recordMeta').textContent =
        `ID: ${rec.document_id} | Cluster: ${rec.duplicate_cluster_id} | Split: ${rec.proposed_split} | Raw: ${rec.image_path}`;
      document.getElementById('langField').value = rec.language || 'en';
      document.getElementById('scriptField').value = rec.script || 'Latin';
      document.getElementById('draftField').value = rec.draft_ocr_text || '';
      document.getElementById('transField').value = rec.transcription || '';
      document.getElementById('statusField').value = rec.annotation_status || 'unverified';
      document.getElementById('annotatorField').value = rec.annotator_id || '';
      document.getElementById('notesField').value = rec.annotator_notes || '';

      const baseName = (rec.processed_image_path || rec.image_path || '').split('/').pop();
      const url = imageMap.get(baseName);
      const imgEl = document.getElementById('previewImg');
      const noImg = document.getElementById('noImgMsg');
      if (url) {
        imgEl.src = url;
        imgEl.style.display = 'block';
        noImg.style.display = 'none';
      } else {
        imgEl.style.display = 'none';
        noImg.style.display = 'block';
      }
    }

    function step(delta) {
      if (!records.length) return;
      persistCurrent();
      current = Math.max(0, Math.min(records.length - 1, current + delta));
      render();
    }

    function markStatus(st) {
      if (!records.length) return;
      document.getElementById('statusField').value = st;
      persistCurrent();
      step(1);
    }

    function insertToken(tok) {
      const ta = document.getElementById('transField');
      const start = ta.selectionStart ?? ta.value.length;
      ta.value = ta.value.slice(0, start) + tok + ta.value.slice(ta.selectionEnd ?? start);
    }

    function downloadFile(content, name, mime) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([content], { type: mime }));
      a.download = name;
      a.click();
    }

    function exportJson() {
      persistCurrent();
      downloadFile(JSON.stringify(records, null, 2), 'annotations_verified.json', 'application/json');
    }

    function exportCsv() {
      persistCurrent();
      const cols = ['document_id','image_path','duplicate_cluster_id','proposed_split','language','script','transcription','annotation_status','unreadable_segments_present','annotator_id','annotator_notes','source_dataset'];
      const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const lines = [cols.join(','), ...records.map(r => cols.map(c => esc(r[c])).join(','))];
      downloadFile(lines.join('\\n'), 'annotations_verified.csv', 'text/csv');
    }
  </script>
</body>
</html>
"""


def generate_annotation_artifacts(
    pseudo_label_limit: int = 0,
    model_name: str = "microsoft/trocr-small-handwritten",
) -> dict[str, Any]:
    if not MANIFEST_PATH.exists():
        raise FileNotFoundError(f"Prepared manifest missing: {MANIFEST_PATH}. Run prepare_dataset.py first.")

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    ANNOTATIONS_DIR.mkdir(parents=True, exist_ok=True)

    pipeline: PrescriptionOcrPipeline | None = None
    if pseudo_label_limit > 0:
        pipeline = PrescriptionOcrPipeline(model_name_or_path=model_name)

    annotation_rows: list[dict[str, Any]] = []
    pseudo_labeled_count = 0

    for idx, rec in enumerate(manifest.get("records", [])):
        draft_text = ""
        draft_conf = 0.0
        status = "unverified"
        note = "Ground-truth human transcription required before training."

        if pipeline is not None and pseudo_labeled_count < pseudo_label_limit and rec.get("is_primary_in_cluster", True):
            img_path = REPO_ROOT / rec["processed_image_path"]
            res = pipeline.recognize_prescription(img_path, max_lines=10)
            draft_text = res.get("raw_text", "")
            draft_conf = res.get("average_confidence", 0.0)
            status = "pseudo_label_unverified"
            note = f"Draft from {model_name} (latency {res.get('latency_ms')}ms). UNVERIFIED PSEUDO-LABEL — requires clinical verification."
            pseudo_labeled_count += 1

        row = {
            "document_id": rec["document_id"],
            "image_path": rec["raw_image_path"],
            "processed_image_path": rec["processed_image_path"],
            "duplicate_cluster_id": rec["duplicate_cluster_id"],
            "proposed_split": rec["proposed_split"],
            "language": "en",
            "script": "Latin",
            "transcription": "",
            "draft_ocr_text": draft_text,
            "draft_ocr_confidence": draft_conf,
            "annotation_status": status,
            "unreadable_segments_present": False,
            "annotator_id": "",
            "annotator_notes": note,
            "source_dataset": rec["source_dataset"],
        }
        annotation_rows.append(row)

    (ANNOTATIONS_DIR / "annotation_schema.json").write_text(
        json.dumps(ANNOTATION_SCHEMA, indent=2), encoding="utf-8"
    )
    (ANNOTATIONS_DIR / "annotations_template.json").write_text(
        json.dumps(annotation_rows, indent=2), encoding="utf-8"
    )

    csv_fields = list(annotation_rows[0].keys()) if annotation_rows else ANNOTATION_SCHEMA["required_fields"]
    with (ANNOTATIONS_DIR / "annotations_template.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=csv_fields)
        writer.writeheader()
        for r in annotation_rows:
            writer.writerow(r)

    (ANNOTATIONS_DIR / "annotator.html").write_text(build_annotator_html(), encoding="utf-8")

    return {
        "total_annotation_records": len(annotation_rows),
        "pseudo_labeled_drafts": pseudo_labeled_count,
        "verified_pairs": 0,
        "ready_for_supervised_training": False,
        "recommended_min_verified_documents": 80,
        "recommended_target_verified_documents": manifest.get("unique_duplicate_clusters", 124),
        "files_written": [
            "ml/ocr/data/annotations/annotation_schema.json",
            "ml/ocr/data/annotations/annotations_template.json",
            "ml/ocr/data/annotations/annotations_template.csv",
            "ml/ocr/data/annotations/annotator.html",
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Prepare annotation templates & optional unverified pseudo-labels.")
    parser.add_argument("--pseudo-label-limit", type=int, default=0, help="Number of primary cluster images to pseudo-label with pretrained TrOCR.")
    parser.add_argument("--model", type=str, default="microsoft/trocr-small-handwritten", help="Pretrained HuggingFace TrOCR checkpoint for drafts.")
    args = parser.parse_args()

    result = generate_annotation_artifacts(
        pseudo_label_limit=args.pseudo_label_limit,
        model_name=args.model,
    )
    print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
