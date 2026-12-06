# Model Card — LabReportHub Handwritten Prescription OCR

## Model Overview
- **Task:** Handwritten medical prescription text recognition (assistive extraction only, human verification mandatory)
- **Selected Base Architecture:** `microsoft/trocr-small-handwritten` (DeiT/ViT visual encoder + RoBERTa sequence decoder, `61,596,672` parameters)
- **Training Pipeline Script:** [`ml/ocr/scripts/train.py`](../scripts/train.py)
- **Supervised Fine-Tuning Status:** **PENDING HUMAN APPROVAL ON GEMINI DRAFTS (`1 / 30+` Verified)** — Gemini Multimodal Vision generated structured drafts for all **`121 / 121`** deduplicated clusters (`129 / 129` rows) with status **`gemini_draft_unverified`** (`annotations_verified.json` currently holds **`1`** human-verified row [`rx_010`], **`1`** rejected [`rx_001`], and **`127`** `gemini_draft_unverified` pending human review at `http://127.0.0.1:8092/`). No fine-tuned weights exist yet.
- **In-Browser Deployed Engine:** Local WebAssembly `tesseract.js` `7.0.0` (`eng`, `ben`, `eng+ben` assets in `public/ocr/`) with a specialized prescription preprocessing path (`preparePrescriptionCanvas`) and line-region crop verification (`prescriptionOcrService.js`). Zero Gemini API calls exist in production (`src/`, `api/`).

## Training Data & Licensing
1. **`mehaksingal/illegible-medical-prescription-images-dataset` (MIT License):**
   - `129` image files (`121` deduplicated image clusters after SHA-256 & dHash grouping).
   - Underlying formats observed via header inspection: `84` JPEG, `21` WEBP, `15` PNG, `7` GIF, `2` BMP.
   - **Content Audit via Gemini Vision (`121` clusters):** Dataset mixes clinical prescriptions (English, Bangla+English mixed such as `rx_072`/`rx_106`, Hindi+English, historical apothecary slips) with non-medication clinical forms (medical certificates, optometry Rx, radiology/ultrasound notes) and `7` out-of-domain images (`3` amateur radio QSL cards `rx_068`/`rx_071`/`rx_088`, `1` theater receipt `rx_035`, `1` joke slip `rx_032`, `1` personal letter on Pfizer stationery `rx_027`, `1` handwriting meme `rx_064`). Human rejection filtering during review prevents non-prescription contamination.
2. **`roamresearch/prescriptionbasedprediction` (CC BY-NC-SA 4.0):**
   - `239,930` US Medicare Part D JSONL provider records (`2,394` normalized unique medication strings, `282` specialties), `0` images.
   - Excluded from production deployment due to CC BY-NC-SA 4.0 license obligations and US Medicare vs Bangladesh clinical formulary mismatch.

## Intended Use & Safety Guardrails
- **Intended Use:** Assist patients and clinicians in reviewing digitized prescription line crops beside editable text drafts.
- **Prohibited Uses:** Autonomous prescribing, automated medication orders, drug substitution, sending live patient prescriptions to Gemini, or reading low-confidence OCR output without inspecting the original prescription image.
- **Low-Confidence Guardrail:** Whenever average confidence `< 65%`, any line falls below `65%`, or extracted text is empty, LabReportHub displays:
  `"Unable to confidently recognize this text. Please review the original prescription."`

## Known Empirical Limitations & Failure Modes
- Off-the-shelf `microsoft/trocr-small-handwritten` (`IAM Handwriting` prior) hallucinates English prose sentences on illegible cursive lines, ruling lines, and degraded phone photos (e.g., outputting Wikipedia/IAM fragments on `rx_120` and `rx_125` with confidence `0.14–0.34`).
- Multi-script prescriptions containing Devanagari/Bengali clinic headers require explicit multi-script labels or `eng+ben` Tesseract fallback.
- **ONNX FP32 vs INT8 Finding (`export_model.py`):** Complete ONNX FP32 (`trocr_encoder.onnx` `83.93 MB` + `trocr_decoder.onnx` `151.44 MB` = `235.37 MB` total) matches PyTorch FP32 bit-for-bit (`257.23 ms` single-line; `981.61 ms` 4-line document via `OnnxTrOCRRunner`). Quantizing the encoder (`onnx_hybrid_enc_int8_dec_fp32`, `173.5 MB`) — even with an FP32 decoder — shifts visual self-attention features and alters decoded tokens (`"I want to know they have been interested in the"`), matching both `onnx_selective_int8` (`107.26 MB`) and `onnx_full_int8` (`60.35 MB`, `161.53 ms`). INT8 artifacts are therefore withheld from deployment, and ONNX weights remain outside the client/Vercel bundle.
