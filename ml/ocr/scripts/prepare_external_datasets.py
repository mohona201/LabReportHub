#!/usr/bin/env python3
"""
Audit, deduplicate, align, and split Mendeley Bangladesh Prescription Datasets
without split leakage or fabricated verbatim labels.

Sources (both CC BY 4.0):
  - Dataset A: Image-to-Text Bilingual Dataset from Medical Prescriptions
               (DOI: 10.17632/tg2hm7n2bs.2)
  - Dataset B: RxHandBD: A Handwritten Prescription Word Image Dataset
               (DOI: 10.17632/dsb5r6vskg.3)
"""

from __future__ import annotations

import csv
import hashlib
import json
import random
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageOps

REPO_ROOT = Path(__file__).resolve().parents[3]
EXTERNAL_ROOT = REPO_ROOT / "ml" / "ocr" / "data" / "external"
MANIFEST_DIR = EXTERNAL_ROOT / "manifests"
PREVIEW_DIR = EXTERNAL_ROOT / "previews"

DATASET_A_ROOT = (
    EXTERNAL_ROOT
    / "bilingual_prescriptions"
    / "extracted"
    / "Prescription_Dataset(1000)"
    / "Prescription_Dataset(1000)"
)
DATASET_B_ROOT = EXTERNAL_ROOT / "rxhandbd" / "extracted" / "RxHandBD-ML" / "RxHandBD-ML"

GENERIC_NON_MED_WORDS = {
    "The", "This", "Patient", "For", "Take", "One", "Two", "Three", "Four", "Five",
    "Morning", "Noon", "Afternoon", "Night", "Evening", "Daily", "Days", "Day",
    "Months", "Month", "Weeks", "Week", "After", "Before", "Meal", "Meals", "Food",
    "Water", "Tablet", "Tablets", "Tabs", "Capsule", "Capsules", "Caps", "Syrup", "Injection",
    "Drops", "Drop", "Cream", "Ointment", "Gel", "Inhaler", "Spray", "Suspend",
    "Suspension", "Test", "Tests", "Advise", "Advice", "Should", "Administered",
    "Six", "Seven", "Eight", "Nine", "Ten", "Half", "Quarter", "Each", "Only", "Then",
    "Directed", "Continue", "Every", "Hours", "Hour", "Empty", "Stomach", "Full",
    "Diagnosis", "Doctor", "Prescription", "Following", "Oral", "Orally", "Intravenous",
    "Immediate", "Relief", "Performed", "Result", "Shows", "Times", "Once", "Twice",
    "Thrice", "If", "Pain", "Fever", "Need", "Needed", "With", "Without", "Warm",
    "Salt", "Avoid", "Dust", "Cold", "Smoking", "Drink", "Sleep", "Rest", "Follow",
    "Visit", "Next", "Blood", "Smear", "Urine", "Xray", "Usg", "Cbc", "Ecg",
}

MED_PATTERN = re.compile(
    r"(?:(?:Tab\.?|Tablet|Cap\.?|Capsule|Inj\.?|Injection|Syp\.?|Syrup|Susp\.?|Suspension|Drop\.?|Drops)\s+([A-Za-z][A-Za-z0-9\-\+]{2,}(?:\s+(?:Plus|DS|SR|CR|ER|MR|XR|IV|Forte|Mups|CV))?))"
    r"|(?:\b([A-Z][a-zA-Z0-9\-]{2,}(?:\s+(?:Plus|DS|SR|CR|ER|MR|XR|IV|Forte|Mups|CV))?)\s+(?:\d+(?:\.\d+)?\s*(?:mg|mcg|g|ml|IU|%)\b|\b(?:tablet|tablets|capsule|capsules|syrup|injection|drops|ointment|cream|gel|spray|inhaler)\b))",
    flags=re.IGNORECASE,
)


def compute_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 64), b""):
            h.update(chunk)
    return h.hexdigest()


def compute_dhash(path: Path, hash_size: int = 8) -> tuple[int, tuple[int, int]]:
    with Image.open(path) as img:
        orig_size = img.size
        gray = ImageOps.exif_transpose(img).convert("L").resize(
            (hash_size + 1, hash_size), Image.Resampling.LANCZOS
        )
        arr = np.asarray(gray, dtype=np.uint8)
    diff = arr[:, :-1] > arr[:, 1:]
    bits = 0
    for val in diff.ravel():
        bits = (bits << 1) | int(val)
    return bits, orig_size


