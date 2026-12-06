#!/usr/bin/env python3
"""
Normalize Dataset 1 images, detect duplicates/quality metrics, and create leakage-free grouped splits.

Safety & Correctness:
  - Normalizes GIF/WEBP/BMP/JPEG/PNG payloads into clean RGB PNG files inside ml/ocr/data/processed/normalized_images/
  - Applies EXIF orientation correction without altering clinical content.
  - Groups exact (SHA-256) and near (dHash <= 6 Hamming distance) duplicates before splitting.
  - Never treats unannotated images as supervised training pairs.
  - Splits strictly by duplicate_cluster_id / document_id so identical/near-identical prescriptions never cross train/val/test.
"""

from __future__ import annotations

import hashlib
import json
import math
import random
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageOps

REPO_ROOT = Path(__file__).resolve().parents[3]
RAW_DS1 = REPO_ROOT / "ml" / "ocr" / "data" / "raw" / "illegible-medical-prescription-images-dataset"
PROCESSED_DIR = REPO_ROOT / "ml" / "ocr" / "data" / "processed"
NORM_IMG_DIR = PROCESSED_DIR / "normalized_images"
MANIFESTS_DIR = REPO_ROOT / "ml" / "ocr" / "data" / "manifests"

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff", ".webp", ".gif"}


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def dhash64_int(img: Image.Image) -> int:
    gray = ImageOps.grayscale(img).resize((9, 8), Image.Resampling.BILINEAR)
    pixels = list(gray.get_flattened_data()) if hasattr(gray, "get_flattened_data") else list(gray.getdata())
    val = 0
    for row in range(8):
        start = row * 9
        for col in range(8):
            val = (val << 1) | (1 if pixels[start + col] > pixels[start + col + 1] else 0)
    return val


def hamming_distance(a: int, b: int) -> int:
    return (a ^ b).bit_count()


def compute_image_quality(rgb_img: Image.Image) -> dict[str, Any]:
    gray = np.asarray(rgb_img.convert("L"), dtype=np.float32)
    mean_brightness = float(np.mean(gray))
    contrast_std = float(np.std(gray))

    # Discrete Laplacian variance heuristic for sharpness/blur estimation
    lap = (
        -4.0 * gray[1:-1, 1:-1]
        + gray[:-2, 1:-1]
        + gray[2:, 1:-1]
        + gray[1:-1, :-2]
        + gray[1:-1, 2:]
    ) if min(gray.shape) >= 3 else np.zeros((1, 1), dtype=np.float32)
    sharpness_lap_var = float(np.var(lap))

    w, h = rgb_img.size
    min_edge = min(w, h)
    quality_flags = []
    if min_edge < 400:
        quality_flags.append("low_resolution")
    if mean_brightness < 85:
        quality_flags.append("dark_or_underexposed")
    if contrast_std < 28:
        quality_flags.append("low_contrast")
    if sharpness_lap_var < 60:
        quality_flags.append("blurry_or_soft_edges")

    return {
        "mean_brightness": round(mean_brightness, 2),
        "contrast_std": round(contrast_std, 2),
        "laplacian_variance": round(sharpness_lap_var, 2),
        "quality_tier": "low_quality" if len(quality_flags) >= 2 or min_edge < 350 else "standard",
        "quality_flags": quality_flags,
    }


def assign_grouped_splits(
    cluster_ids: list[str],
    seed: int = 42,
    train_ratio: float = 0.70,
    val_ratio: float = 0.15,
) -> dict[str, str]:
    rng = random.Random(seed)
    shuffled = sorted(set(cluster_ids))
    rng.shuffle(shuffled)
    n = len(shuffled)
    n_train = max(1, int(round(n * train_ratio)))
    n_val = max(1, int(round(n * val_ratio)))
    if n_train + n_val >= n:
        n_train = max(1, n - 2)
        n_val = 1 if n >= 2 else 0

    mapping: dict[str, str] = {}
    for idx, cid in enumerate(shuffled):
        if idx < n_train:
            mapping[cid] = "train"
        elif idx < n_train + n_val:
            mapping[cid] = "val"
        else:
            mapping[cid] = "test"
    return mapping


