# Comprehensive Multi-Task Evaluation Results

**Evaluated Suite:** [`evaluate_all_tasks.py`](file:///f:/Code/LabReportHub/ml/ocr/scripts/evaluate_all_tasks.py) (`ml/ocr/reports/evaluation_metrics.json`)  
**ONNX Export & Equivalence Suite:** [`export_and_verify_onnx.py`](file:///f:/Code/LabReportHub/ml/ocr/scripts/export_and_verify_onnx.py) (`ml/ocr/models/onnx/onnx_verification.json`)

---

## 1. Task A — Handwritten Medication / Word OCR (`RxHandBD` Untouched `Test_Set`, `n = 1,115`)

Note: `49.7%` of `Test_Set` rows (`554 / 1,115`) represent **exact unseen medication strings** absent from `Train_Set`, providing a rigorous test of true handwritten reading vs memorization.

| Model Variant | Overall CER ↓ | Overall WER ↓ | Exact Word Acc ↑ | Case-Insensitive Acc ↑ | Seen Words Exact (`n=561`) | Unseen Words Exact / CER (`n=554`) | Near-Dup Filtered Acc (`n=1,101`) | Mean Latency (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Baseline `microsoft/trocr-small-handwritten` (Zero-Shot) | 0.6773 | 1.5174 | 8.61% | 10.22% | 9.09% | 8.12% / 0.6668 | 8.54% | 132.12 |
| `RxHandCRNN` (3.44M CNN+BiLSTM+CTC, from scratch) | 0.5162 | 0.9289 | 9.87% | 11.66% | 18.54% | 1.08% / 0.5974 | 9.63% | **8.78** |
| **Fine-Tuned `TrOCR-Small` (Phase A+B Supervised)** | **0.3290** | **0.7138** | **32.11%** | **46.10%** | **47.06%** | **16.97% / 0.3877** | **31.88%** | 117.36 |
| Fine-Tuned `TrOCR-Small` + Train-Only Lexicon (`ratio >= 86`) | **0.3282** | **0.7090** | **32.65%** | **46.91%** | **49.02%** | 16.06% / 0.3898 | **32.43%** | 117.36 |
| Fine-Tuned `TrOCR-Small` + 223 Consensus Crops (Ablation) | 0.3300 | 0.7114 | 31.48% | 46.28% | 45.63% | **17.15% / 0.3854** | 31.24% | 117.05 |

### Key Analytical Findings
1. **Substantial Real Generalization:** Supervised fine-tuning slashed overall `Test_Set` CER by **`51.4%` relative** (`0.6773 -> 0.3290`), boosted exact accuracy **`3.7x`** (`8.61% -> 32.11%`), and cut **unseen-word CER from `0.6668 -> 0.3877`** (`41.9%` relative error drop).
2. **Negligible Near-Duplicate Inflation:** Filtering out the `14` test images with `dHash <= 6` to `Train_Set` (`n=1,101`) moved CER by only `0.0005` (`0.3290 -> 0.3285`).
3. **Lexicon Safety Tradeoff:** Lexicon post-correction raised `seen` exact accuracy (`47.06% -> 49.02%`) while slightly reducing `unseen` exact accuracy (`16.97% -> 16.06%`). Therefore, production inference displays lexicon matches strictly as **non-destructive suggestions** rather than silently overwriting raw predictions.
4. **Consensus Ablation Outcome:** Adding unverified Kaggle+Gemini consensus lines marginally reduced unseen-word CER (`0.3854`) while slightly lowering overall exact accuracy (`31.48%` vs `32.11%`); supervised-only `trocr/best` remains the primary model.
5. **Representative Failure Modes Observed in Worst Errors:** Ambiguous ground-truth labels (`P0045.jpg: ref="???"`), baseline repetitive punctuation collapse (`"' ' ' ' '..."` completely eliminated by fine-tuning), and visual confusion on overlapping cursives (`Napa -> Kalboral Dx`, `Atoz -> Ato2 preminy`).

---

## 2. Task B — Held-Out Page-Level Evaluation (`Dataset A` `test` Split, `50` Prescriptions, `155` Med Mentions)

Because `Dataset A` (`10.17632/tg2hm7n2bs.2`) provides paraphrased Bangla+English comprehension summaries rather than verbatim line transcripts (`DATASET_AUDIT.md`), end-to-end page evaluation measures **documented medication recovery** using the same adaptive OpenCV word-region detector:

| Full-Page Pipeline Variant | Documented Med Recall ↑ | Mean Page Latency (ms) |
| :--- | :---: | :---: |
| Baseline `TrOCR-Small` (Zero-Shot) + Adaptive Word Boxes | 10.32% | — |
| **Fine-Tuned `TrOCR-Small` + Adaptive Word Boxes** | **21.94%** | **5,829.44** |
| **Fine-Tuned `TrOCR-Small` + Adaptive Boxes + Train Lexicon** | **22.58%** | **5,829.44** |

- **Bangla Script Finding:** Verified empirically that `RxHandBD` contains `0` Bangla characters (`69` ASCII chars only) and `microsoft/trocr-small-handwritten` emits `<unk>` tokens on Bangla UTF-8 script. Consequently, Bangla handwriting OCR is not falsely claimed as trained here; Bangla `description_bangla` support is limited to safe UTF-8 preservation and document metadata display while English drug/dosage tokens benefit `2.19x` in page recall.

---

## 3. Task C — Kaggle Unlabeled Qualitative Review (`121` Clusters)

Tested across sample unlabeled prescriptions alongside non-ground-truth Gemini Vision drafts (`gemini_drafts_checkpoint.json`):
- Zero-shot `TrOCR-Small` frequently hallucinated numeric repetition loops (`rx_002: "100 000 000 000..."`) or prose fragments (`rx_005: "to hang ?"`, `"justice ."`).
- Fine-tuned `TrOCR-Small` eliminated those collapse loops and produced plausible clinical tokens (`rx_001: "Zixoxin"`, `"0.25"`, `rx_002: "Tab.A"`, `"Neuro-B"`, `"Omeprazole"`, `rx_003: "Tabemolin"`, `"Tab. Azo"`).

---

## 4. ONNX Export & Numerical Equivalence Verification

| Artifact | Size (MB) | PyTorch vs ONNX FP32 String Parity | PyTorch vs INT8 String Parity | Mean Latency PyTorch (ms) | Mean Latency ONNX FP32 (ms) | Quantization Status |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `crnn_ctc/crnn_ctc.onnx` (FP32) | 13.13 | **100.0%** (`1.3e-5` max abs logit diff) | 98.33% (`14.76 ms`) | 38.67 | **9.84** | FP32 Selected (faster than INT8 on CPU) |
| `trocr/encoder_model.onnx` + `decoder_model.onnx` (FP32) | 83.39 + 151.44 | **100.0%** | **86.67%** (`decoder.int8` only) | 164.29 | 169.95 | **FP32 Selected; INT8 Decoder Rejected** (`< 96%` threshold) |
