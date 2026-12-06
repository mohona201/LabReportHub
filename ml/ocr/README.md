# LabReportHub — Specialized Prescription OCR ML Pipeline

Modular, reproducible Python & ONNX pipeline for handwritten medical prescription OCR (`ml/ocr/`), isolated from LabReportHub's Vite/Vercel frontend bundle and Supabase production storage.

## Directory Layout

- `config/pipeline.yaml` — Reproducible pipeline configuration (datasets, splits, model candidates, safety thresholds)
- `scripts/download_datasets.py` — Authenticated KaggleHub downloader staging datasets under `ml/ocr/data/raw/` (gitignored)
- `scripts/inspect_datasets.py` — Structural, image-header, EXIF, SHA-256/dHash duplicate, and JSONL schema inspection + contact sheet generator
- `scripts/prepare_dataset.py` — Container normalization (JPEG/WEBP/PNG/GIF/BMP -> RGB PNG), quality metrics, duplicate clustering, and leakage-free grouped train/val/test splitting
- `scripts/build_lexicon.py` — Optional CC BY-NC-SA 4.0 US Medicare medication extractor (`allow_in_production: false`)
- `scripts/generate_annotations.py` — Generates `v2.1.0` `annotation_schema.json`, CSV/JSON templates, optional unverified TrOCR drafts, and offline zoom/pan/rotate Bangla+English line-crop `annotator.html`
- `scripts/save_gemini_batch.py` — Checkpoints Antigravity Gemini Vision structured drafts across the `121` deduplicated clusters (`gemini_drafts_checkpoint.json`) with `gemini_draft_unverified` status (preserving existing human-verified edits)
- `scripts/annotate_server.py` — Strict loopback (`127.0.0.1:8092`) local server serving full images (`/api/image/`) and segmented cropped line strips (`/api/lines/`) and persisting verified annotations to `annotations_verified.json` & `.csv`
- `scripts/validate_annotations.py` — Annotation QC validator enforcing ID uniqueness, image integrity, enum validity, empty-verified blocking, split leakage detection, pilot target checks (`30 train / 5 val / 10 test`), and verified training manifest generation
- `scripts/train.py` — Verified-only TrOCR fine-tuning in `ml/ocr/.venv` with hardware/RAM/disk logging, gradient accumulation, optional `--freeze-encoder`, Epoch 0 validation CER/WER baseline, early stopping (`patience=3`), and overfitting diagnostics
- `scripts/evaluate.py` — 4-arm evaluator comparing Tesseract, pretrained TrOCR, fine-tuned TrOCR, and Gemini drafts against human ground truth (CER, WER, Exact Match, Medication/Dosage/Frequency P/R/F1, small-sample warnings, hardware telemetry)
- `scripts/export_model.py` — Exports complete encoder + decoder ONNX FP32 and Dynamic INT8 models (plus Hybrid & Selective INT8 checks) and benchmarks single-line and multi-line `OnnxTrOCRRunner` inference vs PyTorch
- `inference/pipeline.py`, `inference/onnx_runner.py` & `inference/server.py` — Modular preprocessing, line cropping, end-to-end `OnnxTrOCRRunner`, confidence gating, and optional authenticated microservice scaffold
- `tests/test_ml_pipeline.py` — Unit & safety tests

## Reproducing the Workflow

```powershell
# 1. Install ML dependencies
pip install kagglehub transformers jiwer pillow pyyaml pandas scikit-learn sentencepiece tiktoken protobuf onnx onnxruntime onnxscript

# 2. Download Kaggle datasets into ml/ocr/data/raw/ (requires ~/.kaggle/kaggle.json or ~/.kaggle/access_token or env vars)
python ml/ocr/scripts/download_datasets.py

# 3. Inspect datasets & build visual contact sheet
python ml/ocr/scripts/inspect_datasets.py

# 4. Normalize images & generate leakage-free grouped splits
python ml/ocr/scripts/prepare_dataset.py

# 5. Extract research-only Dataset 2 lexicon (excluded from production)
python ml/ocr/scripts/build_lexicon.py

# 6. Prepare v2.0.0 annotation studio + optional draft pseudo-labels
python ml/ocr/scripts/generate_annotations.py --pseudo-label-limit 6

# 7. Review Gemini Vision drafts manually in browser at http://127.0.0.1:8092/:
.\ml\ocr\.venv\Scripts\python.exe ml/ocr/scripts/annotate_server.py
#    Approve at least 30 train + 5 val + 10 test (target 121 clusters), then validate QC rules:
.\ml\ocr\.venv\Scripts\python.exe ml/ocr/scripts/validate_annotations.py --annotations ml/ocr/data/annotations/annotations_verified.json

# 8. Fine-tune locally in dedicated venv (CPU pilot example) & evaluate held-out test split:
.\ml\ocr\.venv\Scripts\python.exe ml/ocr/scripts/train.py --annotations ml/ocr/data/annotations/annotations_verified.json --freeze-encoder --batch-size 2 --gradient-accumulation-steps 2
.\ml\ocr\.venv\Scripts\python.exe ml/ocr/scripts/evaluate.py --annotations ml/ocr/data/annotations/annotations_verified.json --trained-model ml/ocr/checkpoints/trocr-prescription/best --training-history ml/ocr/checkpoints/trocr-prescription/training_history.json

# 9. Export & benchmark full encoder + decoder ONNX FP32 & Dynamic INT8 on fine-tuned weights:
.\ml\ocr\.venv\Scripts\python.exe ml/ocr/scripts/export_model.py

# 10. Run ML pipeline unit & safety tests
.\ml\ocr\.venv\Scripts\python.exe -m unittest discover -s ml/ocr/tests -v
```

## Storage & Privacy Safeguards

- `ml/ocr/data/raw/`, `ml/ocr/data/processed/`, `ml/ocr/checkpoints/`, `ml/ocr/models/`, `*.pt`, `*.safetensors`, and `*.onnx` are excluded in `.gitignore`.
- Never place datasets or CC BY-NC-SA derived lexicons into `public/`, `src/`, `dist/`, or production Supabase storage.