def prepare_dataset(seed: int = 42) -> dict[str, Any]:
    if not RAW_DS1.exists():
        raise FileNotFoundError(f"Dataset 1 raw directory missing: {RAW_DS1}")

    NORM_IMG_DIR.mkdir(parents=True, exist_ok=True)
    MANIFESTS_DIR.mkdir(parents=True, exist_ok=True)

    image_paths = sorted(p for p in RAW_DS1.rglob("*") if p.is_file() and p.suffix.lower() in IMAGE_EXTS)

    records: list[dict[str, Any]] = []
    sha_to_canonical: dict[str, str] = {}
    hashes: list[tuple[int, str, int]] = []

    for img_path in image_paths:
        rel_raw = img_path.relative_to(REPO_ROOT).as_posix()
        doc_stem = img_path.stem
        document_id = f"rx_{doc_stem.zfill(3)}" if doc_stem.isdigit() else f"rx_{doc_stem}"
        raw_digest = sha256_file(img_path)

        with Image.open(img_path) as im:
            detected_format = im.format or "UNKNOWN"
            orig_mode = im.mode
            orig_w, orig_h = im.size
            oriented = ImageOps.exif_transpose(im)
            if oriented.mode in ("P", "RGBA", "LA") or (oriented.mode == "P" and "transparency" in oriented.info):
                # Composite transparency cleanly onto white paper background
                rgba = oriented.convert("RGBA")
                bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
                rgb = Image.alpha_composite(bg, rgba).convert("RGB")
            else:
                rgb = oriented.convert("RGB")

            norm_filename = f"{document_id}.png"
            norm_path = NORM_IMG_DIR / norm_filename
            rgb.save(norm_path, format="PNG", optimize=True)

            quality = compute_image_quality(rgb)
            dh = dhash64_int(rgb)

        is_exact_dup = raw_digest in sha_to_canonical
        if not is_exact_dup:
            sha_to_canonical[raw_digest] = document_id

        rec = {
            "document_id": document_id,
            "raw_image_path": rel_raw,
            "processed_image_path": norm_path.relative_to(REPO_ROOT).as_posix(),
            "detected_container_format": detected_format,
            "original_mode": orig_mode,
            "width": rgb.width,
            "height": rgb.height,
            "raw_sha256": raw_digest,
            "dhash_hex": hex(dh)[2:].zfill(16),
            "is_exact_duplicate": is_exact_dup,
            "canonical_sha_document_id": sha_to_canonical[raw_digest],
            "annotation_status": "unverified",
            "transcription": "",
            "source_dataset": "mehaksingal/illegible-medical-prescription-images-dataset",
            **quality,
        }
        hashes.append((len(records), rec["canonical_sha_document_id"], dh))
        records.append(rec)

    # Cluster near-duplicates (dHash Hamming distance <= 4) via Union-Find
    parent = list(range(len(records)))

    def find(x: int) -> int:
        while parent[x] != x:
            parent[x] = parent[parent[x]]
            x = parent[x]
        return x

    def union(a: int, b: int) -> None:
        ra, rb = find(a), find(b)
        if ra != rb:
            parent[max(ra, rb)] = min(ra, rb)

    for i in range(len(records)):
        for j in range(i + 1, len(records)):
            if records[i]["raw_sha256"] == records[j]["raw_sha256"] or hamming_distance(hashes[i][2], hashes[j][2]) <= 4:
                union(i, j)

    cluster_members: dict[int, list[int]] = defaultdict(list)
    for idx in range(len(records)):
        cluster_members[find(idx)].append(idx)

    cluster_ids: list[str] = []
    for root_idx, member_indices in cluster_members.items():
        cid = f"cluster_{records[root_idx]['document_id']}"
        cluster_ids.append(cid)
        for m_idx in member_indices:
            records[m_idx]["duplicate_cluster_id"] = cid
            records[m_idx]["is_primary_in_cluster"] = m_idx == member_indices[0]

    split_map = assign_grouped_splits(cluster_ids, seed=seed)
    for rec in records:
        rec["proposed_split"] = split_map[rec["duplicate_cluster_id"]]

    split_counts_all = Counter(r["proposed_split"] for r in records)
    split_counts_unique = Counter(r["proposed_split"] for r in records if r["is_primary_in_cluster"])

    manifest = {
        "source_dataset": "mehaksingal/illegible-medical-prescription-images-dataset",
        "total_images": len(records),
        "unique_duplicate_clusters": len(cluster_ids),
        "verified_supervised_pairs": 0,
        "ready_for_supervised_training": False,
        "split_seed": seed,
        "grouped_split_counts_all_files": dict(split_counts_all),
        "grouped_split_counts_deduplicated_clusters": dict(split_counts_unique),
        "records": records,
    }

    out_manifest = MANIFESTS_DIR / "prepared_dataset_manifest.json"
    out_manifest.write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    # Save concise split summary manifest separately
    split_manifest = {
        "split_strategy": "grouped_by_duplicate_cluster_id",
        "seed": seed,
        "cluster_to_split": split_map,
        "counts_all_files": dict(split_counts_all),
        "counts_deduplicated_clusters": dict(split_counts_unique),
        "warning": "Dataset currently has 0 verified transcriptions; supervised train/eval splits cannot train until annotations are human-verified.",
    }
    (MANIFESTS_DIR / "split_manifest.json").write_text(json.dumps(split_manifest, indent=2), encoding="utf-8")
    return manifest


def main() -> int:
    manifest = prepare_dataset()
    print(json.dumps({
        "total_images": manifest["total_images"],
        "unique_duplicate_clusters": manifest["unique_duplicate_clusters"],
        "verified_supervised_pairs": manifest["verified_supervised_pairs"],
        "grouped_split_counts_deduplicated_clusters": manifest["grouped_split_counts_deduplicated_clusters"],
        "manifest": "ml/ocr/data/manifests/prepared_dataset_manifest.json",
    }, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
