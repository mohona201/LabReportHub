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

from ml.ocr.inference.onnx_runner import OnnxTrOCRRunner  # noqa: E402
from ml.ocr.inference.pipeline import (  # noqa: E402
    LOW_CONFIDENCE_BANNER,
    assess_prescription_quality,
    load_optional_lexicon_safe,
    normalize_image_for_ocr,
    preprocess_prescription_image,
    segment_text_lines,
)
from ml.ocr.scripts.build_lexicon import clean_drug_name  # noqa: E402
from ml.ocr.scripts.evaluate import compute_cer, compute_wer, evaluate_predictions, inspect_runtime_hardware  # noqa: E402
from ml.ocr.scripts.prepare_dataset import assign_grouped_splits  # noqa: E402
from ml.ocr.scripts.train import check_overfitting_signal, load_verified_records, train_trocr  # noqa: E402
from ml.ocr.scripts.validate_annotations import validate_annotations_file  # noqa: E402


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

    def test_07_validate_annotations_catches_qc_errors(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            bad_path = Path(tmp) / "bad_annotations.json"
            bad_path.write_text(
                json.dumps([
                    {
                        "image_id": "img_1",
                        "document_id": "rx_001",
                        "duplicate_cluster_id": "c1",
                        "proposed_split": "train",
                        "image_path": "ml/ocr/data/processed/normalized_images/does_not_exist.png",
                        "language": "invalid_lang",
                        "script": "BadScript",
                        "text_style": "handwritten",
                        "annotation_status": "verified",
                        "review_status": "rejected",
                        "transcription": "",
                    },
                    {
                        "image_id": "img_1",
                        "document_id": "rx_001",
                        "duplicate_cluster_id": "c1",
                        "proposed_split": "test",
                        "image_path": "ml/ocr/data/processed/normalized_images/does_not_exist.png",
                        "language": "en",
                        "script": "Latin",
                        "text_style": "handwritten",
                        "annotation_status": "verified",
                        "review_status": "approved",
                        "transcription": "Tab Paracetamol 500mg",
                    },
                ]),
                encoding="utf-8",
            )
            qc = validate_annotations_file(bad_path, min_verified_required=1, verify_images_on_disk=True)
            rules = {e["rule"] for e in qc["errors"]}
            self.assertIn("duplicate_image_id", rules)
            self.assertIn("duplicate_document_id", rules)
            self.assertIn("invalid_language", rules)
            self.assertIn("invalid_script", rules)
            self.assertIn("missing_image_file", rules)
            self.assertIn("empty_transcription_verified", rules)
            self.assertIn("split_overlap_leakage", rules)
            self.assertFalse(qc["ready_for_supervised_training"])

    def test_08_validate_annotations_preserves_bangla_utf8_and_illegible(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            img_a = tmp_dir / "rx_a.png"
            img_b = tmp_dir / "rx_b.png"
            for im_p in (img_a, img_b):
                Image.new("RGB", (128, 64), (255, 255, 255)).save(im_p)

            ann_path = tmp_dir / "utf8_annotations.json"
            sample_bangla = "ট্যাব নাপা ৫০০মিগ্রা ১+০+১ [illegible]"
            ann_path.write_text(
                json.dumps(
                    [
                        {
                            "image_id": "rx_a",
                            "document_id": "rx_a",
                            "duplicate_cluster_id": "c_a",
                            "proposed_split": "train",
                            "image_path": str(img_a),
                            "language": "bn",
                            "script": "Bengali",
                            "text_style": "handwritten",
                            "annotation_status": "verified",
                            "review_status": "approved",
                            "transcription": sample_bangla,
                        },
                        {
                            "image_id": "rx_b",
                            "document_id": "rx_b",
                            "duplicate_cluster_id": "c_b",
                            "proposed_split": "val",
                            "image_path": str(img_b),
                            "language": "mixed",
                            "script": "Mixed",
                            "text_style": "printed",
                            "annotation_status": "verified",
                            "review_status": "approved",
                            "transcription": "Rx Tab Napa 500mg প্রতিদিন [illegible]",
                        },
                    ],
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            qc = validate_annotations_file(ann_path, min_verified_required=2, verify_images_on_disk=True)
            self.assertEqual(qc["qc_error_count"], 0)
            self.assertTrue(qc["ready_for_supervised_training"])
            self.assertEqual(qc["verified_records"][0]["transcription"], sample_bangla)
            self.assertIn("[illegible]", qc["verified_records"][0]["transcription"])

    def test_09_check_overfitting_signal_detects_divergence_and_gap(self) -> None:
        healthy = [
            {"epoch": 1, "train_loss": 2.4, "val_loss": 2.2},
            {"epoch": 2, "train_loss": 1.6, "val_loss": 1.7},
            {"epoch": 3, "train_loss": 1.1, "val_loss": 1.25},
        ]
        self.assertFalse(check_overfitting_signal(healthy)["overfitting_detected"])

        diverging = [
            {"epoch": 1, "train_loss": 1.5, "val_loss": 1.4},
            {"epoch": 2, "train_loss": 0.9, "val_loss": 1.6},
            {"epoch": 3, "train_loss": 0.4, "val_loss": 1.9},
        ]
        sig = check_overfitting_signal(diverging)
        self.assertTrue(sig["overfitting_detected"])
        self.assertTrue(sig["consecutive_val_loss_rise"])

    def test_10_onnx_full_encoder_decoder_runner_end_to_end(self) -> None:
        enc_path = REPO_ROOT / "ml" / "ocr" / "models" / "trocr_encoder.onnx"
        dec_path = REPO_ROOT / "ml" / "ocr" / "models" / "trocr_decoder.onnx"
        if not (enc_path.is_file() and dec_path.is_file()):
            self.skipTest("Exported ONNX encoder/decoder artifacts not present in ml/ocr/models/")

        runner = OnnxTrOCRRunner(enc_path, dec_path, "microsoft/trocr-small-handwritten")
        sample = Image.new("RGB", (320, 80), (255, 255, 255))
        draw = ImageDraw.Draw(sample)
        draw.text((20, 25), "Rx Tab Napa 500mg", fill=(10, 10, 10))
        out = runner.recognize(sample, max_new_tokens=16)
        self.assertIn("text", out)
        self.assertGreaterEqual(out["token_count"], 1)
        self.assertGreater(out["latency_ms"], 0.0)

    def test_11_evaluate_reports_small_sample_warning_and_hardware(self) -> None:
        hw = inspect_runtime_hardware()
        self.assertIn("python_version", hw)
        self.assertIn("device_name", hw)

        small = evaluate_predictions([
            {"document_id": "d1", "ground_truth": "Tab Napa 500mg", "prediction": "Tab Napa 500mg"}
        ])
        self.assertIsNotNone(small["small_sample_warning"])

        adequate = evaluate_predictions([
            {"document_id": f"d{i}", "ground_truth": "Tab Napa 500mg", "prediction": "Tab Napa 500mg"}
            for i in range(30)
        ])
        self.assertIsNone(adequate["small_sample_warning"])

    def test_12_gemini_draft_unverified_never_enters_training(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            img = tmp_dir / "rx_g.png"
            Image.new("RGB", (160, 64), (255, 255, 255)).save(img)

            ann_path = tmp_dir / "gemini_only.json"
            ann_path.write_text(
                json.dumps([
                    {
                        "image_id": "img_1",
                        "document_id": "rx_g",
                        "duplicate_cluster_id": "c_g",
                        "proposed_split": "train",
                        "image_path": str(img),
                        "language": "en",
                        "script": "Latin",
                        "text_style": "handwritten",
                        "annotation_status": "gemini_draft_unverified",
                        "review_status": "pending",
                        "gemini_draft_text": "Tab Paracetamol 500mg BD",
                        "transcription": "Tab Paracetamol 500mg BD",
                    }
                ]),
                encoding="utf-8",
            )
            qc = validate_annotations_file(ann_path, min_verified_required=1, verify_images_on_disk=True)
            self.assertEqual(qc["verified_count"], 0)
            self.assertFalse(qc["ready_for_supervised_training"])
            res = train_trocr(ann_path, "microsoft/trocr-small-handwritten", tmp_dir / "ckpt", min_verified_required=1)
            self.assertEqual(res["status"], "blocked_insufficient_verified_data")

    def test_13_dosage_and_frequency_metrics_and_multiline_onnx(self) -> None:
        ev = evaluate_predictions([
            {
                "document_id": "d_med",
                "ground_truth": "Tab Augmentin 625mg 1-0-1 x 5 days",
                "prediction": "Tab Augmentin 625mg 1-0-1 x 5 days",
            }
        ])
        self.assertEqual(ev["dosage_recognition"]["f1"], 1.0)
        self.assertEqual(ev["frequency_recognition"]["f1"], 1.0)

        enc_path = REPO_ROOT / "ml" / "ocr" / "models" / "trocr_encoder.onnx"
        dec_path = REPO_ROOT / "ml" / "ocr" / "models" / "trocr_decoder.onnx"
        if not (enc_path.is_file() and dec_path.is_file()):
            self.skipTest("Exported ONNX artifacts absent")

        runner = OnnxTrOCRRunner(enc_path, dec_path, "microsoft/trocr-small-handwritten")
        page = Image.new("RGB", (480, 200), (255, 255, 255))
        draw = ImageDraw.Draw(page)
        draw.text((24, 30), "Rx Tab Napa 500mg", fill=(20, 20, 20))
        draw.text((24, 110), "Sig 1 tab TDS x 5d", fill=(20, 20, 20))
        doc = runner.recognize_prescription(page, max_lines=4, max_new_tokens=10)
        self.assertEqual(doc["backend"], "onnxruntime_full_encoder_decoder")
        self.assertTrue(doc["review_required"])
        self.assertGreaterEqual(len(doc["lines"]), 1)


if __name__ == "__main__":
    unittest.main()
