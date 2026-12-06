#!/usr/bin/env python3
"""
Annotation Preparation & Offline Human-Review Application Generator for Dataset 1.

Critical Guarantees:
  - Dataset 1 (mehaksingal/illegible-medical-prescription-images-dataset) contains 0 ground-truth labels.
  - Draft OCR outputs (--pseudo-label-limit) are strictly marked "pseudo_label_unverified".
  - Never fabricates medicine names, dosages, strengths, or frequencies.
  - Supports English, Bengali (UTF-8), mixed Bangla-English, line-level optional annotations,
    [illegible] markers, printed vs handwritten distinction, separate review_status, and offline resume.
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

from ml.ocr.inference.pipeline import PrescriptionOcrPipeline  # noqa: E402

MANIFEST_PATH = REPO_ROOT / "ml" / "ocr" / "data" / "manifests" / "prepared_dataset_manifest.json"
ANNOTATIONS_DIR = REPO_ROOT / "ml" / "ocr" / "data" / "annotations"

ANNOTATION_SCHEMA = {
    "title": "LabReportHub Prescription OCR Annotation Schema",
    "version": "2.1.0",
    "allowed_annotation_statuses": [
        "unverified",
        "pseudo_label_unverified",
        "gemini_draft_unverified",
        "needs_review",
        "verified",
        "rejected",
    ],
    "allowed_review_statuses": ["pending", "in_review", "approved", "needs_correction", "rejected"],
    "allowed_languages": ["en", "bn", "mixed", "unknown"],
    "allowed_scripts": ["Latin", "Bengali", "Mixed", "Devanagari", "Unknown"],
    "allowed_text_styles": ["handwritten", "printed", "mixed"],
    "rules": [
        "Only records with annotation_status == 'verified' (and review_status != 'rejected') with non-empty ground-truth transcription may enter supervised fine-tuning.",
        "Gemini Vision drafts (gemini_draft_unverified) and TrOCR drafts (pseudo_label_unverified) remain unverified pseudo-labels until approved by a human reviewer.",
        "Illegible segments must use the explicit '[illegible]' token rather than guessing drug names, dosages, or frequencies.",
        "Preserve original wording, Bangla/English characters, and exact written medication spellings; never replace names with Dataset 2 entries.",
        "Grouped document/duplicate cluster IDs must stay strictly isolated within train, val, or test splits.",
    ],
    "required_fields": [
        "image_id",
        "image_path",
        "processed_image_path",
        "document_id",
        "duplicate_cluster_id",
        "proposed_split",
        "language",
        "script",
        "text_style",
        "transcription",
        "line_transcriptions",
        "gemini_draft_text",
        "gemini_draft_lines",
        "gemini_structured",
        "draft_ocr_text",
        "draft_ocr_confidence",
        "annotation_status",
        "review_status",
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
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>LabReportHub Prescription Ground-Truth Annotation Studio</title>
  <style>
    :root { --bg:#F5F1E9; --card:#FFFFFF; --ink:#171717; --muted:#5A5349; --border:#DFD7CA; --orange:#D46A1F; --green:#2D6A4F; --warn:#9B2C2C; }
    * { box-sizing:border-box; }
    body { font-family:'Plus Jakarta Sans','Segoe UI','Nirmala UI','Noto Sans Bengali',system-ui,sans-serif; margin:0; background:var(--bg); color:var(--ink); }
    header { background:#151515; color:#fff; padding:12px 20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px; position:sticky; top:0; z-index:20; }
    .pill { background:var(--orange); color:#fff; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:700; }
    .pill-muted { background:#2A2A2A; color:#E8E2D7; padding:4px 10px; border-radius:999px; font-size:12px; }
    .banner { background:#FFF4E5; border-bottom:1px solid #F2C99B; color:#7B3E09; padding:9px 20px; font-size:12.5px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; }
    .toolbar { max-width:1460px; margin:12px auto 0; padding:0 16px; display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:space-between; }
    main { max-width:1460px; margin:12px auto 24px; padding:0 16px; display:grid; grid-template-columns:1.25fr 1fr; gap:16px; }
    @media (max-width:1024px){ main { grid-template-columns:1fr; } }
    .card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:16px; }
    .img-toolbar { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--border); }
    .img-viewport { position:relative; background:#1c1c1c; border-radius:8px; height:64vh; min-height:420px; overflow:hidden; cursor:grab; user-select:none; display:flex; align-items:center; justify-content:center; }
    .img-viewport.dragging { cursor:grabbing; }
    .img-viewport img { max-width:none; transform-origin:center center; transition:transform 0.05s linear; pointer-events:none; }
    label { display:block; font-size:12px; font-weight:700; margin:10px 0 4px; color:#2C2C2C; }
    input, select, textarea { width:100%; padding:8px 10px; border:1px solid #CFC6B7; border-radius:8px; font-size:13.5px; font-family:inherit; background:#fff; }
    textarea.rx-editor { min-height:190px; font-family:'Noto Sans Bengali','Nirmala UI',ui-monospace,monospace; font-size:14px; line-height:1.55; }
    .grid2 { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
    .grid3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px; }
    .actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:12px; }
    button { border:none; border-radius:8px; padding:8px 12px; font-weight:700; cursor:pointer; font-size:12.5px; background:#EAE3D7; color:#222; }
    button:hover { filter:brightness(0.95); }
    .btn-primary { background:#1D1D1D; color:#fff; }
    .btn-verify { background:var(--green); color:#fff; }
    .btn-orange { background:var(--orange); color:#fff; }
    .btn-warn { background:var(--warn); color:#fff; }
    .meta { font-size:12px; color:var(--muted); display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
    .line-card { border:1px solid var(--border); border-radius:8px; padding:8px; margin-top:6px; background:#FAF7F1; display:grid; grid-template-columns:1fr 130px auto; gap:6px; align-items:center; }
    .crop-strip { border:1px solid var(--border); border-radius:8px; padding:6px; margin-top:6px; background:#fff; }
    .crop-strip img { max-width:100%; max-height:76px; display:block; border-radius:4px; margin-bottom:4px; border:1px solid #ece5d8; }
    .tag-row { display:flex; flex-wrap:wrap; gap:6px; margin:6px 0; font-size:11.5px; }
    .tag { background:#F2ECE0; border:1px solid #DFD7CA; padding:2px 8px; border-radius:6px; }
    .tag-warn { background:#FFF2E2; border-color:#F0B980; color:#8A4500; }
    .qc-box { margin-top:10px; padding:10px 12px; border-radius:8px; font-size:12px; display:none; }
    .qc-ok { background:#EDF7F1; border:1px solid #A8D5BA; color:#1E563A; display:block; }
    .qc-err { background:#FDF2F2; border:1px solid #F5B7B1; color:#8A2A1A; display:block; }
  </style>
</head>
<body>
  <header>
    <div>
      <strong>LabReportHub</strong> — Offline Prescription Ground-Truth Annotator (129 Images / 121 Clusters)
    </div>
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
      <span id="modeBadge" class="pill-muted">Offline Mode</span>
      <span id="dirtyBadge" class="pill-muted">All Changes Saved Locally</span>
      <span id="splitProgressBadge" class="pill-muted">Train 0/30 | Val 0/5 | Test 0/10</span>
      <span id="counterBadge" class="pill">Verified: 0 / 129</span>
    </div>
  </header>

  <div class="banner">
    <div>
      <strong>Strict Clinical Ground-Truth Rule:</strong> Never guess illegible medications, strengths, or frequencies — insert <code>[illegible]</code>. Preserve Bangla &amp; English characters verbatim. Unverified pseudo-labels cannot enter fine-tuning.
    </div>
    <div>100% Local &amp; Offline • Zero External Image Uploads</div>
  </div>

  <div class="toolbar card" style="padding:10px 14px;">
    <div class="meta">
      <span><strong>Load JSON:</strong> <input type="file" id="jsonLoader" accept=".json" style="width:auto;display:inline-block" /></span>
      <span><strong>Image Folder:</strong> <input type="file" id="imgDirLoader" webkitdirectory directory multiple style="width:auto;display:inline-block" /></span>
      <button onclick="restoreFromStorage()">Resume Draft</button>
    </div>
    <div class="meta">
      <select id="filterSelect" style="width:auto;" onchange="applyFilter()">
        <option value="all">All Images (129)</option>
        <option value="primary">Deduplicated Clusters (121)</option>
        <option value="pending">Unverified / Pending</option>
        <option value="gemini_draft_unverified">Gemini Vision Drafts (Unverified)</option>
        <option value="pseudo_label_unverified">OCR Pseudo-label Drafts</option>
        <option value="needs_review">Needs Review</option>
        <option value="verified">Verified Only</option>
        <option value="rejected">Rejected Only</option>
        <option value="train">Split: Train</option>
        <option value="val">Split: Validation</option>
        <option value="test">Split: Held-out Test</option>
      </select>
      <select id="jumpSelect" style="width:185px;" onchange="jumpToSelected()"></select>
    </div>
  </div>

  <main>
    <section class="card">
      <div class="img-toolbar">
        <button onclick="step(-1)">&larr; Prev</button>
        <button onclick="step(1)">Next &rarr;</button>
        <button onclick="zoomBy(1.25)">Zoom +</button>
        <button onclick="zoomBy(0.8)">Zoom &minus;</button>
        <button onclick="resetView()">Reset View</button>
        <button onclick="rotateBy(-90)">Rotate &minus;90&deg;</button>
        <button onclick="rotateBy(90)">Rotate +90&deg;</button>
        <span class="meta">
          Tilt: <input type="range" id="fineAngle" min="-15" max="15" value="0" style="width:75px" oninput="renderTransform()" />
          Contrast: <input type="range" id="contrastSlider" min="80" max="200" value="100" style="width:75px" oninput="renderTransform()" />
        </span>
      </div>

      <div id="imgViewport" class="img-viewport">
        <img id="previewImg" alt="Medical prescription image preview" style="display:none" />
        <div id="noImgMsg" style="color:#ccc;padding:24px;text-align:center;max-width:460px;line-height:1.5;">
          Open via <code>python ml/ocr/scripts/annotate_server.py</code> to auto-load all 129 images, OR select <code>annotations_template.json</code> and your image folder (<code>normalized_images</code> or <code>raw/.../data</code>) above.
        </div>
      </div>
      <div class="meta" style="margin-top:8px;justify-content:space-between;">
        <span id="zoomStatus">Zoom: 100% | Rotation: 0&deg; (Drag image to pan, wheel to zoom)</span>
        <span id="dupWarning" style="color:#7B3E09;font-weight:700;"></span>
      </div>

      <details open style="margin-top:10px;">
        <summary style="cursor:pointer;font-size:12px;font-weight:700;color:#2C2C2C;">
          Segmented Cropped Line Images (<span id="cropLineCount">0</span>)
        </summary>
        <div id="lineCropsBox" style="max-height:260px;overflow-y:auto;margin-top:6px;">
          <div class="meta">Run <code>python ml/ocr/scripts/annotate_server.py</code> (http://127.0.0.1:8092/) to view live segmented line crops.</div>
        </div>
      </details>
    </section>

    <section class="card">
      <div class="meta" id="recordMeta" style="padding-bottom:8px;border-bottom:1px solid var(--border);margin-bottom:8px;">
        No record loaded yet.
      </div>

      <div class="grid3">
        <div>
          <label for="langField">Language</label>
          <select id="langField" onchange="markDirty()">
            <option value="en">English (en)</option>
            <option value="bn">Bangla (bn)</option>
            <option value="mixed">Mixed bn+en (mixed)</option>
            <option value="unknown">Unknown</option>
          </select>
        </div>
        <div>
          <label for="scriptField">Script</label>
          <select id="scriptField" onchange="markDirty()">
            <option value="Latin">Latin</option>
            <option value="Bengali">Bengali</option>
            <option value="Mixed">Mixed</option>
            <option value="Devanagari">Devanagari</option>
            <option value="Unknown">Unknown</option>
          </select>
        </div>
        <div>
          <label for="styleField">Text Style</label>
          <select id="styleField" onchange="markDirty()">
            <option value="handwritten">Handwritten</option>
            <option value="printed">Printed</option>
            <option value="mixed">Mixed (Printed+Handwritten)</option>
          </select>
        </div>
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
        <label for="geminiDraftField" style="margin:0;">Gemini Vision Draft (Unverified Audit Reference — Must Be Human Verified)</label>
        <button type="button" onclick="copyGeminiToEditor()" style="padding:4px 9px;font-size:11.5px;">Copy Gemini Draft to Editor</button>
      </div>
      <textarea id="geminiDraftField" readonly style="min-height:92px;background:#F4F8FB;border-color:#C7DCEB;color:#1D3557;font-size:12px;"></textarea>
      <div id="geminiTagsBox" class="tag-row"></div>

      <label for="draftField">Baseline Pretrained TrOCR Draft (Read-Only, Unverified)</label>
      <textarea id="draftField" readonly style="min-height:56px;background:#F7F4EE;color:#555;font-size:12px;"></textarea>

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;">
        <label for="transField" style="margin:0;">Human-Reviewed Transcription (English, বাংলা &amp; Mixed UTF-8) *</label>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button type="button" onclick="insertToken('[illegible]')" style="padding:4px 9px;font-size:11.5px;">+ Insert [illegible]</button>
          <button type="button" onclick="syncLinesFromFull()" style="padding:4px 9px;font-size:11.5px;">Split Lines &darr;</button>
          <button type="button" onclick="assembleFromLines()" style="padding:4px 9px;font-size:11.5px;">Apply Line Edits &uarr;</button>
        </div>
      </div>
      <textarea id="transField" class="rx-editor" oninput="markDirty()" placeholder="Type exact lines visible on the prescription. Preserve original spellings and use [illegible] for unreadable spans..."></textarea>

      <details style="margin-top:8px;">
        <summary style="cursor:pointer;font-size:12px;font-weight:700;color:#444;">Optional Line-Level Transcription &amp; Printed/Handwritten Tags (<span id="lineCount">0</span>)</summary>
        <div id="linesContainer"></div>
        <button type="button" onclick="addLineRow()" style="margin-top:6px;padding:5px 10px;font-size:11.5px;">+ Add Line Row</button>
      </details>

      <div class="grid3">
        <div>
          <label for="statusField">Annotation Status</label>
          <select id="statusField" onchange="markDirty()">
            <option value="unverified">unverified</option>
            <option value="pseudo_label_unverified">pseudo_label_unverified</option>
            <option value="gemini_draft_unverified">gemini_draft_unverified</option>
            <option value="needs_review">needs_review</option>
            <option value="verified">verified</option>
            <option value="rejected">rejected</option>
          </select>
        </div>
        <div>
          <label for="reviewField">Review Status</label>
          <select id="reviewField" onchange="markDirty()">
            <option value="pending">pending</option>
            <option value="in_review">in_review</option>
            <option value="approved">approved</option>
            <option value="needs_correction">needs_correction</option>
            <option value="rejected">rejected</option>
          </select>
        </div>
        <div>
          <label for="annotatorField">Annotator Initials / ID</label>
          <input id="annotatorField" placeholder="e.g. Dr_A / SA" oninput="markDirty()" />
        </div>
      </div>

      <label for="notesField">Uncertain Text / QA Notes</label>
      <input id="notesField" placeholder="Note blurry strengths, skewed header, mixed printed letterhead, etc." oninput="markDirty()" />

      <div class="actions">
        <button class="btn-verify" onclick="quickSet('verified','approved',true)">Approve &amp; Next</button>
        <button class="btn-orange" onclick="quickSet('needs_review','needs_correction',false)">Needs Review</button>
        <button class="btn-warn" onclick="quickSet('rejected','rejected',true)">Reject Image</button>
        <button class="btn-primary" onclick="saveProgress()">Save Draft</button>
        <button onclick="runQcCheck()">Run QC Check</button>
        <button class="btn-primary" onclick="exportJson()">Export Verified JSON</button>
        <button class="btn-primary" onclick="exportCsv()">Export UTF-8 CSV</button>
      </div>

      <div id="qcBox" class="qc-box"></div>
    </section>
  </main>

  <script>
    const STORAGE_KEY = 'labreporthub_rx_annotator_v2';
    let allRecords = [];
    let filteredIndices = [];
    let viewPos = 0;
    let isDirty = false;
    let serverConnected = false;
    const localImgMap = new Map();

    // Pan & Zoom state
    let scale = 1, rot90 = 0, panX = 0, panY = 0, dragging = false, startX = 0, startY = 0;

    function markDirty() {
      isDirty = true;
      document.getElementById('dirtyBadge').textContent = 'Unsaved Edits (Click Save Draft)';
      document.getElementById('dirtyBadge').style.background = '#9B510E';
    }

    function markClean(msg = 'Saved Locally') {
      isDirty = false;
      document.getElementById('dirtyBadge').textContent = msg;
      document.getElementById('dirtyBadge').style.background = '#2D6A4F';
    }

    window.addEventListener('beforeunload', (e) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    const vp = document.getElementById('imgViewport');
    vp.addEventListener('mousedown', (e) => {
      dragging = true; startX = e.clientX - panX; startY = e.clientY - panY; vp.classList.add('dragging');
    });
    window.addEventListener('mouseup', () => { dragging = false; vp.classList.remove('dragging'); });
    window.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      panX = e.clientX - startX; panY = e.clientY - startY; renderTransform();
    });
    vp.addEventListener('wheel', (e) => {
      e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.12 : 0.9);
    }, { passive: false });

    function zoomBy(factor) { scale = Math.max(0.25, Math.min(4.0, scale * factor)); renderTransform(); }
    function rotateBy(deg) { rot90 = (rot90 + deg) % 360; renderTransform(); }
    function resetView() {
      const img = document.getElementById('previewImg');
      if (img.naturalWidth && vp.clientWidth) {
        scale = Math.min(vp.clientWidth / img.naturalWidth, vp.clientHeight / img.naturalHeight, 1.0);
      } else { scale = 1; }
      rot90 = 0; panX = 0; panY = 0;
      document.getElementById('fineAngle').value = 0;
      document.getElementById('contrastSlider').value = 100;
      renderTransform();
    }
    function renderTransform() {
      const img = document.getElementById('previewImg');
      const fine = Number(document.getElementById('fineAngle').value || 0);
      const ctr = Number(document.getElementById('contrastSlider').value || 100);
      const totalRot = rot90 + fine;
      img.style.transform = `translate(${panX}px, ${panY}px) rotate(${totalRot}deg) scale(${scale})`;
      img.style.filter = `contrast(${ctr}%)`;
      document.getElementById('zoomStatus').textContent = `Zoom: ${Math.round(scale * 100)}% | Rotation: ${totalRot}° | Contrast: ${ctr}%`;
    }

    document.getElementById('imgDirLoader').addEventListener('change', (e) => {
      localImgMap.clear();
      for (const f of e.target.files) localImgMap.set(f.name, URL.createObjectURL(f));
      renderCurrent();
    });

    document.getElementById('jsonLoader').addEventListener('change', async (e) => {
      const f = e.target.files[0]; if (!f) return;
      loadRecords(JSON.parse(await f.text()));
    });

    function loadRecords(rows) {
      allRecords = rows;
      applyFilter();
      markClean('Loaded Dataset');
    }

    function applyFilter() {
      const mode = document.getElementById('filterSelect').value;
      filteredIndices = [];
      allRecords.forEach((r, idx) => {
        if (mode === 'all') filteredIndices.push(idx);
        else if (mode === 'primary' && r.is_primary_in_cluster !== false) filteredIndices.push(idx);
        else if (mode === 'pending' && ['unverified', 'pseudo_label_unverified', 'gemini_draft_unverified'].includes(r.annotation_status)) filteredIndices.push(idx);
        else if (mode === r.annotation_status || mode === r.proposed_split) filteredIndices.push(idx);
      });
      viewPos = 0;
      rebuildJumpMenu();
      renderCurrent();
    }

    function rebuildJumpMenu() {
      const sel = document.getElementById('jumpSelect');
      sel.innerHTML = '';
      filteredIndices.forEach((recIdx, i) => {
        const r = allRecords[recIdx];
        const opt = document.createElement('option');
        opt.value = i;
        opt.textContent = `${i + 1}. ${r.image_id || r.document_id} [${r.annotation_status}]`;
        sel.appendChild(opt);
      });
      sel.value = String(viewPos);
    }

    function jumpToSelected() {
      persistCurrentToMemory();
      viewPos = Number(document.getElementById('jumpSelect').value || 0);
      renderCurrent();
    }

    function currentRecord() {
      if (!filteredIndices.length) return null;
      return allRecords[filteredIndices[viewPos]];
    }

    function persistCurrentToMemory() {
      const rec = currentRecord();
      if (!rec) return;
      rec.language = document.getElementById('langField').value;
      rec.script = document.getElementById('scriptField').value;
      rec.text_style = document.getElementById('styleField').value;
      rec.transcription = document.getElementById('transField').value;
      rec.annotation_status = document.getElementById('statusField').value;
      rec.review_status = document.getElementById('reviewField').value;
      rec.annotator_id = document.getElementById('annotatorField').value.trim();
      rec.annotator_notes = document.getElementById('notesField').value.trim();
      rec.unreadable_segments_present = /\\[illegible\\]|\\[UNREADABLE\\]/i.test(rec.transcription);

      // Persist line rows
      const lineCards = document.querySelectorAll('#linesContainer .line-card');
      rec.line_transcriptions = Array.from(lineCards).map((card, i) => {
        const txt = card.querySelector('.ln-txt').value;
        const st = card.querySelector('.ln-style').value;
        return { line_no: i + 1, text: txt, text_style: st, is_illegible: /\\[illegible\\]/i.test(txt) };
      }).filter(l => l.text.trim().length > 0);
    }

    function renderLineRows(rec) {
      const container = document.getElementById('linesContainer');
      container.innerHTML = '';
      const lines = rec.line_transcriptions || [];
      document.getElementById('lineCount').textContent = lines.length;
      lines.forEach((ln, idx) => {
        const div = document.createElement('div');
        div.className = 'line-card';
        div.innerHTML = `<input class="ln-txt" placeholder="Line ${idx + 1}" />
          <select class="ln-style">
            <option value="handwritten">Handwritten</option>
            <option value="printed">Printed</option>
            <option value="mixed">Mixed</option>
          </select>
          <button type="button" onclick="this.parentElement.remove(); markDirty();">✕</button>`;
        div.querySelector('.ln-txt').value = ln.text || '';
        div.querySelector('.ln-style').value = ln.text_style || 'handwritten';
        div.querySelector('.ln-txt').addEventListener('input', markDirty);
        div.querySelector('.ln-style').addEventListener('change', markDirty);
        container.appendChild(div);
      });
    }

    function addLineRow(text = '', style = 'handwritten') {
      persistCurrentToMemory();
      const rec = currentRecord(); if (!rec) return;
      rec.line_transcriptions = rec.line_transcriptions || [];
      rec.line_transcriptions.push({ line_no: rec.line_transcriptions.length + 1, text, text_style: style, is_illegible: false });
      renderLineRows(rec);
      markDirty();
    }

    function syncLinesFromFull() {
      const rec = currentRecord(); if (!rec) return;
      const sourceText = document.getElementById('transField').value.trim() || rec.gemini_draft_text || '';
      const lines = sourceText.split(/\\r?\\n/).map(s => s.trim()).filter(Boolean);
      const style = document.getElementById('styleField').value || 'handwritten';
      rec.line_transcriptions = lines.map((text, i) => ({ line_no: i + 1, text, text_style: style, is_illegible: /\\[illegible\\]/i.test(text) }));
      renderLineRows(rec);
      markDirty();
    }

    function assembleFromLines() {
      persistCurrentToMemory();
      const rec = currentRecord(); if (!rec) return;
      const joined = (rec.line_transcriptions || []).map(l => l.text).filter(Boolean).join('\\n');
      if (joined) {
        document.getElementById('transField').value = joined;
        rec.transcription = joined;
        markDirty();
      }
    }

    function copyGeminiToEditor() {
      const rec = currentRecord(); if (!rec) return;
      const draft = rec.gemini_draft_text || '';
      if (!draft) { alert('No Gemini draft stored for this document.'); return; }
      document.getElementById('transField').value = draft;
      if (Array.isArray(rec.gemini_draft_lines) && rec.gemini_draft_lines.length) {
        rec.line_transcriptions = rec.gemini_draft_lines.map((l, i) => ({
          line_no: l.line_index || (i + 1),
          text: l.text || '',
          text_style: rec.text_style || 'handwritten',
          is_illegible: /\\[illegible\\]/i.test(l.text || '') || Boolean(l.uncertain),
        }));
        renderLineRows(rec);
      }
      markDirty();
    }

    async function loadLineCrops(docId) {
      const box = document.getElementById('lineCropsBox');
      const countEl = document.getElementById('cropLineCount');
      if (!serverConnected) {
        countEl.textContent = '0';
        return;
      }
      box.innerHTML = '<div class="meta">Segmenting cropped line strips...</div>';
      try {
        const res = await fetch(`/api/lines/${encodeURIComponent(docId)}`);
        if (!res.ok) throw new Error('line api error');
        const payload = await res.json();
        const lines = payload.lines || [];
        countEl.textContent = String(lines.length);
        if (!lines.length) {
          box.innerHTML = '<div class="meta">No isolated text bands detected on this image.</div>';
          return;
        }
        box.innerHTML = '';
        lines.forEach((ln) => {
          const card = document.createElement('div');
          card.className = 'crop-strip';
          card.innerHTML = `<div class="meta" style="justify-content:space-between;margin-bottom:4px;"><strong>Line crop #${ln.line_index}</strong><span>${ln.width}&times;${ln.height}px</span></div><img alt="Line crop ${ln.line_index}" src="${ln.data_url}" />`;
          box.appendChild(card);
        });
      } catch {
        countEl.textContent = '0';
        box.innerHTML = '<div class="meta">Line crop server endpoint unavailable.</div>';
      }
    }

    function renderCurrent() {
      const verifiedRows = allRecords.filter(r => r.annotation_status === 'verified');
      const verified = verifiedRows.length;
      const trV = verifiedRows.filter(r => r.proposed_split === 'train').length;
      const vaV = verifiedRows.filter(r => r.proposed_split === 'val').length;
      const teV = verifiedRows.filter(r => r.proposed_split === 'test').length;
      document.getElementById('counterBadge').textContent = `Verified: ${verified} / ${allRecords.length}`;
      document.getElementById('splitProgressBadge').textContent = `Train ${trV}/30 | Val ${vaV}/5 | Test ${teV}/10`;
      const rec = currentRecord();
      if (!rec) {
        document.getElementById('recordMeta').textContent = 'No matching images in current filter.';
        document.getElementById('previewImg').style.display = 'none';
        document.getElementById('noImgMsg').style.display = 'block';
        return;
      }
      document.getElementById('jumpSelect').value = String(viewPos);
      document.getElementById('recordMeta').innerHTML =
        `<strong>${rec.image_id}</strong> &bull; Doc: <code>${rec.document_id}</code> &bull; Cluster: <code>${rec.duplicate_cluster_id}</code> &bull; Split: <strong>${rec.proposed_split}</strong> &bull; File: <code>${rec.image_path}</code>`;
      document.getElementById('dupWarning').textContent =
        rec.is_primary_in_cluster === false ? `Exact/Near duplicate in cluster ${rec.duplicate_cluster_id}` : '';
      document.getElementById('langField').value = rec.language || 'en';
      document.getElementById('scriptField').value = rec.script || 'Latin';
      document.getElementById('styleField').value = rec.text_style || 'handwritten';
      document.getElementById('geminiDraftField').value = rec.gemini_draft_text || '';
      const gMeta = rec.gemini_structured || {};
      const tagsBox = document.getElementById('geminiTagsBox');
      tagsBox.innerHTML = '';
      if (rec.gemini_draft_text) {
        const meds = (gMeta.medications || []).join(', ') || 'none detected';
        const doses = (gMeta.dosages || []).join(', ') || '—';
        const freqs = (gMeta.frequencies || []).join(', ') || '—';
        const durs = (gMeta.durations || []).join(', ') || '—';
        const unc = (gMeta.uncertain_segments || []).length;
        const ill = Number(gMeta.illegible_markers || 0);
        tagsBox.innerHTML = `
          <span class="tag"><strong>Meds:</strong> ${meds}</span>
          <span class="tag"><strong>Dosage:</strong> ${doses}</span>
          <span class="tag"><strong>Freq:</strong> ${freqs}</span>
          <span class="tag"><strong>Dur:</strong> ${durs}</span>
          <span class="tag ${unc + ill > 0 ? 'tag-warn' : ''}"><strong>Uncertain:</strong> ${unc} | <strong>[illegible]:</strong> ${ill}</span>
        `;
      }
      document.getElementById('draftField').value = rec.draft_ocr_text || '';
      document.getElementById('transField').value = rec.transcription || '';
      document.getElementById('statusField').value = rec.annotation_status || 'unverified';
      document.getElementById('reviewField').value = rec.review_status || 'pending';
      document.getElementById('annotatorField').value = rec.annotator_id || '';
      document.getElementById('notesField').value = rec.annotator_notes || '';
      if ((!rec.line_transcriptions || !rec.line_transcriptions.length) && Array.isArray(rec.gemini_draft_lines) && rec.gemini_draft_lines.length) {
        rec.line_transcriptions = rec.gemini_draft_lines.map((l, i) => ({
          line_no: l.line_index || (i + 1),
          text: l.text || '',
          text_style: rec.text_style || 'handwritten',
          is_illegible: Boolean(l.uncertain),
        }));
      }
      renderLineRows(rec);
      loadLineCrops(rec.document_id);

      const procName = (rec.processed_image_path || '').split('/').pop();
      const rawName = (rec.image_path || '').split('/').pop();
      const img = document.getElementById('previewImg');
      const noImg = document.getElementById('noImgMsg');

      const blobUrl = localImgMap.get(procName) || localImgMap.get(rawName);
      if (blobUrl) {
        img.onload = () => resetView();
        img.src = blobUrl;
        img.style.display = 'block';
        noImg.style.display = 'none';
      } else if (serverConnected) {
        img.onload = () => resetView();
        img.src = `/api/image/${encodeURIComponent(procName)}`;
        img.style.display = 'block';
        noImg.style.display = 'none';
      } else {
        img.style.display = 'none';
        noImg.style.display = 'block';
      }
    }

    function step(delta) {
      if (!filteredIndices.length) return;
      persistCurrentToMemory();
      viewPos = Math.max(0, Math.min(filteredIndices.length - 1, viewPos + delta));
      renderCurrent();
    }

    function quickSet(status, review, advance) {
      if (!filteredIndices.length) return;
      if (status === 'verified' && !document.getElementById('transField').value.trim()) {
        alert('Quality Check: Cannot mark Verified with an empty transcription. Enter verified text or [illegible], or Reject Image.');
        return;
      }
      document.getElementById('statusField').value = status;
      document.getElementById('reviewField').value = review;
      persistCurrentToMemory();
      saveProgress();
      if (advance) step(1); else renderCurrent();
    }

    function insertToken(tok) {
      const ta = document.getElementById('transField');
      const start = ta.selectionStart ?? ta.value.length;
      ta.value = ta.value.slice(0, start) + tok + ta.value.slice(ta.selectionEnd ?? start);
      markDirty();
    }

    async function saveProgress() {
      persistCurrentToMemory();
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(allRecords)); } catch {}
      if (serverConnected) {
        const res = await fetch('/api/save', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(allRecords)
        });
        if (res.ok) { markClean('Saved to annotations_verified.json'); rebuildJumpMenu(); return; }
      }
      markClean('Saved Draft in Browser Storage');
      rebuildJumpMenu();
    }

    function restoreFromStorage() {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) { alert('No browser draft found yet.'); return; }
      loadRecords(JSON.parse(saved));
    }

    function validateBeforeExport() {
      persistCurrentToMemory();
      const errors = [];
      const seenIds = new Set();
      const clusterSplits = new Map();
      const validLangs = new Set(['en', 'bn', 'mixed', 'unknown']);

      allRecords.forEach((r) => {
        if (!r.image_id || !r.document_id) errors.push(`Missing ID on entry ${r.image_path}`);
        if (seenIds.has(r.image_id)) errors.push(`Duplicate image_id: ${r.image_id}`);
        seenIds.add(r.image_id);
        if (!validLangs.has(r.language)) errors.push(`Invalid language "${r.language}" on ${r.image_id}`);
        const cid = r.duplicate_cluster_id || r.document_id;
        if (clusterSplits.has(cid) && clusterSplits.get(cid) !== r.proposed_split) {
          errors.push(`Cluster ${cid} split leakage across train/val/test!`);
        }
        clusterSplits.set(cid, r.proposed_split);
        if (r.annotation_status === 'verified' && !(r.transcription || '').trim()) {
          errors.push(`Verified record ${r.image_id} has empty transcription`);
        }
      });

      const qcBox = document.getElementById('qcBox');
      if (errors.length) {
        qcBox.className = 'qc-box qc-err';
        qcBox.innerHTML = `<strong>QC Errors (${errors.length}):</strong> ` + errors.slice(0, 6).join(' | ');
        return false;
      }
      const verified = allRecords.filter(r => r.annotation_status === 'verified').length;
      qcBox.className = 'qc-box qc-ok';
      qcBox.textContent = `QC Validation Passed (${allRecords.length} records checked, ${verified} verified).`;
      return true;
    }

    function runQcCheck() { validateBeforeExport(); }

    function triggerDownload(content, filename, mime) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([content], { type: mime }));
      a.download = filename;
      a.click();
    }

    function exportJson() {
      if (!validateBeforeExport()) return;
      saveProgress();
      triggerDownload(JSON.stringify(allRecords, null, 2), 'annotations_verified.json', 'application/json;charset=utf-8');
    }

    function exportCsv() {
      if (!validateBeforeExport()) return;
      const cols = ['image_id','image_path','processed_image_path','document_id','duplicate_cluster_id','proposed_split','language','script','text_style','transcription','annotation_status','review_status','unreadable_segments_present','annotator_id','annotator_notes','source_dataset'];
      const esc = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const lines = [cols.join(','), ...allRecords.map(r => cols.map(c => esc(r[c])).join(','))];
      // UTF-8 BOM preserves Bengali characters in Excel cleanly
      triggerDownload('\uFEFF' + lines.join('\\n'), 'annotations_verified.csv', 'text/csv;charset=utf-8');
    }

    // Detect optional loopback Python annotate_server cleanly (zero external calls)
    (async () => {
      if (window.location.protocol.startsWith('http') && ['127.0.0.1', 'localhost'].includes(window.location.hostname)) {
        try {
          const resp = await fetch('/api/records');
          if (resp.ok) {
            serverConnected = true;
            document.getElementById('modeBadge').textContent = 'Local Loopback Save Ready';
            document.getElementById('modeBadge').style.background = '#2D6A4F';
            loadRecords(await resp.json());
          }
        } catch {}
      }
    })();
  </script>
</body>
</html>
"""