class DisjointSet:
    def __init__(self, n: int) -> None:
        self.parent = list(range(n))

    def find(self, x: int) -> int:
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def union(self, a: int, b: int) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[rb] = ra


def cluster_by_dhash(hashes: list[int], max_hamming: int = 6) -> list[int]:
    n = len(hashes)
    dsu = DisjointSet(n)
    for i in range(n):
        hi = hashes[i]
        for j in range(i + 1, n):
            if (hi ^ hashes[j]).bit_count() <= max_hamming:
                dsu.union(i, j)
    roots: dict[int, int] = {}
    cluster_ids: list[int] = []
    for i in range(n):
        r = dsu.find(i)
        if r not in roots:
            roots[r] = len(roots)
        cluster_ids.append(roots[r])
    return cluster_ids


def extract_documented_medications(description_english: str) -> list[str]:
    if not description_english:
        return []
    found: list[str] = []
    seen_lower: set[str] = set()
    for match in MED_PATTERN.finditer(description_english):
        cand = (match.group(1) or match.group(2) or "").strip(" .,:;-()")
        if not cand or len(cand) < 3:
            continue
        first_tok = cand.split()[0]
        if first_tok.capitalize() in GENERIC_NON_MED_WORDS or cand.lower() in {w.lower() for w in GENERIC_NON_MED_WORDS}:
            continue
        if first_tok.isdigit():
            continue
        key = cand.lower()
        if key not in seen_lower:
            seen_lower.add(key)
            found.append(cand)
    return found


def make_contact_sheet(
    items: list[tuple[Path, str]],
    out_path: Path,
    cols: int = 4,
    thumb_w: int = 340,
    thumb_h: int = 200,
) -> None:
    if not items:
        return
    rows = (len(items) + cols - 1) // cols
    cell_h = thumb_h + 44
    canvas = Image.new("RGB", (cols * thumb_w + 16, rows * cell_h + 16), (248, 250, 252))
    draw = ImageDraw.Draw(canvas)
    for idx, (img_path, caption) in enumerate(items):
        r, c = divmod(idx, cols)
        x0 = 8 + c * thumb_w
        y0 = 8 + r * cell_h
        with Image.open(img_path) as im:
            rgb = ImageOps.exif_transpose(im).convert("RGB")
            rgb.thumbnail((thumb_w - 16, thumb_h - 8), Image.Resampling.LANCZOS)
        canvas.paste(rgb, (x0 + 8, y0 + 4))
        draw.rectangle([x0 + 4, y0 + 2, x0 + thumb_w - 4, y0 + cell_h - 4], outline=(203, 213, 225), width=1)
        clean_cap = " ".join(caption.split())[:46]
        draw.text((x0 + 8, y0 + thumb_h + 8), clean_cap, fill=(15, 23, 42))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="PNG")


