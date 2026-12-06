# LabReportHub — Specialized Prescription OCR ML Pipeline

Modular, reproducible Python & ONNX pipeline for handwritten medical prescription OCR (`ml/ocr/`), isolated from LabReportHub's Vite/Vercel frontend bundle and Supabase production storage.

## Directory Layout

- `config/pipeline.yaml` — Reproducible pipeline configuration (datasets, splits, model candidates, safety thresholds)
- `scripts/download_datasets.py` — Authenticated KaggleHub downloader staging datasets under `ml/ocr/data/raw/` (gitignored)
- `scripts/inspect_datasets.py` — Structural, image-header, EXIF, SHA-256/dHash duplicate, and JSONL schema inspection + contact sheet generator
- `scripts/prepare_dataset.py` — Container normalization (JPEG/WEBP/PNG/GIF/BMP -> RGB PNG), quality metrics, duplicate clustering, and leakage-free grouped train/val/test splitting
- `scripts/build_lexicon.py` — Optional CC BY-NC-SA 4.0 US Medicare medication extractor (`allow_in_production: false`)
- `scripts/generate_annotations.py` — Generates `v2.0.0` `annotation_schema.json`, CSV/JSON templates, optional unverified TrOCR draft pseudo-labels, and offline zoom/pan/rotate Bangla+English `annotator.html`
- `scripts/annotate_server.py` — Strict loopback (`127.0.0.1:8092`) local server persisting verified human annotations to `annotations_verified.json` & `.csv`
- `scripts/validate_annotations.py` — Annotation QC validator enforcing ID uniqueness, image integrity, enum validity, empty-verified blocking, split leakage detection, and verified training manifest generation
- `scripts/train.py` — Verified-only TrOCR fine-tuning with hardware logging, Epoch 0 validation CER/WER baseline, early stopping (`patience=3`), overfitting diagnostics, and on-the-fly augmentation
- `scripts/evaluate.py` — Computes CER, WER, Exact Match, Medication Recognition P/R/F1, breakdowns, small-sample statistical warnings, hardware telemetry, and operational Tesseract vs TrOCR benchmarks
- `scripts/export_model.py` — Exports complete encoder + decoder ONNX FP32 and Dynamic INT8 models and benchmarks latency/footprint/exact decode fidelity vs PyTorch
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

# 7. Annotate prescriptions manually offline (run local server or open annotator.html directly):
python ml/ocr/scripts/annotate_server.py
#    Then validate QC rules before training:
python ml/ocr/scripts/validate_annotations.py --annotations ml/ocr/data/annotations/annotations_verified.json

# 8. Fine-tune (requires >= 30 human-verified records) & evaluate held-out test split:
python ml/ocr/scripts/train.py --annotations ml/ocr/data/annotations/annotations_verified.json
python ml/ocr/scripts/evaluate.py --annotations ml/ocr/data/annotations/annotations_verified.json --trained-model ml/ocr/checkpoints/trocr-prescription/best

# 9. Export & benchmark full encoder + decoder ONNX FP32 & Dynamic INT8:
python ml/ocr/scripts/export_model.py

# 10. Run ML pipeline unit & safety tests
python -m unittest discover -s ml/ocr/tests -v
```

## Storage & Privacy Safeguards

- `ml/ocr/data/raw/`, `ml/ocr/data/processed/`, `ml/ocr/checkpoints/`, `ml/ocr/models/`, `*.pt`, `*.safetensors`, and `*.onnx` are excluded in `.gitignore`.
- Never place datasets or CC BY-NC-SA derived lexicons into `public/`, `src/`, `dist/`, or production Supabase storage.
