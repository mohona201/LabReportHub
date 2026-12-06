#!/usr/bin/env python3
"""
Official Mendeley Data Downloader & Checksum Verifier for Bangladesh Prescription Datasets.

Downloads directly from Mendeley Data public REST API (with SHA-256 verification):
  - Dataset A (DOI 10.17632/tg2hm7n2bs.2): Image-to-Text Bilingual Dataset from Medical Prescriptions (CC BY 4.0)
  - Dataset B (DOI 10.17632/dsb5r6vskg.3): RxHandBD: A Handwritten Prescription Word Image Dataset (CC BY 4.0)

Stores downloaded archives, extracted contents, and attribution manifests in:
  ml/ocr/data/external/{bilingual_prescriptions,rxhandbd}/  (strictly gitignored).
"""

from __future__ import annotations

import hashlib
import json
import sys
import urllib.request
import zipfile
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[3]
EXTERNAL_DIR = REPO_ROOT / "ml" / "ocr" / "data" / "external"

DATASETS = [
    {
        "key": "bilingual_prescriptions",
        "slug": "tg2hm7n2bs",
        "version": "2",
        "doi": "10.17632/tg2hm7n2bs.2",
        "target_files": ["Prescription_Dataset(1000).zip"],
    },
    {
        "key": "rxhandbd",
        "slug": "dsb5r6vskg",
        "version": "3",
        "doi": "10.17632/dsb5r6vskg.3",
        "target_files": ["RxHandBD-ML.zip", "RxHandBD-Raw.zip"],
    },
]


def _http_get_json(url: str) -> Any:
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "LabReportHub-ML-Pipeline/1.0", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def download_and_extract(cfg: dict[str, Any]) -> dict[str, Any]:
    ds_dir = EXTERNAL_DIR / cfg["key"]
    archives_dir = ds_dir / "archives"
    extracted_dir = ds_dir / "extracted"
    archives_dir.mkdir(parents=True, exist_ok=True)
    extracted_dir.mkdir(parents=True, exist_ok=True)

    meta = _http_get_json(f"https://data.mendeley.com/public-api/datasets/{cfg['slug']}?version={cfg['version']}")
    files = _http_get_json(
        f"https://data.mendeley.com/public-api/datasets/{cfg['slug']}/files?folder_id=root&version={cfg['version']}"
    )

    wanted = set(cfg["target_files"])
    downloaded: list[dict[str, Any]] = []

    for fobj in files:
        fname = fobj.get("filename")
        if wanted and fname not in wanted:
            continue
        details = fobj.get("content_details") or {}
        url = details.get("download_url")
        expected_sha = str(details.get("sha256_hash") or "").lower()
        dest_zip = archives_dir / fname

        if not (dest_zip.exists() and expected_sha and sha256_file(dest_zip) == expected_sha):
            req = urllib.request.Request(url, headers={"User-Agent": "LabReportHub-ML-Pipeline/1.0"})
            with urllib.request.urlopen(req, timeout=180) as resp, dest_zip.open("wb") as out:
                while True:
                    chunk = resp.read(1024 * 1024)
                    if not chunk:
                        break
                    out.write(chunk)

        actual_sha = sha256_file(dest_zip)
        if expected_sha and actual_sha != expected_sha:
            raise RuntimeError(f"SHA-256 mismatch for {fname}: expected {expected_sha}, got {actual_sha}")

        sub_out = extracted_dir / Path(fname).stem
        if not sub_out.exists() or not any(sub_out.iterdir()):
            sub_out.mkdir(parents=True, exist_ok=True)
            with zipfile.ZipFile(dest_zip, "r") as zf:
                zf.extractall(sub_out)

        downloaded.append({
            "filename": fname,
            "bytes": dest_zip.stat().st_size,
            "sha256": actual_sha,
            "verified": True,
            "extracted_to": str(sub_out.relative_to(REPO_ROOT).as_posix()),
        })

    lic = meta.get("data_licence") or {}
    source_meta = {
        "key": cfg["key"],
        "slug": cfg["slug"],
        "version": meta.get("version"),
        "name": meta.get("name"),
        "doi": (meta.get("doi") or {}).get("id") or cfg["doi"],
        "official_url": f"https://data.mendeley.com/datasets/{cfg['slug']}/{cfg['version']}",
        "license_short": lic.get("short_name") or "CC BY 4.0",
        "license_full": lic.get("full_name") or "Creative Commons Attribution 4.0 International",
        "license_url": lic.get("url") or "http://creativecommons.org/licenses/by/4.0",
        "publish_date": meta.get("publish_date"),
        "contributors": [
            f"{c.get('first_name', '')} {c.get('last_name', '')}".strip()
            for c in (meta.get("contributors") or [])
        ],
        "description": meta.get("description", ""),
        "archives": downloaded,
    }
    (ds_dir / "SOURCE_METADATA.json").write_text(
        json.dumps(source_meta, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return source_meta


def main() -> int:
    results = []
    for cfg in DATASETS:
        res = download_and_extract(cfg)
        results.append({
            "key": res["key"],
            "name": res["name"],
            "doi": res["doi"],
            "license": res["license_short"],
            "archives": res["archives"],
        })
    print(json.dumps({"downloaded_datasets": results}, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
