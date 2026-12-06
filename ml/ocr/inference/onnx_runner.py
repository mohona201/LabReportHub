"""
End-to-End ONNX Encoder-Decoder Inference Runner for TrOCR Prescription OCR.

Executes BOTH visual encoder AND autoregressive text decoder via onnxruntime.InferenceSession
so full recognition (image -> tokens -> text) works independently of PyTorch at inference time.
"""

from __future__ import annotations

import time
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image


class OnnxTrOCRRunner:
    """Complete Encoder + Autoregressive Decoder ONNX Runtime pipeline for TrOCR."""

    def __init__(
        self,
        encoder_onnx: str | Path,
        decoder_onnx: str | Path,
        processor_dir_or_name: str | Path = "microsoft/trocr-small-handwritten",
        decoder_start_token_id: int = 2,
        eos_token_id: int = 2,
        pad_token_id: int = 1,
    ) -> None:
        import onnxruntime as ort  # noqa: WPS433
        from transformers import TrOCRProcessor  # noqa: WPS433

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 4
        self.encoder_sess = ort.InferenceSession(str(encoder_onnx), sess_options=opts, providers=["CPUExecutionProvider"])
        self.decoder_sess = ort.InferenceSession(str(decoder_onnx), sess_options=opts, providers=["CPUExecutionProvider"])
        self.processor = TrOCRProcessor.from_pretrained(str(processor_dir_or_name))
        self.decoder_start_token_id = decoder_start_token_id
        self.eos_token_id = eos_token_id
        self.pad_token_id = pad_token_id

    def recognize(self, image: Image.Image, max_new_tokens: int = 40) -> dict[str, Any]:
        t0 = time.perf_counter()
        pixel_values = self.processor(images=image.convert("RGB"), return_tensors="np").pixel_values.astype(np.float32)

        enc_in_name = self.encoder_sess.get_inputs()[0].name
        encoder_hidden_states = self.encoder_sess.run(None, {enc_in_name: pixel_values})[0]

        generated = np.array([[self.decoder_start_token_id]], dtype=np.int64)
        token_probs: list[float] = []

        dec_inputs_meta = [inp.name for inp in self.decoder_sess.get_inputs()]
        for _ in range(max_new_tokens):
            feed = {
                dec_inputs_meta[0]: generated,
                dec_inputs_meta[1]: encoder_hidden_states,
            }
            logits = self.decoder_sess.run(None, feed)[0]
            next_logits = logits[0, -1, :]
            # Softmax probability for greedy token confidence
            exp = np.exp(next_logits - np.max(next_logits))
            probs = exp / np.sum(exp)
            next_id = int(np.argmax(next_logits))
            token_probs.append(float(probs[next_id]))
            generated = np.concatenate([generated, np.array([[next_id]], dtype=np.int64)], axis=1)
            if next_id == self.eos_token_id:
                break

        text = self.processor.tokenizer.decode(generated[0], skip_special_tokens=True).strip()
        confidence = float(np.exp(np.mean(np.log(np.clip(token_probs, 1e-6, 1.0))))) if (token_probs and text) else 0.0
        latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return {
            "text": text,
            "confidence": round(confidence, 4),
            "token_count": int(generated.shape[1]),
            "latency_ms": latency_ms,
        }

    def recognize_prescription(
        self,
        image_input: str | Path | Image.Image,
        max_lines: int = 16,
        confidence_threshold: float = 0.65,
        max_new_tokens: int = 40,
    ) -> dict[str, Any]:
        """Full-document multi-line prescription recognition using end-to-end ONNX Runtime."""
        from ml.ocr.inference.pipeline import (  # noqa: WPS433
            LOW_CONFIDENCE_BANNER,
            assess_prescription_quality,
            normalize_image_for_ocr,
            preprocess_prescription_image,
            segment_text_lines,
        )

        t0 = time.perf_counter()
        rgb = normalize_image_for_ocr(image_input)
        quality = assess_prescription_quality(rgb)
        pre = preprocess_prescription_image(rgb)
        segments = segment_text_lines(pre, max_lines=max_lines)

        lines_out: list[dict[str, Any]] = []
        for seg in segments:
            rec = self.recognize(seg["image"], max_new_tokens=max_new_tokens)
            low_conf = rec["confidence"] < confidence_threshold or not rec["text"]
            lines_out.append({
                "line_index": seg["line_index"],
                "text": rec["text"],
                "confidence": rec["confidence"],
                "bbox": seg["bbox"],
                "low_confidence": low_conf,
                "token_count": rec["token_count"],
                "latency_ms": rec["latency_ms"],
            })

        non_empty = [ln for ln in lines_out if ln["text"]]
        avg_conf = round(float(np.mean([ln["confidence"] for ln in non_empty])), 4) if non_empty else 0.0
        review_required = avg_conf < confidence_threshold or not non_empty or any(ln["low_confidence"] for ln in non_empty)
        warnings = list(quality["warnings"])
        if review_required:
            warnings.insert(0, LOW_CONFIDENCE_BANNER)

        return {
            "backend": "onnxruntime_full_encoder_decoder",
            "raw_text": "\n".join(ln["text"] for ln in non_empty),
            "lines": lines_out,
            "average_confidence": avg_conf,
            "processing_status": "needs_review" if review_required else "ok",
            "review_required": True,
            "low_confidence_banner": LOW_CONFIDENCE_BANNER if review_required else None,
            "quality": quality,
            "warnings": warnings,
            "latency_ms": round((time.perf_counter() - t0) * 1000.0, 2),
        }
