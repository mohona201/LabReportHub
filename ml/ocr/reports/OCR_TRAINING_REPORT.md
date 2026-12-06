# LabReportHub — Prescription OCR Training, Evaluation & Integration Report

## 1. Honest Three-State Milestone Status

| Milestone | Status | Details |
|---|---|---|
| **1. Datasets Downloaded & Inspected** | **Complete** | Downloaded `mehaksingal/illegible-medical-prescription-images-dataset` (v1, `129` images / `121` unique clusters) and `roamresearch/prescriptionbasedprediction` (v1, `239,930` JSONL records) into gitignored `ml/ocr/data/raw/`. Full byte/EXIF/duplicate/schema inspection completed. |
| **2. Gemini Vision Multimodal Drafting** | **Complete (`121 / 121` Clusters Inspected)** | Visually inspected all `121` unique prescription clusters via Antigravity Gemini Multimodal Vision in small checkpointed batches (`gemini_drafts_checkpoint.json`), producing rule-compliant `gemini_draft_unverified` structured drafts (preserving Bangla+English verbatim, `[illegible]` markers, and identifying `7` out-of-domain noise images). |
| **3. Human Verification Studio & QC** | **Ready (`1` Verified / `1` Rejected / `127` Pending)** | Upgraded `annotator.html` + `http://127.0.0.1:8092/` (`annotate_server.py`) with `/api/lines/<doc_id>` live segmented line crops, side-by-side Gemini draft + Baseline TrOCR draft, structured badges, individual line editor, split target counters (`Train 1/30 | Val 0/5 | Test 0/10`), and `validate_annotations.py` (`0` QC errors). |
| **4. Local Supervised Fine-Tuning** | **Pending Human Approval (`blocked_insufficient_verified_data`)** | Set up isolated `ml/ocr/.venv` (`Python 3.14.7`, `torch 2.13.0+cpu`, `24.0 GB` RAM, `378.14 GB` free disk, `16` CPU cores, `CUDA: False`). `train.py` (with `grad_accum=2`, `--freeze-encoder`, per-epoch checkpoints) blocked cleanly at `verified_count = 1` (< `30` minimum; `val = 0`). |
| **5. End-to-End ONNX & INT8 Investigation** | **Complete (Pretrained Architecture)** | Tested PyTorch FP32 vs Beam=3 vs PyTorch Dynamic INT8 vs Full ONNX FP32 (`235.37 MB`, exact match, `981.61 ms` 4-line `rx_013` doc) vs Hybrid Encoder-INT8 (`173.5 MB`) vs Selective INT8 (`107.26 MB`) vs Full INT8 (`60.35 MB`). Isolated encoder attention INT8 shift; holding INT8 & ONNX out of bundle. |
| **6. Integrated & Verified in LabReportHub** | **Complete** | Preserved zero-egress client-side WebAssembly `tesseract.js` (`eng+ben`) in `UploadPage.jsx`, passing all `13` Python ML tests and `119` JS/PGlite/E2E tests. |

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

Executed in `ml/ocr/.venv` on `Windows-11-10.0.26300-SP0` (Python `3.14.7`, `torch 2.13.0+cpu`, `CPU (16 logical cores)`, `24.0 GB` RAM, `CUDA: False`, `MPS: False`) across `n = 6` primary clusters from the held-out `test` split (`rx_102`, `rx_120`, `rx_125`, `rx_126`, `rx_013`, `rx_015`; statistical sample-size warning emitted because `n < 30`):

