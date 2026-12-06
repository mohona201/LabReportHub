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

    def test_14_external_manifests_zero_cross_split_leakage(self) -> None:
        rx_path = REPO_ROOT / "ml" / "ocr" / "data" / "external" / "manifests" / "rxhandbd_manifest.json"
        bi_path = REPO_ROOT / "ml" / "ocr" / "data" / "external" / "manifests" / "bilingual_prescriptions_manifest.json"
        if not (rx_path.is_file() and bi_path.is_file()):
            self.skipTest("External Mendeley manifests not prepared")

        rx = json.loads(rx_path.read_text(encoding="utf-8"))
        self.assertEqual(rx["summary"]["sha256_cross_split_overlaps"], 0)
        self.assertEqual(rx["summary"]["train_val_cluster_overlaps"], 0)
        self.assertEqual(rx["summary"]["test_count"], 1115)

        by_split_shas = {"train": set(), "val": set(), "test": set()}
        for r in rx["records"]:
            by_split_shas[r["split"]].add(r["sha256"])
        self.assertFalse(by_split_shas["train"] & by_split_shas["val"])
        self.assertFalse(by_split_shas["train"] & by_split_shas["test"])
        self.assertFalse(by_split_shas["val"] & by_split_shas["test"])

        bi = json.loads(bi_path.read_text(encoding="utf-8"))
        self.assertEqual(bi["summary"]["sha256_cross_split_overlaps"], 0)
        self.assertEqual(bi["summary"]["cluster_cross_split_overlaps"], 0)
        self.assertGreater(len(bi["summary"]["quarantined_stems"]), 0)
        # Ensure UTF-8 Bangla descriptions preserve real Unicode characters cleanly
        has_bangla = any("\u0980" <= ch <= "\u09ff" for r in bi["records"][:25] for ch in r.get("description_bangla", ""))
        self.assertTrue(has_bangla)

    def test_15_word_preprocess_and_adaptive_detector(self) -> None:
        from ml.ocr.inference.word_preprocess import (  # noqa: WPS433
            detect_prescription_word_boxes,
            normalize_word_for_crnn,
            normalize_word_for_trocr,
            segment_line_into_words,
        )

        blank = Image.new("RGB", (300, 120), (255, 255, 255))
        norm = normalize_word_for_trocr(blank)
        self.assertEqual(norm.size, (384, 384))
        crnn_arr = normalize_word_for_crnn(blank)
        self.assertEqual(crnn_arr.shape, (1, 64, 256))

        sheet = Image.new("RGB", (800, 600), (255, 255, 255))
        draw = ImageDraw.Draw(sheet)
        draw.line([(20, 90), (780, 90)], fill=(40, 40, 40), width=2)
        draw.text((80, 160), "Dexter 500mg", fill=(20, 20, 20))
        draw.text((80, 240), "Montair 10mg", fill=(20, 20, 20))
        boxes = detect_prescription_word_boxes(sheet, max_boxes=20)
        self.assertGreaterEqual(len(boxes), 2)
        words = segment_line_into_words(sheet.crop((60, 145, 320, 195)))
        self.assertGreaterEqual(len(words), 1)

    def test_16_crnn_ctc_vocab_and_onnx_runner(self) -> None:
        from ml.ocr.inference.crnn_model import CtcVocab  # noqa: WPS433
        from ml.ocr.inference.onnx_runner import OnnxCrnnRunner  # noqa: WPS433

        vocab = CtcVocab()
        self.assertEqual(vocab.blank_idx, 0)
        self.assertEqual(vocab.encode("Napa 500")[:4], [vocab.char_to_idx[c] for c in "Napa"])

        crnn_onnx = REPO_ROOT / "ml" / "ocr" / "models" / "onnx" / "crnn_ctc" / "crnn_ctc.onnx"
        vocab_json = REPO_ROOT / "ml" / "ocr" / "models" / "onnx" / "crnn_ctc" / "vocab.json"
        if not (crnn_onnx.is_file() and vocab_json.is_file()):
            self.skipTest("Trained CRNN ONNX artifacts absent")

        runner = OnnxCrnnRunner(crnn_onnx, vocab_json)
        sample_img = Image.new("RGB", (240, 80), (255, 255, 255))
        ImageDraw.Draw(sample_img).text((30, 25), "Dexter", fill=(10, 10, 10))
        out = runner.recognize(sample_img)
        self.assertIn("text", out)
        self.assertIn("latency_ms", out)

    def test_17_finetuned_trocr_onnx_and_server_safety(self) -> None:
        from ml.ocr.inference.server import get_pipeline, verify_supabase_bearer  # noqa: WPS433

        self.assertIsNone(verify_supabase_bearer(None))
        self.assertIsNone(verify_supabase_bearer("InvalidToken"))

        enc_path = REPO_ROOT / "ml" / "ocr" / "models" / "onnx" / "trocr" / "encoder_model.onnx"
        dec_path = REPO_ROOT / "ml" / "ocr" / "models" / "onnx" / "trocr" / "decoder_model.onnx"
        if not (enc_path.is_file() and dec_path.is_file()):
            self.skipTest("Fine-tuned TrOCR ONNX artifacts absent")

        runner = OnnxTrOCRRunner(enc_path, dec_path, enc_path.parent, lexicon_terms=["DEXTER", "MONTAIR"])
        page = Image.new("RGB", (600, 480), (255, 255, 255))
        ImageDraw.Draw(page).text((80, 140), "Dexter", fill=(15, 15, 15))
        doc = runner.recognize_prescription(page, max_lines=4, max_new_tokens=16)
        self.assertTrue(doc["review_required"])
        self.assertEqual(doc["backend"], "onnxruntime_full_encoder_decoder")
        self.assertIsNotNone(get_pipeline())


if __name__ == "__main__":
    unittest.main()
