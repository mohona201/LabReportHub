# LabReportHub — Specialized Prescription OCR ML Pipeline

Modular, reproducible Python & ONNX pipeline for handwritten medical prescription OCR (`ml/ocr/`), isolated from LabReportHub's Vite/Vercel frontend bundle and Supabase production database.

## Directory Layout

- `scripts/download_mendeley_datasets.py` — SHA-256 verified downloader for CC BY 4.0 Mendeley Bangladesh datasets (`tg2hm7n2bs` v2 & `dsb5r6vskg` v3) under `ml/ocr/data/external/`
- `scripts/prepare_external_datasets.py` — Stem/extension normalizer, conflict quarantine (`quarantined_records.json`), `dHash <= 6` Connected-Component clustering, zero-leakage train/val/test manifests, and contact sheet previews
- `scripts/train_rxhandbd_trocr.py` — Two-phase CPU-optimized TrOCR fine-tuning (Phase A cached-encoder decoder warmup + Phase B joint top-2 ViT block adaptation + optional consensus supplement)
- `scripts/train_rxhandbd_crnn.py` — Custom `RxHandCRNN` (`3.44M` param CNN + 2-layer BiLSTM + CTC) word trainer with `OneCycleLR` and resumable checkpoints
- `scripts/calibrate_full_page_pipeline.py` — Builds CC BY 4.0 train-only medication lexicon (`2,486` terms) and calibrates OpenCV adaptive full-page word segmentation (`detect_prescription_word_boxes`) on `Dataset A val`
- `scripts/prepare_consensus_lines.py` — Leakage-guarded consensus crop extractor across the unlabeled Kaggle 121-cluster cohort + non-ground-truth Gemini drafts
- `scripts/export_and_verify_onnx.py` — Exports FP32 & Dynamic INT8 ONNX models (`TrOCR` + `RxHandCRNN`) with automated PyTorch equivalence & INT8 accuracy rejection gating
- `scripts/evaluate_all_tasks.py` — Multi-task benchmark suite across Task A (`RxHandBD` `1,115` untouched `Test_Set`), Task B (`Dataset A` held-out pages), and Task C (Kaggle `121` unlabeled clusters)
- `inference/word_preprocess.py`, `inference/crnn_model.py`, `inference/pipeline.py`, `inference/onnx_runner.py`, & `inference/server.py` — Shared train/serve preprocessing, PyTorch & ONNX Runtime runners (`OnnxTrOCRRunner`, `OnnxCrnnRunner`), non-destructive lexicon suggestions, mandatory `review_required` safety gates, and optional Supabase JWT-authenticated inference endpoint (`127.0.0.1:8091`)
- `reports/` — `DATASET_AUDIT.md`, `DATASET_ATTRIBUTION.md`, `TRAINING_RESULTS.md`, and `EVALUATION_RESULTS.md`
- `tests/test_ml_pipeline.py` — Comprehensive ML, leakage, Unicode Bangla, ONNX parity, and clinical safety test suite

## Reproducing the End-to-End Pipeline

```powershell
# 1. Download & verify Mendeley Bangladesh datasets (CC BY 4.0)
.\ml\ocr\.venv\Scripts\python.exe ml\ocr\scripts\download_mendeley_datasets.py

# 2. Audit, deduplicate, and create zero-leakage manifests + contact sheets
.\ml\ocr\.venv\Scripts\python.exe ml\ocr\scripts\prepare_external_datasets.py

# 3. Train fine-tuned TrOCR (Phase A decoder warmup -> Phase B joint top-2 ViT blocks)
.\ml\ocr\.venv\Scripts\python.exe ml\ocr\scripts\train_rxhandbd_trocr.py --decoder-epochs 8 --skip-joint --batch-size 16 --threads 12
.\ml\ocr\.venv\Scripts\python.exe ml\ocr\scripts\train_rxhandbd_trocr.py --resume-best --decoder-epochs 0 --joint-epochs 2 --joint-lr 2.5e-5 --batch-size 16 --threads 12

# 4. Train RxHandCRNN CTC baseline comparison
.\ml\ocr\.venv\Scripts\python.exe ml\ocr\scripts\train_rxhandbd_crnn.py --epochs 16 --batch-size 32 --lr 0.0018 --threads 12

# 5. Calibrate full-page pipeline & export verified ONNX models
.\ml\ocr\.venv\Scripts\python.exe ml\ocr\scripts\calibrate_full_page_pipeline.py
.\ml\ocr\.venv\Scripts\python.exe ml\ocr\scripts\export_and_verify_onnx.py

# 6. Evaluate Tasks A/B/C & run complete ML test suite
.\ml\ocr\.venv\Scripts\python.exe ml\ocr\scripts\evaluate_all_tasks.py --threads 12
.\ml\ocr\.venv\Scripts\python.exe -m unittest discover -s ml\ocr\tests -v
```

## Optional Local Specialized Server Integration

- Browser OCR defaults to `tesseract.js` WebAssembly completely offline for both general lab reports and handwritten prescriptions.
- When running `ml/ocr/inference/server.py` locally (`python -m ml.ocr.inference.server`), `get_pipeline()` automatically prefers the verified FP32 ONNX `TrOCR` artifacts (`ml/ocr/models/onnx/trocr/`) and `medication_lexicon_train.json`, requires valid Supabase Bearer JWT authentication, retains zero patient bytes on disk, and always flags low-confidence outputs for manual review.

## Storage & Privacy Safeguards

- `ml/ocr/data/raw/`, `ml/ocr/data/processed/`, `ml/ocr/data/external/`, `ml/ocr/checkpoints/`, `ml/ocr/models/`, `*.pt`, `*.safetensors`, and `*.onnx` are excluded in `.gitignore`.
- Never place datasets, checkpoints, ONNX binaries, or non-commercial (`CC BY-NC-SA 4.0`) lexicons into `public/`, `src/`, `dist/`, or production Supabase storage.
