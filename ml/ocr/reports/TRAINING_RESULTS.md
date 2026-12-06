# Handwritten Prescription OCR Training Results

**Hardware & Runtime Profile:**
- **OS / Compute:** Windows 11, CPU (`16` logical cores, PyTorch `12` intra-op threads, `24.0 GB` RAM, `CUDA: False`)
- **Framework:** Python `3.14.7`, PyTorch `2.13.0+cpu`, Transformers `5.26.0`
- **Training Cohort (`rxhandbd_manifest.json`):** `3,963` train / `500` cluster-disjoint validation handwritten prescription word crops (`Train_Set` carved cleanly by `dHash <= 6` Connected Components, `0` cross-split overlap). Official `Test_Set` (`1,115` words) stayed untouched throughout.
- **Deterministic Preprocessing:** Tight foreground ink cropping (`crop_foreground_ink`) + aspect-preserving centered normalization (`normalize_word_for_trocr` / `normalize_word_for_crnn`).

---

## 1. Primary Model — Fine-Tuned `microsoft/trocr-small-handwritten`

Script: [`train_rxhandbd_trocr.py`](file:///f:/Code/LabReportHub/ml/ocr/scripts/train_rxhandbd_trocr.py)  
Checkpoints: `ml/ocr/checkpoints/word_recognition/trocr/best` (`best_epoch = 10`)

Two-phase CPU adaptation was executed:
1. **Phase A (Epochs `1–8`, Cached Encoder Decoder Adaptation):** ViT visual backbone frozen; RoBERTa cross-attention & decoder fine-tuned (`batch_size=16`, `lr=6e-5` cosine schedule).
2. **Phase B (Epochs `9–10`, End-to-End Top-2 ViT Encoder Blocks + Decoder):** Resumed from Phase A `best`; unfroze `layer.10`, `layer.11`, `layernorm`, and `pooler` jointly with decoder under handwriting augmentation (`±4°` rotation, contrast, brightness, Gaussian blur, `lr=2.5e-5`).

| Phase | Epoch | Train Loss | Val Loss | Val CER | Val WER | Val Exact Acc | Val Case-Insensitive Acc | Time (s) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Baseline (Zero-Shot) | 0 | — | 12.35652 | 0.6735 | 1.5775 | 3.4% | 8.0% | — |
| Phase A (Decoder) | 1 | 3.66233 | 1.10177 | — | — | — | — | 157.71 |
| Phase A (Decoder) | 2 | 0.96052 | 0.88271 | 0.2522 | 0.6232 | 35.4% | 51.2% | 166.48 |
| Phase A (Decoder) | 3 | 0.68802 | 0.78552 | — | — | — | — | 155.76 |
| Phase A (Decoder) | 4 | 0.52105 | 0.75869 | 0.2007 | 0.5282 | 46.2% | 60.2% | 174.59 |
| Phase A (Decoder) | 5 | 0.41572 | 0.73796 | — | — | — | — | 156.65 |
| Phase A (Decoder) | 6 | 0.33527 | 0.73077 | 0.1797 | 0.4947 | 49.4% | 65.4% | 174.56 |
| Phase A (Decoder) | 7 | 0.29102 | 0.72819 | — | — | — | — | 152.57 |
| Phase A (Decoder) | 8 | 0.27246 | 0.72714 | 0.1786 | 0.4877 | 49.6% | 64.4% | 166.84 |
| Phase B (Joint Top-2) | 9 | 0.32938 | 0.73170 | 0.1669 | 0.4683 | 51.4% | 65.8% | 1092.96 |
| **Phase B (Best)** | **10** | **0.28277** | **0.72650** | **0.1621** | **0.4613** | **52.4%** | **67.4%** | **1101.00** |

**Key Observation:** Unfreezing the top-2 ViT blocks + augmentations in Phase B pushed validation CER down another `1.65` points (`0.1786 -> 0.1621`, `75.9%` relative error reduction from pretrained `0.6735`), raising exact validation accuracy by **`+49.0` percentage points**.

---

## 2. Secondary Architecture Comparison — Custom `RxHandCRNN` CTC (`3,442,454` Params)

Script: [`train_rxhandbd_crnn.py`](file:///f:/Code/LabReportHub/ml/ocr/scripts/train_rxhandbd_crnn.py)  
Checkpoints: `ml/ocr/checkpoints/word_recognition/crnn_ctc/best.pt` (`best_epoch = 15`)

- Closed `70`-class CTC vocabulary (`69` RxHandBD printable ASCII chars + `<blank>`), trained from scratch for `16` epochs (`43m 46s` total, `batch_size=32`, `OneCycleLR max_lr=1.8e-3`).
- Validation progress: Epoch `0` (`val_loss=40.66508`, `val_cer=0.9952`) -> Epoch `5` (`2.81067`, `0.8793`) -> Epoch `10` (`1.69632`, `0.4799`) -> Best Epoch `15` (`val_loss=1.31781`, `val_cer=0.3706`, `val_exact_acc=18.8%`) -> Epoch `16` (`train_loss=1.08625`, `val_loss=1.31130`, `val_cer=0.3709`, `val_exact_acc=19.0%`).
- While fast (`8.78 ms` inference), training from scratch on `3,963` images trails pretrained+adapted TrOCR (`0.1621` val CER vs `0.3706`).

---

## 3. Controlled Gemini Consensus Pseudo-Label Ablation

- Extracted `223` high-consensus unlabeled word crops (`>= 75%` string agreement out of `3,041` candidates across the `121` Kaggle clusters via [`prepare_consensus_lines.py`](file:///f:/Code/LabReportHub/ml/ocr/scripts/prepare_consensus_lines.py)).
- Fine-tuned `2` incremental epochs (`4,186` samples = `3,963` RxHandBD + `223` consensus, `lr=1.5e-5`, `ml/ocr/checkpoints/word_recognition/trocr_consensus/`) from `trocr/best`.
- Validation result: `val_loss=0.73407` (+0.0076), `val_cer=0.1690` (+0.0069 vs `0.1621`), `val_wer=0.4577`, `val_exact_acc=53.4%`. Because `val_cer` and `val_loss` slightly regressed, the strict validation gate retained **Supervised-Only `trocr/best`** as the primary checkpoint.

---

## 4. Full-Page Pipeline Calibration (`ml/ocr/checkpoints/full_page/`)

- Constructed a **train-only clinical medication lexicon (`2,486` terms)** exclusively from `RxHandBD` `train` and `Dataset A` `train` via [`calibrate_full_page_pipeline.py`](file:///f:/Code/LabReportHub/ml/ocr/scripts/calibrate_full_page_pipeline.py).
- Replacing global row-projection segmentation (`4.39%` `Dataset A val` medication recall) with adaptive OpenCV word-region detection (`detect_prescription_word_boxes`) quadrupled `Dataset A val` (`40` pages, `205` documented meds) recall to **`17.56%` (`mean_page_latency_ms = 5,254.44 ms`)**.
