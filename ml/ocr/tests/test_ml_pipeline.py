#!/usr/bin/env python3
"""
Automated unit & safety verification suite for LabReportHub ml/ocr/ scripts and inference module.
Run via: python -m unittest discover -s ml/ocr/tests
"""

from __future__ import annotations

import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.pipeline import (  # noqa: E402
    LOW_CONFIDENCE_BANNER,
    assess_prescription_quality,
    load_optional_lexicon_safe,
    normalize_image_for_ocr,
    preprocess_prescription_image,
    segment_text_lines,
)
from ml.ocr.scripts.build_lexicon import clean_drug_name  # noqa: E402
from ml.ocr.scripts.evaluate import compute_cer, compute_wer, evaluate_predictions  # noqa: E402
from ml.ocr.scripts.prepare_dataset import assign_grouped_splits  # noqa: E402
from ml.ocr.scripts.train import load_verified_records, train_trocr  # noqa: E402


class TestPrescriptionOcrPipeline(unittest.TestCase):
    def test_01_grouped_splits_never_leak_clusters(self) -> None:
        clusters = [f"cluster_{i:03d}" for i in range(50)]
        mapping = assign_grouped_splits(clusters, seed=42)
        self.assertEqual(len(mapping), 50)
        self.assertTrue({"train", "val", "test"}.issubset(set(mapping.values())))

    def test_02_train_refuses_unverified_or_pseudo_labeled_data(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ann_path = Path(tmp) / "ann.json"
            ann_path.write_text(
                json.dumps([
                    {
                        "document_id": "rx_001",
                        "image_path": "ml/ocr/data/raw/1.jpg",
                        "duplicate_cluster_id": "cluster_rx_001",
                        "proposed_split": "train",
                        "transcription": "Paracetamol 500mg",
                        "annotation_status": "pseudo_label_unverified",
                    }
                ]),
                encoding="utf-8",
            )
            verified, summary = load_verified_records(ann_path)
            self.assertEqual(len(verified), 0)
            self.assertEqual(summary["status_counts"]["pseudo_label_unverified"], 1)

            res = train_trocr(ann_path, "microsoft/trocr-small-handwritten", Path(tmp) / "ckpt", min_verified_required=1)
            self.assertEqual(res["status"], "blocked_insufficient_verified_data")

    def test_03_leakage_checker_raises_on_cluster_overlap(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ann_path = Path(tmp) / "ann_leak.json"
            ann_path.write_text(
                json.dumps([
                    {
                        "document_id": "rx_001",
                        "duplicate_cluster_id": "cluster_shared",
                        "proposed_split": "train",
                        "transcription": "Tab Metformin 500mg",
                        "annotation_status": "verified",
                    },
                    {
                        "document_id": "rx_002",
                        "duplicate_cluster_id": "cluster_shared",
                        "proposed_split": "test",
                        "transcription": "Tab Metformin 500mg",
                        "annotation_status": "verified",
                    },
                ]),
                encoding="utf-8",
            )
            with self.assertRaises(ValueError):
                load_verified_records(ann_path)

    def test_04_cer_wer_and_medication_metrics_accurate(self) -> None:
        self.assertEqual(compute_cer("Amoxicillin 500mg", "Amoxicillin 500mg"), 0.0)
        self.assertGreater(compute_cer("Amoxicillin 500mg", "Amoxicilin 500mg"), 0.0)
        self.assertGreater(compute_wer("Tab Omeprazole 20mg daily", "Tab Omeprazole 20mg"), 0.0)

        eval_res = evaluate_predictions([
            {
                "document_id": "doc_1",
                "ground_truth": "Tab Paracetamol 500 mg once daily",
                "prediction": "Tab Paracetamol 500 mg once daily",
                "ground_truth_medications": ["Paracetamol"],
                "language": "en",
                "script": "Latin",
                "style": "handwritten",
                "quality_tier": "standard",
                "granularity": "full_page",
            },
            {
                "document_id": "doc_2",
                "ground_truth": "Tab Azithromycin 500 mg",
                "prediction": "Tab [UNREADABLE] 500 mg",
                "ground_truth_medications": ["Azithromycin"],
                "language": "en",
                "script": "Latin",
                "style": "handwritten",
                "quality_tier": "low_quality",
                "granularity": "full_page",
            },
        ])
        self.assertEqual(eval_res["sample_count"], 2)
        self.assertEqual(eval_res["exact_match_rate"], 0.5)
        self.assertEqual(eval_res["medication_recognition"]["true_positives"], 1)
        self.assertEqual(eval_res["medication_recognition"]["false_negatives"], 1)
        self.assertIn("quality_tier", eval_res["breakdowns"])

    def test_05_image_normalization_preprocessing_and_line_segmentation(self) -> None:
        img = Image.new("RGBA", (600, 300), (240, 235, 225, 255))
        draw = ImageDraw.Draw(img)
        draw.text((40, 50), "Rx: Tab Paracetamol 500mg", fill=(20, 20, 40))
        draw.text((40, 140), "Sig: 1 tab twice daily x 5 days", fill=(20, 20, 40))

        norm = normalize_image_for_ocr(img)
        self.assertEqual(norm.mode, "RGB")
        quality = assess_prescription_quality(norm)
        self.assertEqual(quality["width"], 600)
        pre = preprocess_prescription_image(norm)
        lines = segment_text_lines(pre)
        self.assertGreaterEqual(len(lines), 1)
        self.assertIn("bbox", lines[0])

    def test_06_lexicon_hygiene_and_non_production_guard(self) -> None:
        self.assertIsNone(clean_drug_name(None))
        self.assertIsNone(clean_drug_name("  null "))
        self.assertEqual(clean_drug_name("  metformin   hcl "), "METFORMIN HCL")

        with tempfile.TemporaryDirectory() as tmp:
            lex_path = Path(tmp) / "lex.json"
            lex_path.write_text(
                json.dumps({"allow_in_production": False, "terms": [{"term": "ASPIRIN"}]}),
                encoding="utf-8",
            )
            self.assertEqual(load_optional_lexicon_safe(lex_path), [])
        self.assertIn("Unable to confidently recognize", LOW_CONFIDENCE_BANNER)


if __name__ == "__main__":
    unittest.main()
