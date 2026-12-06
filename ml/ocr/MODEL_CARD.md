# Model Card — LabReportHub Specialized Prescription OCR (`TrOCR-Small-RxHandBD` & `RxHandCRNN`)

## Model Summary
- **Primary Model:** `TrOCR-Small` (`microsoft/trocr-small-handwritten` fine-tuned via 2-phase decoder + top-2 ViT block adaptation)
- **Secondary Baseline Model:** `RxHandCRNN` (`3,442,454` parameters: 7-layer CNN + 2-layer BiLSTM + CTC, closed 70-class ASCII clinical vocabulary)
- **Exported Production Artifacts (Git-ignored):**
  - `ml/ocr/models/onnx/trocr/encoder_model.onnx` (`83.39 MB`) + `decoder_model.onnx` (`151.44 MB`, `100%` FP32 PyTorch parity)
  - `ml/ocr/models/onnx/crnn_ctc/crnn_ctc.onnx` (`13.13 MB`, `9.84 ms`/word, `100%` FP32 PyTorch parity)
- **Full-Page Calibration Artifacts:** `ml/ocr/checkpoints/full_page/full_page_config.json`, `medication_lexicon_train.json` (`2,486` CC BY 4.0 train-only terms)

## Approved Provenance & Licensing
Trained and evaluated strictly on commercially permissive **CC BY 4.0** corpora:
- **RxHandBD** (`10.17632/dsb5r6vskg.3`, Md Masudul Islam) — `3,963` train / `500` val / `1,115` untouched test word crops
- **Bilingual Medical Prescriptions** (`10.17632/tg2hm7n2bs.2`, Diya Roy Badhon et al.) — `994` verified aligned pages (`696` train / `149` val / `149` test)

The research-only `CC BY-NC-SA 4.0` US CMS dataset (`roamresearch/prescriptionbasedprediction`) and external LLM APIs remain excluded from model weights, inference endpoints, and client builds.

## Intended Use & Scope
- **Intended Use:** Assistive transcription of handwritten English/Latin medication names, strengths, and dosage tokens from cropped or adaptively segmented prescription regions inside LabReportHub's optional local/authenticated inference backend (`ml/ocr/inference/server.py`), alongside default privacy-first browser Tesseract.js OCR.
- **Out-of-Scope / Known Limitations:**
  - **Bangla Handwritten Script:** `RxHandBD` contains zero Bangla glyphs and `TrOCR-Small`'s RoBERTa tokenizer maps Bangla codepoints to `<unk>`. Do not rely on this checkpoint to transcribe handwritten Bangla prose (`১+০+১`, `দিন`).
  - **Unseen Physician Handwriting & Small-Crop Hallucinations:** On completely unseen medication strings (`n=554`), exact word accuracy is `16.97%` (`0.3877` CER), vs `47.06%` (`0.2645` CER) on seen brands. Narrow dashes or faint strokes may trigger trained word priors (e.g., `Napa`, `Injection`).
  - **No Autonomous Clinical Decision-Making:** Output requires mandatory human confirmation (`review_required: true`), emits `LOW_CONFIDENCE_BANNER` below `0.65`, surfaces lexicon hints as non-destructive suggestions only, and preserves LabReportHub's existing general lab-report OCR unchanged.
