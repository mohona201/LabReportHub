# LabReportHub — Prescription OCR Training, Evaluation & Integration Report

## 1. Honest Three-State Milestone Status

| Milestone | Status | Details |
|---|---|---|
| **1. Datasets Downloaded & Inspected** | **Complete** | Downloaded `mehaksingal/illegible-medical-prescription-images-dataset` (v1, `129` images / `121` unique clusters) and `roamresearch/prescriptionbasedprediction` (v1, `239,930` JSONL records) into gitignored `ml/ocr/data/raw/`. Full byte/EXIF/duplicate/schema inspection completed. |
| **2. Supervised Model Fine-Tuned & Evaluated** | **Blocked on Missing Ground Truth (Pipeline Ready)** | Dataset 1 contains **0 ground-truth transcriptions and 0 bounding boxes**. Per strict non-fabrication policy, supervised fine-tuning in `train.py` was **blocked** (`verified_count = 0`). Completed full reproducible pipeline (`train.py`, `evaluate.py`, `export_model.py`, `annotator.html`) and ran real unlabeled operational benchmarks (`Tesseract 7.0.0` vs pretrained `trocr-small-handwritten`). |
| **3. Integrated & Verified in LabReportHub** | **Complete** | Added specialized client-side Handwritten Prescription OCR mode in `UploadPage.jsx` (`prescriptionOcrService.js`, `prescriptionParser.js`, `preparePrescriptionCanvas`) alongside the untouched general Medical Report OCR pipeline. |

---

## 2. Dataset Inspection Findings

### Dataset 1 (`mehaksingal/illegible-medical-prescription-images-dataset`)
- **Total files:** `129` (all named `.jpg` under `data/`), `28,421,864` bytes, `0` corrupted files, `0` annotation/text files.
- **Hidden container format mismatch:** Inspecting image binary signatures via PIL revealed `84` JPEG, `21` WEBP, `15` PNG, `7` GIF, and `2` BMP payloads (`RGB: 108`, `P: 10`, `RGBA: 6`, `L: 5`), dimensions `191x139` to `3120x4160` (median `726x770`).
- **Duplicates:** `3` exact SHA-256 duplicate pairs (`114/83`, `41/70`, `61/94`) plus `2` near-duplicate dHash pairs (`100/37`, `128/4`) -> **`121` distinct duplicate clusters**, split strictly by `duplicate_cluster_id` into `85` train / `18` val / `18` test clusters.
- **Minimum verified labels needed:** At least **30–80 human-verified full prescriptions** (ideally all **121 unique clusters**, yielding ~600–1,000 verified line crops via `ml/ocr/data/annotations/annotator.html`) before fine-tuning and reporting true held-out CER/WER.

### Dataset 2 (`roamresearch/prescriptionbasedprediction`)
- **Total records:** `239,930` JSONL rows (`163,988,932` bytes), `0` images, `282` US healthcare specialties, `2,394` normalized unique medication names extracted from `cms_prescription_counts` (`39` invalid/empty keys skipped).
- **Suitability & License Verdict:** **Excluded from production deployment** due to **CC BY-NC-SA 4.0** ShareAlike/NonCommercial license terms and **US Medicare formulary mismatch** with Bangladesh clinical brand names (*Napa*, *Sergel*, *Seclo*, *Maxpro*, etc.). Stored strictly for research in `ml/ocr/data/processed/us_cms_medication_lexicon_research_only.json` (`allow_in_production: false`).

---

## 3. Baseline vs Pretrained TrOCR Empirical Operational Benchmark (Unlabeled Test Split)

Executed directly on `n = 6` primary clusters from the held-out `test` split (`rx_102`, `rx_120`, `rx_125`, `rx_126`, `rx_013`, `rx_015`):

- **Tesseract.js 7.0.0 WASM (normalized RGB PNGs):** Mean confidence **`42.0%`**, mean latency **`582.55 ms`**. Fails cleanly to extract legible cursive medications (producing noisy characters on dense cursive sheets), though captures printed clinic headers cleanly (`rx_013`, `rx_015`).
- **Pretrained `microsoft/trocr-small-handwritten` (CPU, un-fine-tuned):** Mean confidence **`0.3372`**, mean latency **`2,565.45 ms`**. Reads clean printed header fragments on `rx_013` / `rx_015` cleanly, but hallucinates unrelated IAM-style English sentences on faint/ruled cursive lines (`rx_120`, `rx_125`).
- **Model Size & ONNX Feasibility (`export_model.py`):**
  - Parameters: `61,596,672` (`234.97 MB` estimated FP32 / `58.74 MB` INT8)
  - ONNX encoder export (`ml/ocr/models/trocr_encoder.onnx`): `83.87 MB`
  - Single-line CPU inference latency: `325.66 ms` (`~3.26s` for 10 lines on CPU)
  - **Architectural decision:** Bundling an >80 MB ONNX transformer inside Vercel frontend static assets harms mobile load and memory; LabReportHub runs WebAssembly OCR in-browser as the default zero-egress path and scaffolds an authenticated in-memory Python inference endpoint (`ml/ocr/inference/server.py`) for optional server deployment once fine-tuned weights exist.

---

## 4. Supervised Evaluation Formula Readiness (`ml/ocr/scripts/evaluate.py`)
`evaluate_predictions()` implements and is unit-tested (`test_ml_pipeline.py`) for Character Error Rate (CER), Word Error Rate (WER), Exact Match rate, Medication-Name Precision/Recall/F1, and breakdowns across `language`, `script`, `style`, `quality_tier`, and `granularity`. No synthetic accuracy figures are claimed for Dataset 1.