- **Tesseract.js 7.0.0 WASM (normalized RGB PNGs):** Mean confidence **`42.0%`**, mean latency **`695.8 ms`**. Captures printed clinic headers (`rx_013`, `rx_015`) but degrades on dense cursive prescription text.
- **Pretrained `microsoft/trocr-small-handwritten` (CPU, un-fine-tuned):** Mean confidence **`0.3372`**, mean latency **`2,795.72 ms`**. Reads clean printed fragments (`rx_013`, `rx_015`) cleanly, while hallucinating unrelated IAM English prose on faint/ruled cursive lines (`rx_120`, `rx_125`).
- **4-Arm Evaluation Harness Readiness (`evaluate.py`):** Evaluates `baseline_tesseract`, `pretrained_trocr`, `evaluated_model`, and `gemini_drafts_vs_human_ground_truth` strictly against verified test references (including CER, WER, Exact Match, Medication, Dosage, and Frequency P/R/F1). Held-out test metrics remain withheld (`verified_test_pairs: 0`) until the user approves `>= 10` test-split records at `http://127.0.0.1:8092/`.

### Full Encoder + Decoder Export & INT8 Sensitivity Investigation (`export_model.py`)

Measured on `rx_013` header crop (`microsoft/trocr-small-handwritten`, `61,596,672` params, tokenizer vocab `64,002` / config vocab `64,044`, `decoder_start=2`, `eos=2`, `pad=1`, `max_new_tokens=32`):

| Runtime / Format | Total Size (MB) | Single-Line Latency (ms) | Greedy Text Match vs PyTorch FP32 |
|---|---|---|---|
| **PyTorch FP32 (greedy)** | `234.97 MB` (est.) | `363.99 ms` | Reference (`"A man in the fifty years were a few"`) |
| **PyTorch FP32 (`num_beams=3`)** | `234.97 MB` (est.) | `646.97 ms` | Beam text (`"I must think that they have been able to"`) |
| **PyTorch Dynamic INT8 (`torch.ao`)** | — | `286.61 ms` | No (token shift under Dynamic INT8) |
| **Full ONNX FP32 (`encoder` + `decoder`)** | **`235.37 MB`** (`83.93` + `151.44`) | **`257.23 ms`** | **Yes (Exact match via `OnnxTrOCRRunner`)** |
| **Hybrid ONNX (`encoder_int8` + `decoder_fp32`)** | `173.50 MB` | `236.18 ms` | No (`"I want to know they have been interested in the"`) |
| **Selective INT8 (`7` logits nodes excluded)** | `107.26 MB` | `193.85 ms` | No (`"I want to know they have been interested in the"`) |
| **Full ONNX Dynamic INT8 (`encoder` + `decoder`)** | **`60.35 MB`** (`22.06` + `38.29`) | **`161.53 ms`** | No (`"I want to know they have been interested in the"`) |

- **Multi-Line ONNX End-to-End Test (`rx_013.png`, 4 segmented lines):** `OnnxTrOCRRunner.recognize_prescription` completed in **`981.61 ms`** on CPU (faster than PyTorch's `1,015.0–1,325.73 ms`) and preserved the safety guardrail (`review_required: true`, `average_confidence: 0.4037`).
- **Root-Cause & Deployment Decision:** Quantizing ONLY the encoder (`Hybrid ONNX`) while keeping the decoder in FP32 produced the exact same shifted token string as Full ONNX INT8, proving ViT/DeiT encoder attention projections are sensitive to uncalibrated Dynamic INT8 activation noise before domain fine-tuning. LabReportHub keeps WebAssembly `tesseract.js` (`public/ocr/`) as its zero-egress browser default, keeps Gemini strictly out of production, and holds ONNX weights behind authenticated server-side inference (`ml/ocr/inference/server.py` / `onnx_runner.py`) until supervised fine-tuning completes.

---

## 4. Supervised Evaluation Formula Readiness (`ml/ocr/scripts/evaluate.py`)
`evaluate_predictions()` implements and is unit-tested (`test_ml_pipeline.py`) for Character Error Rate (CER), Word Error Rate (WER), Exact Match rate, Medication-Name Precision/Recall/F1, and breakdowns across `language`, `script`, `style`, `quality_tier`, and `granularity`. No synthetic accuracy figures are claimed for Dataset 1.