def prepare_rxhandbd(seed: int = 42, val_ratio: float = 0.112) -> dict[str, Any]:
    def load_csv_split(csv_name: str, sub_dir: str) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        with (DATASET_B_ROOT / csv_name).open(encoding="utf-8-sig", newline="") as f:
            for r in csv.DictReader(f):
                fname = r["Images"].strip()
                raw_text = r["Text"]
                clean_text = " ".join(raw_text.strip().split())
                img_path = DATASET_B_ROOT / sub_dir / fname
                if not img_path.exists():
                    raise FileNotFoundError(f"Missing RxHandBD image: {img_path}")
                dhash, (w, h) = compute_dhash(img_path)
                rows.append(
                    {
                        "id": f"rxhandbd_{sub_dir.lower()}_{Path(fname).stem}",
                        "source_dataset": "rxhandbd",
                        "official_split": "train" if sub_dir == "Train_Set" else "test",
                        "image_path": str(img_path.relative_to(REPO_ROOT)).replace("\\", "/"),
                        "image_filename": fname,
                        "width": w,
                        "height": h,
                        "sha256": compute_sha256(img_path),
                        "dhash": f"{dhash:016x}",
                        "_dhash_int": dhash,
                        "transcription": clean_text,
                        "raw_text": raw_text,
                        "char_len": len(clean_text),
                    }
                )
        return rows

    train_all = load_csv_split("Train_Label.csv", "Train_Set")
    test_all = load_csv_split("Test_Label.csv", "Test_Set")

    train_clusters = cluster_by_dhash([r["_dhash_int"] for r in train_all], max_hamming=6)
    cluster_groups: dict[int, list[int]] = defaultdict(list)
    for idx, cid in enumerate(train_clusters):
        r = train_all[idx]
        r["cluster_id"] = f"rxhandbd_tr_c{cid:04d}"
        cluster_groups[cid].append(idx)

    # Shuffle cluster order deterministically and carve grouped val split
    rng = random.Random(seed)
    cids = sorted(cluster_groups)
    rng.shuffle(cids)
    target_val = round(len(train_all) * val_ratio)
    val_indices: set[int] = set()
    for cid in cids:
        if len(val_indices) >= target_val:
            break
        val_indices.update(cluster_groups[cid])

    for idx, r in enumerate(train_all):
        r["split"] = "val" if idx in val_indices else "train"

    tr_exact_vocab = {r["transcription"] for r in train_all}
    tr_ci_vocab = {r["transcription"].lower() for r in train_all}
    train_hashes = [r["_dhash_int"] for r in train_all]

    for r in test_all:
        r["split"] = "test"
        r["cluster_id"] = f"rxhandbd_te_{Path(r['image_filename']).stem}"
        r["in_train_exact_vocab"] = r["transcription"] in tr_exact_vocab
        r["in_train_ci_vocab"] = r["transcription"].lower() in tr_ci_vocab
        h = r["_dhash_int"]
        r["near_dup_to_train_dhash6"] = any((h ^ th).bit_count() <= 6 for th in train_hashes)

    # Leakage verification assertions
    tr_shas = {r["sha256"] for r in train_all if r["split"] == "train"}
    va_shas = {r["sha256"] for r in train_all if r["split"] == "val"}
    te_shas = {r["sha256"] for r in test_all}
    assert not (tr_shas & va_shas), "SHA-256 leakage between train and val!"
    assert not (tr_shas & te_shas), "SHA-256 leakage between train and test!"
    assert not (va_shas & te_shas), "SHA-256 leakage between val and test!"

    tr_cids = {r["cluster_id"] for r in train_all if r["split"] == "train"}
    va_cids = {r["cluster_id"] for r in train_all if r["split"] == "val"}
    assert not (tr_cids & va_cids), "dHash cluster leakage between train and val!"

    all_records = train_all + test_all
    for r in all_records:
        r.pop("_dhash_int", None)

    chars = sorted({c for r in all_records for c in r["transcription"]})
    split_counts = Counter(r["split"] for r in all_records)
    te_near_dup_cnt = sum(1 for r in test_all if r["near_dup_to_train_dhash6"])
    te_unseen_exact = sum(1 for r in test_all if not r["in_train_exact_vocab"])
    te_unseen_ci = sum(1 for r in test_all if not r["in_train_ci_vocab"])

    manifest = {
        "schema_version": "1.0",
        "dataset": "rxhandbd",
        "doi": "10.17632/dsb5r6vskg.3",
        "license": "CC BY 4.0",
        "seed": seed,
        "summary": {
            "total_records": len(all_records),
            "train_count": split_counts["train"],
            "val_count": split_counts["val"],
            "test_count": split_counts["test"],
            "train_cluster_count": len(tr_cids),
            "val_cluster_count": len(va_cids),
            "unique_transcriptions_all": len({r["transcription"] for r in all_records}),
            "unique_transcriptions_train_split": len({r["transcription"] for r in train_all if r["split"] == "train"}),
            "unique_transcriptions_val_split": len({r["transcription"] for r in train_all if r["split"] == "val"}),
            "unique_transcriptions_test_split": len({r["transcription"] for r in test_all}),
            "test_unseen_exact_rows": te_unseen_exact,
            "test_unseen_ci_rows": te_unseen_ci,
            "test_near_dup_to_train_dhash6": te_near_dup_cnt,
            "charset_size": len(chars),
            "charset": "".join(chars),
            "sha256_cross_split_overlaps": 0,
            "train_val_cluster_overlaps": 0,
        },
        "records": all_records,
    }
    out_manifest = MANIFEST_DIR / "rxhandbd_manifest.json"
    out_manifest.parent.mkdir(parents=True, exist_ok=True)
    out_manifest.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")

    # Preview sheet (12 train + 12 test)
    preview_items = [
        (REPO_ROOT / r["image_path"], f"[{r['split']}] {r['transcription']}")
        for r in (train_all[:12] + test_all[:12])
    ]
    make_contact_sheet(preview_items, PREVIEW_DIR / "rxhandbd_preview.png", cols=4, thumb_w=260, thumb_h=160)
    return manifest["summary"]