def generate_annotation_artifacts(
    pseudo_label_limit: int = 0,
    model_name: str = "microsoft/trocr-small-handwritten",
    preserve_existing_drafts: bool = True,
) -> dict[str, Any]:
    if not MANIFEST_PATH.exists():
        raise FileNotFoundError(f"Prepared manifest missing: {MANIFEST_PATH}. Run prepare_dataset.py first.")

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    ANNOTATIONS_DIR.mkdir(parents=True, exist_ok=True)

    existing_by_doc: dict[str, dict[str, Any]] = {}
    template_json_path = ANNOTATIONS_DIR / "annotations_template.json"
    if preserve_existing_drafts and template_json_path.exists():
        try:
            for item in json.loads(template_json_path.read_text(encoding="utf-8")):
                if item.get("document_id"):
                    existing_by_doc[item["document_id"]] = item
        except Exception:
            existing_by_doc = {}

    pipeline: PrescriptionOcrPipeline | None = None
    if pseudo_label_limit > 0:
        pipeline = PrescriptionOcrPipeline(model_name_or_path=model_name)

    annotation_rows: list[dict[str, Any]] = []
    pseudo_labeled_count = 0

    for idx, rec in enumerate(manifest.get("records", []), start=1):
        prev = existing_by_doc.get(rec["document_id"], {})
        draft_text = prev.get("draft_ocr_text", "")
        draft_conf = prev.get("draft_ocr_confidence", 0.0)
        status = prev.get("annotation_status", "unverified")
        note = prev.get("annotator_notes", "Ground-truth human transcription required before training.")

        if draft_text and status == "pseudo_label_unverified":
            pseudo_labeled_count += 1
        elif pipeline is not None and pseudo_labeled_count < pseudo_label_limit and rec.get("is_primary_in_cluster", True) and not draft_text:
            img_path = REPO_ROOT / rec["processed_image_path"]
            res = pipeline.recognize_prescription(img_path, max_lines=10)
            draft_text = res.get("raw_text", "")
            draft_conf = res.get("average_confidence", 0.0)
            status = "pseudo_label_unverified"
            note = f"Draft from {model_name} (latency {res.get('latency_ms')}ms). UNVERIFIED PSEUDO-LABEL — requires clinical verification."
            pseudo_labeled_count += 1

        row = {
            "image_id": f"img_{idx:03d}",
            "image_path": rec["raw_image_path"],
            "processed_image_path": rec["processed_image_path"],
            "document_id": rec["document_id"],
            "duplicate_cluster_id": rec["duplicate_cluster_id"],
            "is_primary_in_cluster": bool(rec.get("is_primary_in_cluster", True)),
            "proposed_split": rec["proposed_split"],
            "language": prev.get("language", "en"),
            "script": prev.get("script", "Latin"),
            "text_style": prev.get("text_style", "handwritten"),
            "transcription": prev.get("transcription", ""),
            "line_transcriptions": prev.get("line_transcriptions", []),
            "gemini_draft_text": prev.get("gemini_draft_text", ""),
            "gemini_draft_lines": prev.get("gemini_draft_lines", []),
            "gemini_structured": prev.get("gemini_structured", {}),
            "gemini_draft_source_doc": prev.get("gemini_draft_source_doc", ""),
            "draft_ocr_text": draft_text,
            "draft_ocr_confidence": draft_conf,
            "annotation_status": status if prev.get("annotation_status") in ANNOTATION_SCHEMA["allowed_annotation_statuses"] else "unverified",
            "review_status": prev.get("review_status", "pending"),
            "unreadable_segments_present": bool(prev.get("unreadable_segments_present", False)),
            "annotator_id": prev.get("annotator_id", ""),
            "annotator_notes": note,
            "source_dataset": rec["source_dataset"],
        }
        annotation_rows.append(row)

    (ANNOTATIONS_DIR / "annotation_schema.json").write_text(
        json.dumps(ANNOTATION_SCHEMA, indent=2), encoding="utf-8"
    )
    template_json_path.write_text(
        json.dumps(annotation_rows, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    nested_keys = {"line_transcriptions", "gemini_draft_lines", "gemini_structured"}
    csv_fields = [k for k in annotation_rows[0].keys() if k not in nested_keys] if annotation_rows else ANNOTATION_SCHEMA["required_fields"]
    with (ANNOTATIONS_DIR / "annotations_template.csv").open("w", newline="", encoding="utf-8-sig") as f:
        writer = csv.DictWriter(f, fieldnames=csv_fields)
        writer.writeheader()
        for r in annotation_rows:
            writer.writerow({k: r.get(k, "") for k in csv_fields})

    (ANNOTATIONS_DIR / "annotator.html").write_text(build_annotator_html(), encoding="utf-8")

    verified_count = sum(1 for r in annotation_rows if r["annotation_status"] == "verified" and r["transcription"].strip())
    return {
        "total_annotation_records": len(annotation_rows),
        "pseudo_labeled_drafts": pseudo_labeled_count,
        "verified_pairs": verified_count,
        "ready_for_supervised_training": verified_count >= 30,
        "recommended_min_verified_documents": 30,
        "recommended_target_verified_documents": manifest.get("unique_duplicate_clusters", 121),
        "files_written": [
            "ml/ocr/data/annotations/annotation_schema.json",
            "ml/ocr/data/annotations/annotations_template.json",
            "ml/ocr/data/annotations/annotations_template.csv",
            "ml/ocr/data/annotations/annotator.html",
        ],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Prepare annotation templates & optional unverified pseudo-labels.")
    parser.add_argument("--pseudo-label-limit", type=int, default=0)
    parser.add_argument("--model", type=str, default="microsoft/trocr-small-handwritten")
    parser.add_argument("--no-preserve-drafts", action="store_true")
    args = parser.parse_args()

    result = generate_annotation_artifacts(
        pseudo_label_limit=args.pseudo_label_limit,
        model_name=args.model,
        preserve_existing_drafts=not args.no_preserve_drafts,
    )
    print(json.dumps(result, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
