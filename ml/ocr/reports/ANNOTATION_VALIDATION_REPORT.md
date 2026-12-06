# Annotation Quality Control & Verified Training Manifest Report

- **Annotations inspected:** `ml/ocr/data/annotations/annotations_verified.json`
- **Total rows:** `129`
- **Status breakdown:** `{"rejected": 1, "verified": 1, "gemini_draft_unverified": 127}`
- **Review breakdown:** `{"rejected": 1, "approved": 1, "pending": 127}`
- **Verified prescriptions:** **`1`** (`train: 1`, `val: 0`, `test: 0`)
- **Minimum required to fine-tune:** `30` (Pilot targets: `30 train / 5 val / 10 test`; full deduplicated target: `121` clusters)
- **Pilot split targets met:** `False`
- **QC Errors:** `0` | **QC Warnings:** `1`
- **Supervised training status:** `PENDING HUMAN ANNOTATIONS`

## Warnings
- `insufficient_verified_annotations` (dataset): Only 1 verified pairs present; minimum 30 required (pilot: 30 train / 5 val / 10 test; full target: 121 clusters) before supervised training.
