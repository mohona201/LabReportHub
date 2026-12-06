# Dataset Audit Report — Mendeley Bangladesh Prescription Corpora & TrOCR Suitability

**Generated:** 2026-12-06  
**Workspace Pipeline:** [`prepare_external_datasets.py`](file:///f:/Code/LabReportHub/ml/ocr/scripts/prepare_external_datasets.py)  
**Output Manifests (Git-ignored):**
- `ml/ocr/data/external/manifests/rxhandbd_manifest.json`
- `ml/ocr/data/external/manifests/bilingual_prescriptions_manifest.json`
- `ml/ocr/data/external/manifests/quarantined_records.json`

---

## 1. Dataset A — *Image-to-Text Bilingual Dataset from Medical Prescriptions* (`10.17632/tg2hm7n2bs.2`)

### 1.1 Archive & Disk Integrity
- **Archive:** `Prescription_Dataset(1000).zip` (`57,488,881` bytes, SHA-256 verified)
- **On-disk Images:** `1,000` images in `images/Prescription_ images.jpg/` (`0` unreadable/corrupted images)
  - Files `0001`–`0352` use `.jpg`; files `0353`–`1000` use `.jpeg`.
  - Resolution range: `[276, 235]` up to `[1600, 1600]`.
  - Exact byte duplicates: `998` unique SHA-256 hashes across `1,000` files (`2` exact duplicate image pairs).

### 1.2 CSV Schema & Filename Alignment Anomalies Found
- **CSV Row Structure:** `Prescriptions_Dataset.csv` contains `2,141` rows, of which `1,140` are completely blank rows and `1,001` contain data across `997` unique image stems.
- **Extension / Comma Normalization (`641` clean records affected):** Every CSV filename ends with `.jpg` (`0353.jpg`–`1000.jpg` while disk files are `.jpeg`), and one entry (`0174,jpg`) contains a comma typo in place of a dot. Normalizing by filename stem resolves **`997 / 997`** CSV stems against disk files.
- **Duplicates & Conflicting Mappings Quarantined (`6` records excluded cleanly):**
  - `0856` appeared twice with identical Bangla + English text (`collapsed` cleanly to 1 record).
  - `0063`, `0185`, and `0676` appeared twice in `Prescriptions_Dataset.csv` with non-identical descriptions (visual inspection of `0185.jpg` vs `0186.jpg` proved line `188` actually describes unmapped `0186.jpg`).
  - `0186`, `0674`, and `0747` exist on disk without corresponding clean CSV rows.
  - Rather than guessing silent row repairs, all `6` ambiguous/missing stems (`0063`, `0185`, `0186`, `0674`, `0676`, `0747`) are logged and quarantined in `quarantined_records.json`, leaving **`994` cleanly aligned image-record pairs**.

### 1.3 Label Schema & Architectural Findings (Critical)
- **Visual Inspection Proof (`0001.jpg`, `0002.jpg`, `0003.jpg`, `0185.jpg`, `0186.jpg`, `0500.jpeg`, `0750.jpeg`, `0999.jpeg`):**
  - Both `description_bangla` (`152` unique Bangla/mixed characters) and `description_english` (`92` characters including occasional leaked Bangla codepoints `'১'`, `'২'`, `'দ'`, `'ন'`, `'ি'`) are **patient-facing clinical comprehension summaries** (e.g., *"Anuva 50 tablet should be taken once in the morning and once at night..."* or diagnostic prose), **not literal verbatim OCR transcripts** of every printed/handwritten header, numeral (`১+০+১`), or diagnostic line on the page.
  - Mixed clinical provenance also includes handwritten lab slips (e.g., `0750.jpeg`: Blood Smear for Malaria Parasite).
- **TrOCR Tokenizer Bangla Coverage Audit (`microsoft/trocr-small-handwritten`):**
  - Tested directly against Dataset A `description_bangla` UTF-8 strings: `microsoft/trocr-small-handwritten`'s RoBERTa tokenizer emits **`<unk>` tokens** on Bangla script characters (e.g., `2` `<unk>` tokens including `'এ'` and `'৬'` in `"পি+এইচ ট্যাবলেট দিনে মোট ৬টি খেতে হবে।"`, and `3` `<unk>` tokens in `"১+০+১ আহারের পর"`).
  - Conversely, on Latin/English medication strings (`"Nexcital 10mg"`, `"Clavusef sw"`), TrOCR produces **`0` `<unk>` tokens** and **100% lossless round-trip tokenization**.
- **Cluster-Disjoint Splitting (`994` clean records -> `913` `dHash <= 6` visual clusters):**
  - `138` near-duplicate visual image pairs (`dHash <= 6`) were grouped via Union-Find clustering.
  - Cluster-grouped splits: **`696` Train / `149` Val / `149` Test** (`0` SHA-256 overlap, `0` cluster overlap across splits).
  - Extracted documented medication mentions (via regex/filter from `description_english`): **`940 / 994` records** (`3,973` medication mentions total), used strictly for **Task B End-to-End Page Medication Recovery Benchmarking** rather than fabricating fake verbatim page OCR prose.

---

## 2. Dataset B — *RxHandBD: A Handwritten Prescription Word Image Dataset* (`10.17632/dsb5r6vskg.3`)

### 2.1 Archive & Split Integrity
- **Archives:** Both `RxHandBD-ML.zip` (`128,067,769` bytes) and `RxHandBD-Raw.zip` (`128,150,558` bytes) SHA-256 verified (`5,578` `512x512` RGB `.jpg` images each; `0` missing/corrupted files).
- **Official Published Split:**
  - `Train_Set`: `4,463` images (`Train_Label.csv` / `Prescription_Labels.xlsx`)
  - `Test_Set`: `1,115` images (`Test_Label.csv` / `Prescription_Labels.xlsx`)
- **Cross-Split Leakage & Unseen Word Audit:**
  - Exact `SHA-256` overlap between `Train_Set` and `Test_Set`: **`0`** (`0` `dHash == 0` duplicates).
  - Visual near-duplicates (`dHash <= 6`) across `Train_Set` vs `Test_Set`: **`14` test rows** flagged (`near_dup_to_train_dhash6=True`) inside `rxhandbd_manifest.json` so evaluation reports both the complete official `1,115` `Test_Set` AND a near-duplicate-filtered slice without mutating the benchmark.
  - **Generalization Challenge:** Out of `1,115` `Test_Set` images (`496` unique labels), **`554` test rows (`49.7%`)** are exact unseen word strings not present anywhere in `Train_Set`, and **`431` test rows (`38.7%`)** are unseen even case-insensitively!

### 2.2 Text Normalization, Character Set & Leakage-Free Internal Val Split
- **Whitespace Hygiene:** `31` CSV entries across `RxHandBD` contained trailing/leading whitespace (`label.strip()` normalized while preserving `raw_text` for audit).
- **Character Set:** **`69` strictly printable ASCII characters** (`min len = 2`, `max len = 18`, mean `= 6.87` chars):
  ```text
   %()-./012345678?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz
  ```
- **Cluster-Grouped Internal `Train` / `Val` Split (inside `Train_Set` only):**
  - `61` internal near-duplicate pairs (`dHash <= 6`) exist inside `Train_Set`.
  - Using Union-Find connected components (`dHash <= 6`, `seed=42`), the `4,463` training samples (`4,403` visual clusters) were partitioned cleanly into:
    - **`train`**: `3,963` images (`3,906` clusters, `1,328` unique strings)
    - **`val`**: `500` images (`497` clusters, `307` unique strings)
    - **`test`**: `1,115` images (**official `Test_Set`, 100% untouched**)
  - Verified **`0` SHA-256 overlap** and **`0` `dHash <= 6` cluster overlap** between `train` and `val`.

---

## 3. Kaggle Unlabeled Cohort (Task C Qualitative Review)

- **`121` deduplicated visual clusters (`129` raw images):** Maintained strictly as an unlabeled qualitative evaluation set alongside the non-ground-truth Gemini Vision drafts in `ml/ocr/data/annotations/gemini_drafts_checkpoint.json` (zero contamination of `RxHandBD` `Test_Set` or Dataset A splits).