def prepare_bilingual_prescriptions(seed: int = 42) -> dict[str, Any]:
    csv_path = DATASET_A_ROOT / "Prescriptions_Dataset.csv"
    img_dir = DATASET_A_ROOT / "images" / "Prescription_ images.jpg"
    disk_by_stem = {p.stem: p for p in sorted(img_dir.iterdir()) if p.is_file()}

    raw_rows_by_stem: dict[str, list[dict[str, Any]]] = defaultdict(list)
    empty_rows = 0
    total_csv_rows = 0
    with csv_path.open(encoding="utf-8-sig", newline="") as f:
        for idx, row in enumerate(csv.DictReader(f), start=2):
            total_csv_rows += 1
            fn = (row.get("image_filename") or "").strip()
            bn = " ".join((row.get("description_bangla") or "").strip().split())
            en = " ".join((row.get("description_english") or "").strip().split())
            if not fn and not bn and not en:
                empty_rows += 1
                continue
            stem = fn.split(",")[0].rsplit(".", 1)[0].strip()
            raw_rows_by_stem[stem].append(
                {
                    "csv_line": idx,
                    "raw_filename": fn,
                    "description_bangla": bn,
                    "description_english": en,
                }
            )

    clean_rows: list[dict[str, Any]] = []
    quarantined: list[dict[str, Any]] = []
    exact_csv_dups_collapsed: list[str] = []
    extension_normalized_count = 0

    for stem, disk_path in sorted(disk_by_stem.items()):
        entries = raw_rows_by_stem.get(stem, [])
        if not entries:
            quarantined.append(
                {
                    "stem": stem,
                    "disk_file": disk_path.name,
                    "reason": "missing_csv_entry",
                    "csv_entries": [],
                }
            )
            continue

        # Collapse identical duplicate CSV rows, quarantine conflicting ones
        unique_pairs = {(e["description_bangla"], e["description_english"]): e for e in entries}
        if len(entries) > 1 and len(unique_pairs) > 1:
            quarantined.append(
                {
                    "stem": stem,
                    "disk_file": disk_path.name,
                    "reason": "conflicting_duplicate_csv_rows",
                    "csv_entries": entries,
                }
            )
            continue
        if len(entries) > 1:
            exact_csv_dups_collapsed.append(stem)

        chosen = entries[0]
        if chosen["raw_filename"] != disk_path.name:
            extension_normalized_count += 1
        dhash, (w, h) = compute_dhash(disk_path)
        meds = extract_documented_medications(chosen["description_english"])
        clean_rows.append(
            {
                "id": f"bilingual_{stem}",
                "source_dataset": "bilingual_prescriptions",
                "label_schema": "clinical_comprehension_summary_not_verbatim_ocr",
                "image_stem": stem,
                "image_path": str(disk_path.relative_to(REPO_ROOT)).replace("\\", "/"),
                "image_filename": disk_path.name,
                "csv_raw_filename": chosen["raw_filename"],
                "width": w,
                "height": h,
                "sha256": compute_sha256(disk_path),
                "dhash": f"{dhash:016x}",
                "_dhash_int": dhash,
                "description_bangla": chosen["description_bangla"],
                "description_english": chosen["description_english"],
                "documented_medications": meds,
            }
        )

    cids = cluster_by_dhash([r["_dhash_int"] for r in clean_rows], max_hamming=6)
    cluster_groups: dict[int, list[int]] = defaultdict(list)
    for idx, cid in enumerate(cids):
        clean_rows[idx]["cluster_id"] = f"bilingual_c{cid:04d}"
        cluster_groups[cid].append(idx)

    # Split clusters into 70% train / 15% val / 15% test without cluster leakage
    rng = random.Random(seed)
    ordered_cids = sorted(cluster_groups)
    rng.shuffle(ordered_cids)
    n_total = len(clean_rows)
    target_test = round(n_total * 0.15)
    target_val = round(n_total * 0.15)

    test_cnt = 0
    val_cnt = 0
    for cid in ordered_cids:
        members = cluster_groups[cid]
        if test_cnt < target_test:
            split_name = "test"
            test_cnt += len(members)
        elif val_cnt < target_val:
            split_name = "val"
            val_cnt += len(members)
        else:
            split_name = "train"
        for idx in members:
            clean_rows[idx]["split"] = split_name

    # Strict cross-split zero-leakage checks
    by_split_shas = defaultdict(set)
    by_split_cids = defaultdict(set)
    for r in clean_rows:
        by_split_shas[r["split"]].add(r["sha256"])
        by_split_cids[r["split"]].add(r["cluster_id"])
        r.pop("_dhash_int", None)

    assert not (by_split_shas["train"] & by_split_shas["val"])
    assert not (by_split_shas["train"] & by_split_shas["test"])
    assert not (by_split_shas["val"] & by_split_shas["test"])
    assert not (by_split_cids["train"] & by_split_cids["val"])
    assert not (by_split_cids["train"] & by_split_cids["test"])
    assert not (by_split_cids["val"] & by_split_cids["test"])

    split_counts = Counter(r["split"] for r in clean_rows)
    rows_with_meds = sum(1 for r in clean_rows if r["documented_medications"])
    total_med_mentions = sum(len(r["documented_medications"]) for r in clean_rows)

    manifest = {
        "schema_version": "1.0",
        "dataset": "bilingual_prescriptions",
        "doi": "10.17632/tg2hm7n2bs.2",
        "license": "CC BY 4.0",
        "seed": seed,
        "summary": {
            "disk_images_total": len(disk_by_stem),
            "csv_total_rows": total_csv_rows,
            "csv_blank_rows_skipped": empty_rows,
            "exact_csv_duplicates_collapsed": exact_csv_dups_collapsed,
            "quarantined_count": len(quarantined),
            "quarantined_stems": [q["stem"] for q in quarantined],
            "extension_or_typo_normalized_count": extension_normalized_count,
            "clean_aligned_count": len(clean_rows),
            "unique_visual_clusters_dhash6": len(cluster_groups),
            "train_count": split_counts["train"],
            "val_count": split_counts["val"],
            "test_count": split_counts["test"],
            "records_with_extracted_medications": rows_with_meds,
            "total_extracted_medication_mentions": total_med_mentions,
            "sha256_cross_split_overlaps": 0,
            "cluster_cross_split_overlaps": 0,
        },
        "records": clean_rows,
    }
    (MANIFEST_DIR / "bilingual_prescriptions_manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    (MANIFEST_DIR / "quarantined_records.json").write_text(
        json.dumps({"dataset": "bilingual_prescriptions", "quarantined": quarantined}, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    sample_a = [r for r in clean_rows if r["image_stem"] in {"0001", "0002", "0003", "0174", "0500", "0750", "0900", "0999"}]
    preview_items = [
        (REPO_ROOT / r["image_path"], f"[{r['split']}:{r['image_stem']}] {', '.join(r['documented_medications'][:3]) or 'clinical_note'}")
        for r in sample_a
    ]
    make_contact_sheet(preview_items, PREVIEW_DIR / "bilingual_prescriptions_preview.png", cols=4, thumb_w=360, thumb_h=240)
    return manifest["summary"]


def main() -> None:
    rx_summary = prepare_rxhandbd()
    bi_summary = prepare_bilingual_prescriptions()
    print("=== RXHANDBD SUMMARY ===")
    print(json.dumps(rx_summary, indent=2))
    print("=== BILINGUAL PRESCRIPTIONS SUMMARY ===")
    print(json.dumps(bi_summary, indent=2))


if __name__ == "__main__":
    main()
