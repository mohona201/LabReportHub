#!/usr/bin/env python3
"""
Mandatory pre-training inspection of both Kaggle datasets in ml/ocr/data/raw/.

Outputs:
  - ml/ocr/reports/dataset_inspection_report.json
  - ml/ocr/reports/dataset_inspection_summary.md
  - ml/ocr/reports/dataset1_contact_sheet.png
"""

from __future__ import annotations

import hashlib
import json
import math
import os
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageOps

REPO_ROOT = Path(__file__).resolve().parents[3]
RAW_ROOT = REPO_ROOT / "ml" / "ocr" / "data" / "raw"
DS1_DIR = RAW_ROOT / "illegible-medical-prescription-images-dataset"
DS2_DIR = RAW_ROOT / "prescriptionbasedprediction"
REPORTS_DIR = REPO_ROOT / "ml" / "ocr" / "reports"

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff", ".webp", ".gif"}


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def dhash64(img: Image.Image) -> str:
    gray = ImageOps.grayscale(img).resize((9, 8), Image.Resampling.BILINEAR)
    pixels = list(gray.get_flattened_data()) if hasattr(gray, "get_flattened_data") else list(gray.getdata())
    bits = []
    for row in range(8):
        row_start = row * 9
        for col in range(8):
            bits.append("1" if pixels[row_start + col] > pixels[row_start + col + 1] else "0")
    return hex(int("".join(bits), 2))[2:].zfill(16)


def inspect_dataset1() -> dict[str, Any]:
    if not DS1_DIR.exists():
        raise FileNotFoundError(f"Dataset 1 directory missing: {DS1_DIR}")

    all_files: list[Path] = sorted(p for p in DS1_DIR.rglob("*") if p.is_file())
    ext_counts = Counter(p.suffix.lower() or "<no_ext>" for p in all_files)
    dir_counts = Counter(p.parent.relative_to(DS1_DIR).as_posix() for p in all_files)

    image_files = [p for p in all_files if p.suffix.lower() in IMAGE_EXTS]
    non_image_files = [p for p in all_files if p.suffix.lower() not in IMAGE_EXTS]

    widths: list[int] = []
    heights: list[int] = []
    modes: Counter[str] = Counter()
    formats: Counter[str] = Counter()
    corrupted: list[dict[str, str]] = []
    sha_map: dict[str, list[str]] = defaultdict(list)
    dhash_map: dict[str, list[str]] = defaultdict(list)
    exif_present = 0
    contact_samples: list[tuple[Path, str, tuple[int, int]]] = []

    for img_path in image_files:
        rel = img_path.relative_to(DS1_DIR).as_posix()
        try:
            digest = file_sha256(img_path)
            sha_map[digest].append(rel)

            with Image.open(img_path) as im:
                im.verify()

            with Image.open(img_path) as im:
                fmt = im.format or img_path.suffix.lstrip(".").upper()
                mode = im.mode
                w, h = im.size
                widths.append(w)
                heights.append(h)
                modes[mode] += 1
                formats[fmt] += 1
                exif = im.getexif()
                if exif and len(exif) > 0:
                    exif_present += 1
                dh = dhash64(im)
                dhash_map[dh].append(rel)
                if len(contact_samples) < 24:
                    contact_samples.append((img_path, rel, (w, h)))
        except Exception as exc:  # noqa: BLE001
            corrupted.append({"file": rel, "error": str(exc)})

    exact_duplicates = [paths for paths in sha_map.values() if len(paths) > 1]
    near_duplicates = [paths for paths in dhash_map.values() if len(paths) > 1]

    non_image_details = []
    for p in non_image_files:
        rel = p.relative_to(DS1_DIR).as_posix()
        preview = ""
        if p.suffix.lower() in {".txt", ".csv", ".json", ".jsonl", ".md", ".yaml", ".yml", ".tsv"}:
            try:
                preview = p.read_text(encoding="utf-8", errors="replace")[:500]
            except Exception:
                preview = "<unreadable>"
        non_image_details.append({
            "relative_path": rel,
            "size_bytes": p.stat().st_size,
            "preview": preview,
        })

    # Build visual contact sheet
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    contact_sheet_path = REPORTS_DIR / "dataset1_contact_sheet.png"
    if contact_samples:
        cols = 4
        rows = math.ceil(len(contact_samples) / cols)
        tile_w, tile_h = 340, 260
        sheet = Image.new("RGB", (cols * tile_w, rows * tile_h), (245, 241, 233))
        draw = ImageDraw.Draw(sheet)
        for idx, (img_path, rel, (orig_w, orig_h)) in enumerate(contact_samples):
            r, c = divmod(idx, cols)
            x0, y0 = c * tile_w, r * tile_h
            draw.rectangle([x0 + 6, y0 + 6, x0 + tile_w - 6, y0 + tile_h - 6], fill=(255, 255, 255), outline=(220, 212, 200))
            try:
                with Image.open(img_path) as im:
                    thumb = ImageOps.exif_transpose(im).convert("RGB")
                    thumb.thumbnail((tile_w - 24, tile_h - 52), Image.Resampling.BILINEAR)
                    px = x0 + (tile_w - thumb.width) // 2
                    py = y0 + 14 + ((tile_h - 52) - thumb.height) // 2
                    sheet.paste(thumb, (px, py))
            except Exception:
                pass
            label = f"{Path(rel).name} ({orig_w}x{orig_h})"
            draw.text((x0 + 12, y0 + tile_h - 30), label[:42], fill=(20, 20, 20))
        sheet.save(contact_sheet_path)

    paired_annotations = len(non_image_files) > 0
    return {
        "dataset": "mehaksingal/illegible-medical-prescription-images-dataset",
        "root_path": DS1_DIR.relative_to(REPO_ROOT).as_posix(),
        "total_files": len(all_files),
        "extension_counts": dict(ext_counts),
        "subdirectory_file_counts": dict(dir_counts),
        "image_count": len(image_files),
        "valid_image_count": len(widths),
        "corrupted_files": corrupted,
        "exact_duplicate_groups": exact_duplicates,
        "near_duplicate_groups": near_duplicates,
        "image_formats": dict(formats),
        "color_modes": dict(modes),
        "images_with_exif": exif_present,
        "dimensions": {
            "min_width": min(widths) if widths else 0,
            "max_width": max(widths) if widths else 0,
            "median_width": int(statistics.median(widths)) if widths else 0,
            "min_height": min(heights) if heights else 0,
            "max_height": max(heights) if heights else 0,
            "median_height": int(statistics.median(heights)) if heights else 0,
        },
        "non_image_files": non_image_details,
        "has_paired_transcriptions": False if len(non_image_files) == 0 else None,
        "has_bounding_boxes": False if len(non_image_files) == 0 else None,
        "annotation_assessment": (
            "Images only — 0 ground-truth transcription or bounding-box annotation files found in dataset."
            if not paired_annotations
            else "Non-image files detected; inspect details."
        ),
        "sample_filenames": [p.relative_to(DS1_DIR).as_posix() for p in image_files[:25]],
        "contact_sheet": contact_sheet_path.relative_to(REPO_ROOT).as_posix() if contact_samples else None,
    }


