# Annotation Quality Control & Verified Training Manifest Report

- **Annotations inspected:** `ml/ocr/data/annotations/annotations_template.json`
- **Total rows:** `129`
- **Status breakdown:** `{"pseudo_label_unverified": 6, "unverified": 123}`
- **Review breakdown:** `{"pending": 129}`
- **Verified prescriptions:** **`0`** (`train: 0`, `val: 0`, `test: 0`)
- **Minimum required to fine-tune:** `30` (Target full deduplicated set: `121` clusters)
- **QC Errors:** `0` | **QC Warnings:** `1`
- **Supervised training status:** `PENDING HUMAN ANNOTATIONS`

## Warnings
- `insufficient_verified_annotations` (dataset): Only 0 verified pairs present; minimum 30 required (target 121 unique clusters) before supervised training.
