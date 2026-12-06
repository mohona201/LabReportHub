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
