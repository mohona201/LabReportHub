# Dataset Licensing, Provenance & Compliance Report

## 1. Visual Prescription Dataset (`mehaksingal/illegible-medical-prescription-images-dataset`)
- **Source:** Kaggle (`mehaksingal/illegible-medical-prescription-images-dataset`, version `1`)
- **Reported Kaggle License:** **MIT License** (per public Kaggle dataset metadata listing)
- **Observed Contents:** 129 image files under `data/` (`126` distinct SHA-256 byte digests; true underlying formats: 84 JPEG, 21 WEBP, 15 PNG, 7 GIF, 2 BMP). Zero ground-truth transcriptions or bounding boxes included.
- **Permitted Use in LabReportHub:**
  - Safe for research inspection, preprocessing experiments, visual annotation preparation, and downstream model training/evaluation **once human-verified ground-truth transcriptions exist**.
  - Raw dataset files must remain strictly outside `public/`, `src/assets/`, `dist/`, Supabase production storage, and Git commits (`ml/ocr/data/raw/` is gitignored).

## 2. Prescribing Prediction Dataset (`roamresearch/prescriptionbasedprediction`)
- **Source:** Kaggle (`roamresearch/prescriptionbasedprediction`, version `1`)
- **Reported License:** **CC BY-NC-SA 4.0** (Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International)
- **Observed Contents:** `roam_prescription_based_prediction.jsonl` (`163,988,932` bytes, `239,930` US Medicare Part D provider JSONL records, `282` specialties, `2,397` unique medication strings under `cms_prescription_counts`, zero images).
- **Critical Compliance & Clinical Suitability Restrictions:**
  1. **ShareAlike & NonCommercial Restriction (`CC BY-NC-SA 4.0`):** Any model weights, derived lexicons, or software artifacts incorporating this dataset are subject to NonCommercial and ShareAlike obligations. Therefore, **no derived lexicon, statistics, or weights from this dataset are included in LabReportHub's deployed production application (`public/`, `src/`, `api/`, or Vercel bundle)**.
  2. **US vs Bangladesh Vocabulary Mismatch:** `cms_prescription_counts` reflects US Medicare Part D prescriber drugs (e.g., `ATORVASTATIN CALCIUM`, `NOVOLOG`, US Medicare formulary names) and omits Bangladeshi local brand names (*Napa*, *Sergel*, *Seclo*, *Maxpro*, *Fexo*, etc.) and South Asian prescription conventions.
  3. **Non-Visual & Non-Diagnostic Role:** Stored exclusively inside gitignored research path `ml/ocr/data/processed/us_cms_medication_lexicon_research_only.json` (`allow_in_production: false`). Never used for auto-replacing OCR outputs or inferring prescriptions from specialty/popularity.