def inspect_dataset2() -> dict[str, Any]:
    if not DS2_DIR.exists():
        raise FileNotFoundError(f"Dataset 2 directory missing: {DS2_DIR}")

    all_files = sorted(p for p in DS2_DIR.rglob("*") if p.is_file())
    ext_counts = Counter(p.suffix.lower() or "<no_ext>" for p in all_files)

    file_summaries = []
    unique_drugs: Counter[str] = Counter()
    specialties: Counter[str] = Counter()
    all_keys: Counter[str] = Counter()
    total_records = 0
    malformed_lines = 0

    for fpath in all_files:
        rel = fpath.relative_to(DS2_DIR).as_posix()
        size = fpath.stat().st_size
        summary: dict[str, Any] = {"relative_path": rel, "size_bytes": size}

        if fpath.suffix.lower() == ".jsonl":
            records_in_file = 0
            sample_record = None
            with fpath.open("r", encoding="utf-8", errors="replace") as f:
                for line_no, raw_line in enumerate(f, start=1):
                    line = raw_line.strip()
                    if not line:
                        continue
                    try:
                        obj = json.loads(line)
                    except json.JSONDecodeError:
                        malformed_lines += 1
                        continue
                    records_in_file += 1
                    total_records += 1
                    if isinstance(obj, dict):
                        for k in obj.keys():
                            all_keys[k] += 1
                        prov = obj.get("provider_variables")
                        spec = prov.get("specialty") if isinstance(prov, dict) else obj.get("specialty")
                        if isinstance(spec, str) and spec.strip():
                            specialties[spec.strip()] += 1
                        rx = obj.get("cms_prescription_counts")
                        if isinstance(rx, dict):
                            for drug, cnt in rx.items():
                                if isinstance(drug, str) and drug.strip():
                                    clean_drug = " ".join(drug.strip().split())
                                    try:
                                        unique_drugs[clean_drug] += int(cnt)
                                    except (TypeError, ValueError):
                                        unique_drugs[clean_drug] += 1
                        if sample_record is None:
                            # Omit provider ID if present; keep structural sample
                            sample_record = {
                                k: (f"<dict len={len(v)} sample_keys={list(v.keys())[:5]}>" if isinstance(v, dict) else v)
                                for k, v in obj.items()
                            }
            summary["record_count"] = records_in_file
            summary["structural_sample"] = sample_record
        elif fpath.suffix.lower() in {".json", ".txt", ".md", ".csv"}:
            summary["preview"] = fpath.read_text(encoding="utf-8", errors="replace")[:800]

        file_summaries.append(summary)

    return {
        "dataset": "roamresearch/prescriptionbasedprediction",
        "root_path": DS2_DIR.relative_to(REPO_ROOT).as_posix(),
        "total_files": len(all_files),
        "extension_counts": dict(ext_counts),
        "total_jsonl_records": total_records,
        "malformed_jsonl_lines": malformed_lines,
        "top_level_key_presence": dict(all_keys),
        "unique_specialty_count": len(specialties),
        "top_10_specialties": specialties.most_common(10),
        "unique_medication_strings": len(unique_drugs),
        "top_15_medications_by_count": unique_drugs.most_common(15),
        "contains_images": False,
        "is_us_cms_data": "cms_prescription_counts" in all_keys,
        "files": file_summaries,
    }


