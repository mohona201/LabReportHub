# LabReportHub — Prescription OCR Training, Evaluation & Integration Report

## 1. Honest Three-State Milestone Status

| Milestone | Status | Details |
|---|---|---|
| **1. Datasets Downloaded & Inspected** | **Complete** | Downloaded `mehaksingal/illegible-medical-prescription-images-dataset` (v1, `129` images / `121` unique clusters) and `roamresearch/prescriptionbasedprediction` (v1, `239,930` JSONL records) into gitignored `ml/ocr/data/raw/`. Full byte/EXIF/duplicate/schema inspection completed. |
| **2. Human Annotation Studio & QC Validation** | **Complete (`0` Verified Pairs Entered Yet)** | Upgraded `ml/ocr/data/annotations/annotator.html` + strict loopback `annotate_server.py` (zoom, pan, 90°/fine rotation, contrast/brightness, English + Bangla UTF-8 + Mixed, printed vs handwritten `text_style`, `[illegible]` marker, optional line-level editor, auto-save, and pre-export QC) plus `validate_annotations.py` enforcing v2.0.0 schema checks (`0` QC errors, `0 / 30` verified prescriptions). |
| **3. Supervised Model Fine-Tuned** | **Pending Human Annotations (Blocked Cleanly)** | Dataset 1 contains **0 human-verified transcriptions** (`123` `unverified`, `6` `pseudo_label_unverified`, `129` `pending` review). `train.py` enforces hardware inspection (`CPU 16 logical cores`, `CUDA: False`), Epoch 0 validation baseline, early stopping (`patience=3`), and `check_overfitting_signal()`, and cleanly aborts (`blocked_insufficient_verified_data`) until `>= 30` verified pairs exist. |
| **4. End-to-End ONNX + INT8 Benchmarking** | **Complete** | Exported and benchmarked **both visual encoder and autoregressive decoder** in FP32 (`235.37 MB` total, `228.21 ms`, exact PyTorch FP32 match) and Dynamic INT8 (`60.35 MB` total, `168.05 ms`) via `OnnxTrOCRRunner`. Confirmed weights remain too heavy for client bundle. |
| **5. Integrated & Verified in LabReportHub** | **Complete** | Preserved client-side WebAssembly `tesseract.js` (`eng+ben`) for both medical reports and the dedicated handwritten prescription workflow in `UploadPage.jsx`, backed by automated tests (`tests/ocrBrowser.e2e.test.js`, `tests/prescriptionOcr.test.js`, and 11 tests in `ml/ocr/tests/test_ml_pipeline.py`). |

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

## 3. Baseline vs Pretrained TrOCR & Full Encoder-Decoder ONNX Benchmarks

Executed directly on `Windows-11-10.0.26300-SP0` (Python `3.14.7`, `torch 2.13.0+cpu`, `CPU (16 logical cores)`, `CUDA: False`) across `n = 6` primary clusters from the held-out `test` split (`rx_102`, `rx_120`, `rx_125`, `rx_126`, `rx_013`, `rx_015`; statistical sample-size warning emitted because `n < 30`):

- **Tesseract.js 7.0.0 WASM (normalized RGB PNGs):** Mean confidence **`42.0%`**, mean latency **`668.71 ms`**. Captures printed clinic headers (`rx_013`, `rx_015`) but degrades on dense cursive prescription text.
- **Pretrained `microsoft/trocr-small-handwritten` (CPU, un-fine-tuned):** Mean confidence **`0.3372`**, mean latency **`2,692.79 ms`**. Reads clean printed fragments (`rx_013`, `rx_015`) cleanly, while hallucinating unrelated IAM English prose on faint/ruled cursive lines (`rx_120`, `rx_125`).

### Full Encoder + Decoder Export & Dynamic INT8 Benchmark (`export_model.py`)

Measured on `rx_013` header crop (`microsoft/trocr-small-handwritten`, `61,596,672` params, greedy decode `max_new_tokens=32`):

| Runtime / Format | Total Size (MB) | Single-Line Latency (ms) | Greedy Text Match vs PyTorch FP32 |
|---|---|---|---|
| **PyTorch FP32** | `234.97 MB` (est.) | `337.91 ms` | Reference (`"A man in the fifty years were a few"`) |
| **PyTorch Dynamic INT8 (`torch.ao`)** | — | `270.52 ms` | No (pre-finetune token shift without calibration) |
| **Full ONNX FP32 (`encoder` + `decoder`)** | **`235.37 MB`** (`83.93` + `151.44`) | **`228.21 ms`** | **Yes (Exact match via `OnnxTrOCRRunner`)** |
| **Full ONNX Dynamic INT8 (`encoder` + `decoder`)** | **`60.35 MB`** (`22.06` + `38.29`) | **`168.05 ms`** | No (pre-finetune token shift without calibration) |

- **Architectural Decision:** Even after INT8 quantization reduces full encoder + decoder weights by ~74.4% (`235.37 MB` -> `60.35 MB`), `60.35 MB` still exceeds practical mobile download/memory budgets and still requires supervised prescription fine-tuning before medical deployment. LabReportHub keeps WebAssembly `tesseract.js` in-browser (`public/ocr/`) as the default zero-egress path and reserves authenticated server-side inference (`ml/ocr/inference/server.py` + `onnx_runner.py`) for verified fine-tuned weights.

---

## 4. Supervised Evaluation Formula Readiness (`ml/ocr/scripts/evaluate.py`)
`evaluate_predictions()` implements and is unit-tested (`test_ml_pipeline.py`) for Character Error Rate (CER), Word Error Rate (WER), Exact Match rate, Medication-Name Precision/Recall/F1, and breakdowns across `language`, `script`, `style`, `quality_tier`, and `granularity`. No synthetic accuracy figures are claimed for Dataset 1.
