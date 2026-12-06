#!/usr/bin/env python3
"""
Extract optional, non-production medication vocabulary from roamresearch/prescriptionbasedprediction.

Strictly honors licensing & medical safety constraints:
  - Dataset 2 is CC BY-NC-SA 4.0 and based on US Medicare Part D prescribing data.
  - Writes ONLY to ml/ocr/data/processed/ (gitignored, excluded from public/, src/, dist/).
  - Never uses provider prescription counts as visual proof of drug presence.
  - Normalizes whitespace/case, removes empty/invalid entries, deduplicates strings.
"""

from __future__ import annotations

import json
import re
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[3]
RAW_JSONL = REPO_ROOT / "ml" / "ocr" / "data" / "raw" / "prescriptionbasedprediction" / "roam_prescription_based_prediction.jsonl"
OUT_PATH = REPO_ROOT / "ml" / "ocr" / "data" / "processed" / "us_cms_medication_lexicon_research_only.json"

VALID_DRUG_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9\s\-/,.'()%+]{1,99}$")


def clean_drug_name(raw_name: Any) -> str | None:
    if not isinstance(raw_name, str):
        return None
    normalized = " ".join(raw_name.strip().split())
    if not normalized or normalized.lower() in {"null", "none", "n/a", "unknown"}:
        return None
    if not VALID_DRUG_RE.match(normalized):
        return None
    return normalized.upper()


def build_lexicon(jsonl_path: Path = RAW_JSONL, out_path: Path = OUT_PATH) -> dict[str, Any]:
    if not jsonl_path.exists():
        raise FileNotFoundError(f"Dataset 2 JSONL not found: {jsonl_path}")

    provider_count = 0
    invalid_entries_skipped = 0
    drug_doc_freq: Counter[str] = Counter()

    with jsonl_path.open("r", encoding="utf-8", errors="replace") as f:
        for raw_line in f:
            line = raw_line.strip()
            if not line:
                continue
            try:
                obj = json.loads(line)
            except json.JSONDecodeError:
                continue
            provider_count += 1
            rx_map = obj.get("cms_prescription_counts") if isinstance(obj, dict) else None
            if not isinstance(rx_map, dict):
                continue
            seen_in_provider = set()
            for raw_drug in rx_map.keys():
                cleaned = clean_drug_name(raw_drug)
                if not cleaned:
                    invalid_entries_skipped += 1
                    continue
                if cleaned not in seen_in_provider:
                    drug_doc_freq[cleaned] += 1
                    seen_in_provider.add(cleaned)

    sorted_terms = sorted(drug_doc_freq.keys())
    payload = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "source_dataset": "roamresearch/prescriptionbasedprediction",
        "license": "CC BY-NC-SA 4.0",
        "allow_in_production": False,
        "geographic_suitability_note": (
            "Derived from US CMS Medicare Part D records. Lacks Bangladesh local brands "
            "(e.g., Napa, Sergel, Seclo, Maxpro, Fexo) and South Asian formulary abbreviations. "
            "Research / optional non-production post-OCR spelling reference only."
        ),
        "provider_records_processed": provider_count,
        "invalid_or_empty_entries_skipped": invalid_entries_skipped,
        "unique_normalized_drug_names": len(sorted_terms),
        "terms": [
            {"term": term, "canonical_display": term.title(), "provider_presence_count": drug_doc_freq[term]}
            for term in sorted_terms
        ],
    }

    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return {
        "provider_records_processed": provider_count,
        "invalid_or_empty_entries_skipped": invalid_entries_skipped,
        "unique_normalized_drug_names": len(sorted_terms),
        "allow_in_production": False,
        "output_path": out_path.relative_to(REPO_ROOT).as_posix() if out_path.is_relative_to(REPO_ROOT) else str(out_path),
    }


def main() -> int:
    summary = build_lexicon()
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
