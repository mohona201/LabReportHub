#!/usr/bin/env python3
"""
Model Size, ONNX Export Feasibility & Latency Benchmark Tool for Prescription OCR.

Inspects a HuggingFace TrOCR checkpoint, measures encoder/decoder footprint and ONNX export size
(without bundling large binary weights into public/ or Vercel frontend unless verified feasible).
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

import torch
from PIL import Image
from transformers import TrOCRProcessor, VisionEncoderDecoderModel

REPO_ROOT = Path(__file__).resolve().parents[3]
MODELS_DIR = REPO_ROOT / "ml" / "ocr" / "models"


def benchmark_and_export(
    model_name_or_path: str = "microsoft/trocr-small-handwritten",
    export_encoder_onnx: bool = True,
) -> dict[str, Any]:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    processor = TrOCRProcessor.from_pretrained(model_name_or_path)
    model = VisionEncoderDecoderModel.from_pretrained(model_name_or_path)
    model.eval()

    total_params = sum(p.numel() for p in model.parameters())
    fp32_bytes = total_params * 4
    sample_img = Image.new("RGB", (384, 384), (255, 255, 255))
    pixel_values = processor(images=sample_img, return_tensors="pt").pixel_values

    # Single-line CPU inference latency
    with torch.no_grad():
        t0 = time.perf_counter()
        _ = model.generate(pixel_values, max_new_tokens=32)
        cpu_line_latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    encoder_onnx_path = MODELS_DIR / "trocr_encoder.onnx"
    encoder_onnx_mb = None
    onnx_status = "skipped"

    if export_encoder_onnx:
        try:
            with torch.no_grad():
                torch.onnx.export(
                    model.encoder,
                    (pixel_values,),
                    str(encoder_onnx_path),
                    input_names=["pixel_values"],
                    output_names=["last_hidden_state"],
                    dynamic_axes={"pixel_values": {0: "batch"}, "last_hidden_state": {0: "batch"}},
                    opset_version=17,
                )
            size_bytes = encoder_onnx_path.stat().st_size
            data_file = encoder_onnx_path.with_suffix(".onnx.data")
            if data_file.exists():
                size_bytes += data_file.stat().st_size
            encoder_onnx_mb = round(size_bytes / (1024 * 1024), 2)
            onnx_status = "exported_encoder"
        except Exception as exc:  # noqa: BLE001
            onnx_status = f"export_failed: {exc}"

    est_full_fp32_mb = round(fp32_bytes / (1024 * 1024), 2)
    est_int8_mb = round(total_params / (1024 * 1024), 2)
    browser_practical = est_int8_mb <= 35.0

    return {
        "model": model_name_or_path,
        "total_parameters": total_params,
        "estimated_fp32_size_mb": est_full_fp32_mb,
        "estimated_int8_size_mb": est_int8_mb,
        "single_line_cpu_latency_ms": cpu_line_latency_ms,
        "estimated_10line_prescription_cpu_ms": round(cpu_line_latency_ms * 10, 2),
        "onnx_export_status": onnx_status,
        "encoder_onnx_size_mb": encoder_onnx_mb,
        "browser_wasm_practical": browser_practical,
        "deployment_recommendation": (
            "Suitable for browser ONNX Runtime Web"
            if browser_practical
            else (
                "Full encoder-decoder transformer (~{0} MB INT8, ~{1} MB FP32) is too heavy for synchronous mobile Vercel/browser cold download. "
                "Keep Tesseract WASM in-browser as default zero-egress path and deploy fine-tuned TrOCR on an authenticated GPU/CPU microservice."
            ).format(est_int8_mb, est_full_fp32_mb)
        ),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark & analyze ONNX export for TrOCR.")
    parser.add_argument("--model", type=str, default="microsoft/trocr-small-handwritten")
    parser.add_argument("--no-onnx", action="store_true")
    args = parser.parse_args()

    res = benchmark_and_export(args.model, export_encoder_onnx=not args.no_onnx)
    print(json.dumps(res, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
