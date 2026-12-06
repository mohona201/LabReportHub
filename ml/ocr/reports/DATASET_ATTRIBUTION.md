# Medical Prescription Dataset Attribution & Compliance Record

**Project:** LabReportHub — Specialized Handwritten Medical Prescription OCR  
**Generated:** 2026-12-06  
**Compliance Rule:** Commercial-safe open training/evaluation provenance only; excluded non-commercial datasets remain quarantined from model weights, production code, and Vercel bundles.

---

## 1. Approved Training & Evaluation External Datasets (CC BY 4.0)

### Dataset A — *Image-to-Text Bilingual Dataset from Medical Prescriptions*
- **Official Mendeley Data URL:** https://data.mendeley.com/datasets/tg2hm7n2bs/2
- **DOI:** `10.17632/tg2hm7n2bs.2`
- **Version / Publish Date:** Version 2 (`2026-01-19T19:31:30.443Z`)
- **License:** Creative Commons Attribution 4.0 International (**CC BY 4.0** — https://creativecommons.org/licenses/by/4.0)
- **Authors / Contributors:**
  - Diya Roy Badhon
  - Md. Arafat Islam
  - Umme Aiman Zim
  - Yamin Hossain
  - Md. Milon-Ibna-Shoyab Rangon
  - Saiful Islam
  - Tanjim Taharat Aurpa
- **Verified Archive:**
  - `Prescription_Dataset(1000).zip` (`57,488,881` bytes, SHA-256: `d862f6f0af1948a442c12a789f46258f2367348f593afccd49de24e304f211df`)
- **Geographic & Clinical Origin:** Gazipur, Bangladesh hospitals, clinics, and pharmacies; patient-identifying headers redacted/blacked out.
- **Usage Scope in LabReportHub:** Page-level clinical comprehension / medication-mention extraction evaluation (`994` verified aligned records grouped into cluster-disjoint train/val/test splits). Explicitly documented as non-verbatim comprehension summaries rather than line-by-line literal OCR transcripts.
- **Suggested Citation:**
  > Badhon, Diya Roy; Islam, Md. Arafat; Zim, Umme Aiman; Hossain, Yamin; Rangon, Md. Milon-Ibna-Shoyab; Islam, Saiful; Aurpa, Tanjim Taharat (2026), *"Image-to-Text Bilingual Dataset from Medical Prescriptions"*, Mendeley Data, V2, doi: `10.17632/tg2hm7n2bs.2`.

---

### Dataset B — *RxHandBD: A Handwritten Prescription Word Image Dataset*
- **Official Mendeley Data URL:** https://data.mendeley.com/datasets/dsb5r6vskg/3
- **DOI:** `10.17632/dsb5r6vskg.3`
- **Version / Publish Date:** Version 3 (`2026-03-20T05:30:26.277Z`)
- **License:** Creative Commons Attribution 4.0 International (**CC BY 4.0** — https://creativecommons.org/licenses/by/4.0)
- **Contributor / Author:**
  - Md Masudul Islam
- **Verified Archives:**
  - `RxHandBD-ML.zip` (`128,067,769` bytes, SHA-256: `c6371c0a3a89301c0b6b2eac1d2d49f6f3d8e559a7a71b338655dde0a6a63b51`)
  - `RxHandBD-Raw.zip` (`128,150,558` bytes, SHA-256: `7bf9fc741112a32e29968758374ee40a806ac08fd3b8b7c575fff1c694e996e2`)
- **Usage Scope in LabReportHub:** Primary supervised training (`train`/`val` carved strictly inside official `Train_Set`, zero `dHash <= 6` cluster leakage) and untouched held-out benchmark evaluation (official `Test_Set`, `1,115` handwritten medication/clinical words).
- **Suggested Citation:**
  > Islam, Md Masudul (2026), *"RxHandBD: A Handwritten Prescription Word Image Dataset"*, Mendeley Data, V3, doi: `10.17632/dsb5r6vskg.3`.

---

## 2. Internal & Unlabeled Workspace Assets

- **Kaggle Dataset 1 (`129` raw images -> `121` deduplicated visual clusters):** Used strictly as an **unlabeled qualitative evaluation cohort** (Task C) and conservative consensus pseudo-label ablation experiment separated cleanly from the held-out `RxHandBD` `Test_Set`. Existing Gemini Vision drafts (`ml/ocr/data/annotations/gemini_drafts_checkpoint.json`) are treated explicitly as *non-ground-truth LLM drafts* rather than benchmark ground truth.
- **Excluded Dataset (`roamresearch/prescriptionbasedprediction`, `CC BY-NC-SA 4.0`):** Strictly excluded from all model training, weight exports, and production workflows due to its non-commercial share-alike license.

---

## 3. Repository & Production Hygiene Guarantees

- Raw images, extracted archives (`ml/ocr/data/external/`), checkpoints (`ml/ocr/checkpoints/`), and ONNX weights (`ml/ocr/models/`) are excluded via `.gitignore` from Git tracking and never bundled into `src/`, `public/`, or `dist/`.
- No Gemini API keys, calls, or SDK dependencies exist inside production frontend (`src/`) or backend (`api/`) modules.
