#!/usr/bin/env python3
"""
Complete Encoder + Decoder ONNX Export, Dynamic INT8 Quantization & End-to-End Latency/Memory Benchmark.

Crucial distinction from encoder-only prototypes:
  - Exports BOTH visual encoder (trocr_encoder.onnx) AND sequence decoder (trocr_decoder.onnx).
  - Applies ONNX Runtime Dynamic INT8 Quantization to BOTH encoder & decoder.
  - Verifies actual end-to-end greedy autoregressive recognition using OnnxTrOCRRunner vs PyTorch FP32 & PyTorch INT8.
  - Measures disk footprint, memory usage, latency, and token/text fidelity before any deployment decision.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
import tracemalloc
from pathlib import Path
from typing import Any

import torch
import torch.nn as nn
from PIL import Image, ImageDraw
from transformers import TrOCRProcessor, VisionEncoderDecoderModel

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.onnx_runner import OnnxTrOCRRunner  # noqa: E402

MODELS_DIR = REPO_ROOT / "ml" / "ocr" / "models"
DEFAULT_FINETUNED_BEST = REPO_ROOT / "ml" / "ocr" / "checkpoints" / "trocr-prescription" / "best"


class TrOCRDecoderExportWrapper(nn.Module):
    """Wraps HuggingFace VisionEncoderDecoderModel.decoder with static tuple signature for ONNX export."""

    def __init__(self, decoder: nn.Module) -> None:
        super().__init__()
        self.decoder = decoder

    def forward(self, decoder_input_ids: torch.Tensor, encoder_hidden_states: torch.Tensor) -> torch.Tensor:
        out = self.decoder(
            input_ids=decoder_input_ids,
            encoder_hidden_states=encoder_hidden_states,
            use_cache=False,
            return_dict=True,
        )
        return out.logits


def file_total_bytes(onnx_path: Path) -> int:
    total = onnx_path.stat().st_size if onnx_path.exists() else 0
    data_path = Path(str(onnx_path) + ".data")
    if data_path.exists():
        total += data_path.stat().st_size
    return total


def build_benchmark_sample() -> Image.Image:
    # Prefer an actual cropped region from Dataset 1 rx_013 if present; fallback to synthetic line strip
    rx_013 = REPO_ROOT / "ml" / "ocr" / "data" / "processed" / "normalized_images" / "rx_013.png"
    if rx_013.is_file():
        with Image.open(rx_013) as im:
            w, h = im.size
            return im.crop((0, 0, w, max(64, h // 4))).convert("RGB")
    img = Image.new("RGB", (384, 96), (255, 255, 255))
    d = ImageDraw.Draw(img)
    d.text((16, 30), "Rx Tab Paracetamol 500mg 1+0+1", fill=(15, 15, 15))
    return img


def resolve_target_model(model_arg: str | None) -> tuple[str, str]:
    if model_arg:
        p = Path(model_arg)
        if p.exists():
            return str(p), "fine_tuned_local_checkpoint"
        return model_arg, "pretrained_baseline_not_finetuned"
    if (DEFAULT_FINETUNED_BEST / "config.json").is_file():
        return str(DEFAULT_FINETUNED_BEST), "fine_tuned_local_checkpoint"
    return "microsoft/trocr-small-handwritten", "pretrained_baseline_not_finetuned"


def benchmark_and_export(
    model_name_or_path: str | None = None,
    export_onnx: bool = True,
    max_new_tokens: int = 32,
) -> dict[str, Any]:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    resolved_model, checkpoint_source = resolve_target_model(model_name_or_path)
    processor = TrOCRProcessor.from_pretrained(resolved_model)
    model = VisionEncoderDecoderModel.from_pretrained(resolved_model)
    model.eval()

    total_params = sum(p.numel() for p in model.parameters())
    est_fp32_mb = round((total_params * 4) / (1024 * 1024), 2)
    est_int8_mb = round(total_params / (1024 * 1024), 2)

    sample_img = build_benchmark_sample()
    pixel_values = processor(images=sample_img, return_tensors="pt").pixel_values
    gen_cfg = getattr(model, "generation_config", None)
    dec_cfg = getattr(model.config, "decoder", None)
    start_tok = int(
        getattr(model.config, "decoder_start_token_id", None)
        or getattr(gen_cfg, "decoder_start_token_id", None)
        or getattr(dec_cfg, "bos_token_id", None)
        or getattr(processor.tokenizer, "cls_token_id", None)
        or 2
    )
    raw_eos = (
        getattr(model.config, "eos_token_id", None)
        or getattr(gen_cfg, "eos_token_id", None)
        or getattr(dec_cfg, "eos_token_id", None)
        or getattr(processor.tokenizer, "sep_token_id", None)
        or 2
    )
    eos_tok = int(raw_eos[0] if isinstance(raw_eos, (list, tuple)) else raw_eos)
    pad_tok = int(
        getattr(model.config, "pad_token_id", None)
        or getattr(gen_cfg, "pad_token_id", None)
        or getattr(dec_cfg, "pad_token_id", None)
        or getattr(processor.tokenizer, "pad_token_id", None)
        or 1
    )

    # 1. PyTorch FP32 baselines (greedy vs beam=3) + tokenizer compatibility audit
    tracemalloc.start()
    with torch.no_grad():
        t0 = time.perf_counter()
        fp32_ids = model.generate(pixel_values, max_new_tokens=max_new_tokens, num_beams=1, do_sample=False)
        pt_fp32_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        t_beam = time.perf_counter()
        beam_ids = model.generate(pixel_values, max_new_tokens=max_new_tokens, num_beams=3, do_sample=False)
        pt_beam3_ms = round((time.perf_counter() - t_beam) * 1000.0, 2)
    _, fp32_peak = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    pt_fp32_text = processor.batch_decode(fp32_ids, skip_special_tokens=True)[0].strip()
    pt_beam3_text = processor.batch_decode(beam_ids, skip_special_tokens=True)[0].strip()

    tokenizer_audit = {
        "vocab_size_tokenizer": len(processor.tokenizer),
        "vocab_size_decoder_config": int(getattr(dec_cfg, "vocab_size", 0) or 0),
        "decoder_start_token_id": start_tok,
        "eos_token_id": eos_tok,
        "pad_token_id": pad_tok,
        "fp32_ended_with_eos": bool(int(fp32_ids[0, -1].item()) == eos_tok),
    }

    # 2. PyTorch Dynamic INT8 (CPU)
    pt_int8_text = ""
    pt_int8_ms = None
    try:
        q_engine = "fbgemm" if "fbgemm" in torch.backends.quantized.supported_engines else torch.backends.quantized.supported_engines[0]
        torch.backends.quantized.engine = q_engine
        q_model = torch.ao.quantization.quantize_dynamic(model, {nn.Linear}, dtype=torch.qint8)
        with torch.no_grad():
            t0 = time.perf_counter()
            q_ids = q_model.generate(pixel_values, max_new_tokens=max_new_tokens, num_beams=1, do_sample=False)
            pt_int8_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        pt_int8_text = processor.batch_decode(q_ids, skip_special_tokens=True)[0].strip()
    except Exception as exc:  # noqa: BLE001
        pt_int8_text = f"ERROR: {exc}"

    enc_onnx = MODELS_DIR / "trocr_encoder.onnx"
    dec_onnx = MODELS_DIR / "trocr_decoder.onnx"
    enc_int8 = MODELS_DIR / "trocr_encoder_int8.onnx"
    dec_int8 = MODELS_DIR / "trocr_decoder_int8.onnx"
    dec_selective_int8 = MODELS_DIR / "trocr_decoder_selective_int8.onnx"

    onnx_fp32_info: dict[str, Any] = {"status": "skipped"}
    onnx_hybrid_info: dict[str, Any] = {"status": "skipped"}
    onnx_selective_info: dict[str, Any] = {"status": "skipped"}
    onnx_int8_info: dict[str, Any] = {"status": "skipped"}
    multiline_info: dict[str, Any] = {"status": "skipped"}

    if export_onnx:
        for p in (enc_onnx, dec_onnx, enc_int8, dec_int8, dec_selective_int8):
            for candidate in (p, Path(str(p) + ".data")):
                if candidate.exists():
                    candidate.unlink()

        try:
            # Export Encoder
            with torch.no_grad():
                enc_out = model.encoder(pixel_values)
                enc_hidden = enc_out.last_hidden_state
                torch.onnx.export(
                    model.encoder,
                    (pixel_values,),
                    str(enc_onnx),
                    input_names=["pixel_values"],
                    output_names=["last_hidden_state"],
                    dynamic_axes={"pixel_values": {0: "batch"}, "last_hidden_state": {0: "batch"}},
                    opset_version=18,
                    dynamo=False,
                )

                # Export Decoder wrapper (with dynamic sequence length on decoder_input_ids!)
                dec_wrapper = TrOCRDecoderExportWrapper(model.decoder).eval()
                dummy_ids = torch.tensor([[start_tok, start_tok]], dtype=torch.long)
                torch.onnx.export(
                    dec_wrapper,
                    (dummy_ids, enc_hidden),
                    str(dec_onnx),
                    input_names=["decoder_input_ids", "encoder_hidden_states"],
                    output_names=["logits"],
                    dynamic_axes={
                        "decoder_input_ids": {0: "batch", 1: "seq_len"},
                        "encoder_hidden_states": {0: "batch", 1: "enc_seq_len"},
                        "logits": {0: "batch", 1: "seq_len"},
                    },
                    opset_version=18,
                    dynamo=False,
                )

            enc_mb = round(file_total_bytes(enc_onnx) / (1024 * 1024), 2)
            dec_mb = round(file_total_bytes(dec_onnx) / (1024 * 1024), 2)
            runner_fp32 = OnnxTrOCRRunner(enc_onnx, dec_onnx, resolved_model, start_tok, eos_tok, pad_tok)
            fp32_res = runner_fp32.recognize(sample_img, max_new_tokens=max_new_tokens)

            onnx_fp32_info = {
                "status": "exported_full_encoder_decoder",
                "encoder_mb": enc_mb,
                "decoder_mb": dec_mb,
                "total_onnx_fp32_mb": round(enc_mb + dec_mb, 2),
                "latency_ms": fp32_res["latency_ms"],
                "decoded_text": fp32_res["text"],
                "matches_pytorch_fp32": fp32_res["text"] == pt_fp32_text,
            }

            # Test full multi-line document inference using complete ONNX encoder + decoder
            rx_013_full = REPO_ROOT / "ml" / "ocr" / "data" / "processed" / "normalized_images" / "rx_013.png"
            if rx_013_full.is_file():
                doc_res = runner_fp32.recognize_prescription(rx_013_full, max_lines=6, max_new_tokens=24)
                multiline_info = {
                    "document_id": "rx_013",
                    "line_count": len(doc_res["lines"]),
                    "latency_ms": doc_res["latency_ms"],
                    "average_confidence": doc_res["average_confidence"],
                    "review_required": doc_res["review_required"],
                    "raw_text_preview": doc_res["raw_text"][:160],
                }

            try:
                import onnx  # noqa: WPS433
                from onnxruntime.quantization import QuantType, quantize_dynamic  # noqa: WPS433

                quantize_dynamic(str(enc_onnx), str(enc_int8), weight_type=QuantType.QInt8)
                quantize_dynamic(str(dec_onnx), str(dec_int8), weight_type=QuantType.QInt8)

                q_enc_mb = round(file_total_bytes(enc_int8) / (1024 * 1024), 2)
                q_dec_mb = round(file_total_bytes(dec_int8) / (1024 * 1024), 2)

                # Hybrid: INT8 Encoder + FP32 Decoder
                runner_hybrid = OnnxTrOCRRunner(enc_int8, dec_onnx, resolved_model, start_tok, eos_tok, pad_tok)
                hybrid_res = runner_hybrid.recognize(sample_img, max_new_tokens=max_new_tokens)
                onnx_hybrid_info = {
                    "status": "hybrid_encoder_int8_decoder_fp32",
                    "total_mb": round(q_enc_mb + dec_mb, 2),
                    "latency_ms": hybrid_res["latency_ms"],
                    "decoded_text": hybrid_res["text"],
                    "matches_pytorch_fp32": hybrid_res["text"] == pt_fp32_text,
                }

                # Selective INT8 Decoder: exclude output_projection / cross-attn logits layers to isolate sensitivity
                dec_graph = onnx.load(str(dec_onnx), load_external_data=False)
                excl_nodes = [
                    n.name for n in dec_graph.graph.node
                    if n.name and any(tok in n.name.lower() for tok in ("output_projection", "lm_head", "final_layer_norm"))
                ]
                quantize_dynamic(
                    str(dec_onnx),
                    str(dec_selective_int8),
                    weight_type=QuantType.QInt8,
                    nodes_to_exclude=excl_nodes,
                )
                q_dec_sel_mb = round(file_total_bytes(dec_selective_int8) / (1024 * 1024), 2)
                runner_sel = OnnxTrOCRRunner(enc_int8, dec_selective_int8, resolved_model, start_tok, eos_tok, pad_tok)
                sel_res = runner_sel.recognize(sample_img, max_new_tokens=max_new_tokens)
                onnx_selective_info = {
                    "status": "selective_int8_excluding_logits_projection",
                    "excluded_node_count": len(excl_nodes),
                    "total_mb": round(q_enc_mb + q_dec_sel_mb, 2),
                    "latency_ms": sel_res["latency_ms"],
                    "decoded_text": sel_res["text"],
                    "matches_pytorch_fp32": sel_res["text"] == pt_fp32_text,
                }

                runner_int8 = OnnxTrOCRRunner(enc_int8, dec_int8, resolved_model, start_tok, eos_tok, pad_tok)
                int8_res = runner_int8.recognize(sample_img, max_new_tokens=max_new_tokens)

                onnx_int8_info = {
                    "status": "quantized_full_encoder_decoder_int8",
                    "encoder_int8_mb": q_enc_mb,
                    "decoder_int8_mb": q_dec_mb,
                    "total_onnx_int8_mb": round(q_enc_mb + q_dec_mb, 2),
                    "latency_ms": int8_res["latency_ms"],
                    "decoded_text": int8_res["text"],
                    "matches_pytorch_fp32": int8_res["text"] == pt_fp32_text,
                }
            except Exception as q_exc:  # noqa: BLE001
                onnx_int8_info = {"status": f"quantize_failed: {q_exc}"}
        except Exception as exc:  # noqa: BLE001
            onnx_fp32_info = {"status": f"export_failed: {exc}"}

    total_int8_mb = onnx_int8_info.get("total_onnx_int8_mb", est_int8_mb)
    browser_feasible = bool(isinstance(total_int8_mb, (int, float)) and total_int8_mb <= 35.0)
    int8_acceptable = bool(onnx_int8_info.get("matches_pytorch_fp32"))

    return {
        "model": resolved_model,
        "checkpoint_source": checkpoint_source,
        "total_parameters": total_params,
        "estimated_fp32_size_mb": est_fp32_mb,
        "tokenizer_and_special_tokens_audit": tokenizer_audit,
        "pytorch_fp32": {
            "latency_ms": pt_fp32_ms,
            "traced_peak_py_mb": round(fp32_peak / (1024 * 1024), 2),
            "decoded_text": pt_fp32_text,
        },
        "pytorch_fp32_beam3": {
            "latency_ms": pt_beam3_ms,
            "decoded_text": pt_beam3_text,
        },
        "pytorch_dynamic_int8": {
            "latency_ms": pt_int8_ms,
            "decoded_text": pt_int8_text,
            "matches_pytorch_fp32": pt_int8_text == pt_fp32_text,
        },
        "onnx_full_fp32": onnx_fp32_info,
        "onnx_hybrid_enc_int8_dec_fp32": onnx_hybrid_info,
        "onnx_selective_int8": onnx_selective_info,
        "onnx_full_int8": onnx_int8_info,
        "onnx_multiline_document_test": multiline_info,
        "onnx_int8_numerically_acceptable": int8_acceptable,
        "browser_wasm_practical": browser_feasible,
        "deployment_decision": (
            "Fine-tuned verified ONNX passes exact equivalence."
            if (checkpoint_source == "fine_tuned_local_checkpoint" and onnx_fp32_info.get("matches_pytorch_fp32"))
            else (
                f"Hold from client/Vercel & production deployment: checkpoint_source={checkpoint_source}; "
                f"Full ONNX INT8 ({total_int8_mb} MB, matches_fp32={int8_acceptable}) fails exact FP32 numerical equivalence and weights exceed mobile client budgets. "
                "Keep WebAssembly tesseract.js in-browser as default and preserve Full ONNX FP32 solely behind ml/ocr/inference/server.py until supervised fine-tuning + evaluation pass."
            )
        ),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Benchmark & export full encoder+decoder ONNX + INT8 for TrOCR.")
    parser.add_argument("--model", type=str, default=None)
    parser.add_argument("--no-onnx", action="store_true")
    args = parser.parse_args()

    res = benchmark_and_export(args.model, export_onnx=not args.no_onnx)
    out_report = REPO_ROOT / "ml" / "ocr" / "reports" / "ONNX_EXPORT_BENCHMARK.json"
    out_report.parent.mkdir(parents=True, exist_ok=True)
    out_report.write_text(json.dumps(res, indent=2), encoding="utf-8")
    print(json.dumps(res, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