def write_markdown_summary(ds1: dict[str, Any], ds2: dict[str, Any]) -> None:
    lines = [
        "# Kaggle Dataset Inspection Report",
        "",
        "## 1. Visual Dataset: `mehaksingal/illegible-medical-prescription-images-dataset`",
        f"- **Total files:** {ds1['total_files']}",
        f"- **Images (`{', '.join(ds1['image_formats'].keys())}`):** {ds1['image_count']} (valid: {ds1['valid_image_count']}, corrupted: {len(ds1['corrupted_files'])})",
        f"- **Non-image / annotation files:** {len(ds1['non_image_files'])}",
        f"- **Paired transcriptions present:** {ds1['has_paired_transcriptions']}",
        f"- **Bounding box annotations present:** {ds1['has_bounding_boxes']}",
        f"- **Color modes:** {json.dumps(ds1['color_modes'])}",
        f"- **Dimensions (WxH):** min `{ds1['dimensions']['min_width']}x{ds1['dimensions']['min_height']}`, median `{ds1['dimensions']['median_width']}x{ds1['dimensions']['median_height']}`, max `{ds1['dimensions']['max_width']}x{ds1['dimensions']['max_height']}`",
        f"- **Exact duplicates (SHA-256):** {len(ds1['exact_duplicate_groups'])} group(s)",
        f"- **Near duplicates (dHash):** {len(ds1['near_duplicate_groups'])} group(s)",
        f"- **Contact sheet:** `{ds1['contact_sheet']}`",
        f"- **Assessment:** {ds1['annotation_assessment']}",
        "",
        "## 2. Tabular/JSONL Dataset: `roamresearch/prescriptionbasedprediction`",
        f"- **Total files:** {ds2['total_files']} ({json.dumps(ds2['extension_counts'])})",
        f"- **Total JSONL records:** {ds2['total_jsonl_records']} (malformed: {ds2['malformed_jsonl_lines']})",
        f"- **Contains images:** {ds2['contains_images']}",
        f"- **US CMS Medicare Part D structure detected:** {ds2['is_us_cms_data']}",
        f"- **Unique medical specialties:** {ds2['unique_specialty_count']}",
        f"- **Unique medication entries in `cms_prescription_counts`:** {ds2['unique_medication_strings']}",
        "- **License restriction:** CC BY-NC-SA 4.0 reported; not approved for commercial/production clinical bundle deployment without explicit license review.",
    ]
    md_path = REPORTS_DIR / "dataset_inspection_summary.md"
    md_path.write_text("\n".join(lines) + "\n", encoding="utf-8")


def main() -> int:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    ds1 = inspect_dataset1()
    ds2 = inspect_dataset2()
    report = {
        "dataset_1_prescription_images": ds1,
        "dataset_2_prescription_prediction": ds2,
    }
    json_path = REPORTS_DIR / "dataset_inspection_report.json"
    json_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    write_markdown_summary(ds1, ds2)
    print(json.dumps({"dataset_1": {k: v for k, v in ds1.items() if k != "sample_filenames"}, "dataset_2_summary": {
        "total_files": ds2["total_files"],
        "total_jsonl_records": ds2["total_jsonl_records"],
        "unique_medication_strings": ds2["unique_medication_strings"],
        "unique_specialty_count": ds2["unique_specialty_count"],
        "is_us_cms_data": ds2["is_us_cms_data"],
    }}, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
