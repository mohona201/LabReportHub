#!/usr/bin/env python3
"""
Reproducible KaggleHub downloader for LabReportHub Prescription OCR datasets.

Downloads:
  1. mehaksingal/illegible-medical-prescription-images-dataset
  2. roamresearch/prescriptionbasedprediction

Safety guarantees:
  - Checks kagglehub availability and Kaggle auth configuration without printing secrets.
  - Stages dataset copies inside ml/ocr/data/raw/ (gitignored, excluded from public/, src/, dist/).
  - Writes a machine-readable download manifest to ml/ocr/data/manifests/download_manifest.json.
"""

from __future__ import annotations

import argparse
import hashlib
import importlib.util
import json
import os
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[3]
RAW_ROOT = REPO_ROOT / "ml" / "ocr" / "data" / "raw"
MANIFEST_PATH = REPO_ROOT / "ml" / "ocr" / "data" / "manifests" / "download_manifest.json"

DATASETS = {
    "prescription_images": {
        "slug": "mehaksingal/illegible-medical-prescription-images-dataset",
        "target_dir": RAW_ROOT / "illegible-medical-prescription-images-dataset",
    },
    "prescription_prediction": {
        "slug": "roamresearch/prescriptionbasedprediction",
        "target_dir": RAW_ROOT / "prescriptionbasedprediction",
    },
}


def check_kagglehub_installed() -> None:
    if importlib.util.find_spec("kagglehub") is None:
        raise RuntimeError(
            "kagglehub is not installed. Run: pip install kagglehub"
        )


def inspect_kaggle_auth() -> dict[str, Any]:
    home_kaggle = Path.home() / ".kaggle"
    kaggle_json = home_kaggle / "kaggle.json"
    access_token = home_kaggle / "access_token"
    has_env_user_key = bool(os.environ.get("KAGGLE_USERNAME") and os.environ.get("KAGGLE_KEY"))
    has_env_token = bool(os.environ.get("KAGGLE_API_TOKEN"))

    # If ~/.kaggle/access_token exists and KAGGLE_API_TOKEN is unset, kagglehub may still read access_token,
    # or we pass nothing noisy; record only booleans, NEVER credential contents.
    configured = kaggle_json.is_file() or access_token.is_file() or has_env_user_key or has_env_token
    return {
        "configured": configured,
        "has_kaggle_json": kaggle_json.is_file(),
        "has_access_token_file": access_token.is_file(),
        "has_env_user_key": has_env_user_key,
        "has_env_api_token": has_env_token,
    }


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def extract_version_from_cache_path(cache_path: Path) -> str:
    parts = cache_path.parts
    if "versions" in parts:
        idx = parts.index("versions")
        if idx + 1 < len(parts):
            return parts[idx + 1]
    return "unknown"


def sync_to_raw_dir(src: Path, dest: Path, force_refresh: bool = False) -> dict[str, Any]:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if force_refresh and dest.exists():
        shutil.rmtree(dest)

    copied = 0
    reused = 0
    total_bytes = 0
    files_meta = []

    for root, _, filenames in os.walk(src):
        rel_root = Path(root).relative_to(src)
        (dest / rel_root).mkdir(parents=True, exist_ok=True)
        for name in sorted(filenames):
            src_file = Path(root) / name
            dst_file = dest / rel_root / name
            size = src_file.stat().st_size
            total_bytes += size
            if not dst_file.exists() or dst_file.stat().st_size != size:
                shutil.copy2(src_file, dst_file)
                copied += 1
            else:
                reused += 1
            files_meta.append({
                "relative_path": (rel_root / name).as_posix(),
                "size_bytes": size,
            })

    return {
        "file_count": len(files_meta),
        "total_bytes": total_bytes,
        "files_copied": copied,
        "files_reused": reused,
        "sample_files": files_meta[:15],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Download Kaggle datasets for LabReportHub Prescription OCR.")
    parser.add_argument("--force", action="store_true", help="Force re-download / re-sync to raw directory.")
    args = parser.parse_args()

    check_kagglehub_installed()
    auth_status = inspect_kaggle_auth()
    print("Kaggle authentication status:", json.dumps(auth_status))
    if not auth_status["configured"]:
        print(
            "WARNING: No local Kaggle credentials detected (~/.kaggle/kaggle.json, ~/.kaggle/access_token, or env vars). "
            "Attempting anonymous/cached kagglehub access if permitted."
        )

    import kagglehub  # noqa: WPS433

    image_dataset_path = kagglehub.dataset_download(
        "mehaksingal/illegible-medical-prescription-images-dataset",
        force_download=args.force,
    )
    prediction_dataset_path = kagglehub.dataset_download(
        "roamresearch/prescriptionbasedprediction",
        force_download=args.force,
    )

    print("Prescription image dataset:", image_dataset_path)
    print("Prescription prediction dataset:", prediction_dataset_path)

    img_cache = Path(image_dataset_path)
    pred_cache = Path(prediction_dataset_path)

    img_sync = sync_to_raw_dir(img_cache, DATASETS["prescription_images"]["target_dir"], force_refresh=args.force)
    pred_sync = sync_to_raw_dir(pred_cache, DATASETS["prescription_prediction"]["target_dir"], force_refresh=args.force)

    manifest = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "auth_check": auth_status,
        "storage_policy": {
            "gitignored": True,
            "excluded_from_public": True,
            "excluded_from_dist": True,
        },
        "datasets": {
            "prescription_images": {
                "slug": DATASETS["prescription_images"]["slug"],
                "kagglehub_cache_path": str(img_cache),
                "version": extract_version_from_cache_path(img_cache),
                "raw_workspace_path": DATASETS["prescription_images"]["target_dir"].relative_to(REPO_ROOT).as_posix(),
                **img_sync,
            },
            "prescription_prediction": {
                "slug": DATASETS["prescription_prediction"]["slug"],
                "kagglehub_cache_path": str(pred_cache),
                "version": extract_version_from_cache_path(pred_cache),
                "raw_workspace_path": DATASETS["prescription_prediction"]["target_dir"].relative_to(REPO_ROOT).as_posix(),
                **pred_sync,
            },
        },
    }

    MANIFEST_PATH.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    print(f"Saved dataset manifest: {MANIFEST_PATH.relative_to(REPO_ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
