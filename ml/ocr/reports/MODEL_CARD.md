# Model Card — LabReportHub Handwritten Prescription OCR

## Model Overview
- **Task:** Handwritten medical prescription text recognition (assistive extraction only, human verification mandatory)
- **Selected Base Architecture:** `microsoft/trocr-small-handwritten` (DeiT/ViT visual encoder + RoBERTa sequence decoder, `61,596,672` parameters)
- **Training Pipeline Script:** [`ml/ocr/scripts/train.py`](../scripts/train.py)
- **Supervised Fine-Tuning Status:** **NOT FINE-TUNED ON DATASET 1** (Blocked cleanly because Dataset 1 contains **0 verified ground-truth transcriptions**; fine-tuning requires clinical human verification via `ml/ocr/data/annotations/annotator.html` first).
- **In-Browser Deployed Engine:** Local WebAssembly `tesseract.js` `7.0.0` (`eng`, `ben`, `eng+ben` assets in `public/ocr/`) with a specialized prescription preprocessing path (`preparePrescriptionCanvas`) and line-region crop verification (`prescriptionOcrService.js`).

## Training Data & Licensing
1. **`mehaksingal/illegible-medical-prescription-images-dataset` (MIT License):**
   - `129` image files (`121` deduplicated image clusters after SHA-256 & dHash grouping), `0` text annotations, `0` bounding boxes.
   - Underlying formats observed via header inspection: `84` JPEG, `21` WEBP, `15` PNG, `7` GIF, `2` BMP.
2. **`roamresearch/prescriptionbasedprediction` (CC BY-NC-SA 4.0):**
   - `239,930` US Medicare Part D JSONL provider records (`2,394` normalized unique medication strings, `282` specialties), `0` images.
   - Excluded from production deployment due to CC BY-NC-SA 4.0 license obligations and US Medicare vs Bangladesh clinical formulary mismatch.

## Intended Use & Safety Guardrails
- **Intended Use:** Assist patients and clinicians in reviewing digitized prescription line crops beside editable text drafts.
- **Prohibited Uses:** Autonomous prescribing, automated medication orders, drug substitution, or reading low-confidence OCR output without inspecting the original prescription image.
- **Low-Confidence Guardrail:** Whenever average confidence `< 65%`, any line falls below `65%`, or extracted text is empty, LabReportHub displays:
  `"Unable to confidently recognize this text. Please review the original prescription."`

## Known Empirical Limitations & Failure Modes
- Off-the-shelf `microsoft/trocr-small-handwritten` (`IAM Handwriting` prior) hallucinates English prose sentences on illegible cursive lines, ruling lines, and degraded phone photos (e.g., outputting Wikipedia/IAM fragments on `rx_120` and `rx_125` with confidence `0.14–0.34`).
- Multi-script prescriptions containing Devanagari/Bengali clinic headers require explicit multi-script labels or `eng+ben` Tesseract fallback.
- Full FP32/INT8 TrOCR footprint (`234.97 MB` FP32; `83.87 MB` encoder-only ONNX export) is too large for zero-latency mobile browser bundles; production TrOCR inference should run on an authenticated GPU/CPU service once supervised fine-tuning is completed on verified data.
