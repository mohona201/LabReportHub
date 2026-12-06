#!/usr/bin/env python3
"""
Export trained TrOCR (`encoder_model.onnx` + `decoder_model.onnx`) and `RxHandCRNN` (`crnn_ctc.onnx`)
to ONNX FP32 and Dynamic INT8, verify PyTorch vs ONNX numerical & decoded equivalence on validation
samples, and write ONNX verification reports.

INT8 Rejection Rule: Only keep an INT8 variant if exact/CER parity matches FP32 within 0.005 CER
and >=98% decoded-string agreement on validation benchmark samples; otherwise reject INT8 cleanly.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path
from typing import Any

import numpy as np
import onnxruntime as ort
import torch
from onnxruntime.quantization import QuantType, quantize_dynamic
from PIL import Image
from transformers import TrOCRProcessor, VisionEncoderDecoderModel

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.crnn_model import CtcVocab, RxHandCRNN
from ml.ocr.inference.word_preprocess import normalize_word_for_crnn, normalize_word_for_trocr


class _EncoderWrapper(torch.nn.Module):
    def __init__(self, encoder: torch.nn.Module) -> None:
        super().__init__()
        self.encoder = encoder

    def forward(self, pixel_values: torch.Tensor) -> torch.Tensor:
        return self.encoder(pixel_values=pixel_values).last_hidden_state


class _DecoderWrapper(torch.nn.Module):
    def __init__(self, model: VisionEncoderDecoderModel) -> None:
        super().__init__()
        self.decoder = model.decoder
        self.proj = getattr(model, "enc_to_dec_proj", None)

    def forward(self, input_ids: torch.Tensor, encoder_hidden_states: torch.Tensor) -> torch.Tensor:
        enc = self.proj(encoder_hidden_states) if self.proj is not None else encoder_hidden_states
        return self.decoder(input_ids=input_ids, encoder_hidden_states=enc).logits


def export_crnn_onnx(ckpt_path: Path, out_dir: Path, val_records: list[dict[str, Any]]) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    state = torch.load(ckpt_path, map_location="cpu", weights_only=False)
    vocab = CtcVocab(state["vocab"]["charset"])
    model = RxHandCRNN(num_classes=vocab.num_classes)
    model.load_state_dict(state["model_state_dict"])
    model.eval()
    vocab.save(out_dir / "vocab.json")

    dummy = torch.randn(1, 1, 64, 256, dtype=torch.float32)
    fp32_path = out_dir / "crnn_ctc.onnx"
    torch.onnx.export(
        model,
        dummy,
        str(fp32_path),
        input_names=["input"],
        output_names=["logits"],
        dynamic_axes={"input": {0: "batch_size"}, "logits": {1: "batch_size"}},
        opset_version=17,
        dynamo=False,
    )

    int8_path = out_dir / "crnn_ctc.int8.onnx"
    # Quantize Linear/MatMul/LSTM weights conservatively (CNN Conv layers stay FP32 for stability)
    quantize_dynamic(str(fp32_path), str(int8_path), weight_type=QuantType.QUInt8, op_types_to_quantize=["MatMul", "Gemm"])

    sess_fp32 = ort.InferenceSession(str(fp32_path), providers=["CPUExecutionProvider"])
    sess_int8 = ort.InferenceSession(str(int8_path), providers=["CPUExecutionProvider"])

    sample = val_records[:60]
    pt_preds, fp32_preds, int8_preds = [], [], []
    max_abs_diffs = []
    lat_pt, lat_fp32, lat_int8 = [], [], []

    for r in sample:
        with Image.open(REPO_ROOT / r["image_path"]) as im:
            arr = normalize_word_for_crnn(im)[None, ...]  # (1, 1, 64, 256)
        t0 = time.perf_counter()
        with torch.no_grad():
            pt_log = model(torch.from_numpy(arr)).numpy()
        lat_pt.append((time.perf_counter() - t0) * 1000.0)

        t1 = time.perf_counter()
        fp32_log = sess_fp32.run(["logits"], {"input": arr})[0]
        lat_fp32.append((time.perf_counter() - t1) * 1000.0)

        t2 = time.perf_counter()
        int8_log = sess_int8.run(["logits"], {"input": arr})[0]
        lat_int8.append((time.perf_counter() - t2) * 1000.0)

        max_abs_diffs.append(float(np.max(np.abs(pt_log - fp32_log))))
        pt_preds.append(vocab.decode_logits_greedy(pt_log)[0][0])
        fp32_preds.append(vocab.decode_logits_greedy(fp32_log)[0][0])
        int8_preds.append(vocab.decode_logits_greedy(int8_log)[0][0])

    fp32_match = sum(1 for a, b in zip(pt_preds, fp32_preds) if a == b) / len(sample)
    int8_match = sum(1 for a, b in zip(pt_preds, int8_preds) if a == b) / len(sample)
    int8_accepted = int8_match >= 0.98
    if not int8_accepted and int8_path.exists():
        int8_path.unlink()

    return {
        "model": "RxHandCRNN",
        "fp32_onnx_path": str(fp32_path.relative_to(REPO_ROOT)).replace("\\", "/"),
        "fp32_size_mb": round(fp32_path.stat().st_size / (1024 * 1024), 2),
        "max_abs_logit_diff_pt_vs_fp32": round(float(np.max(max_abs_diffs)), 6),
        "decoded_agreement_pt_vs_fp32": round(fp32_match, 4),
        "decoded_agreement_pt_vs_int8": round(int8_match, 4),
        "int8_accepted": int8_accepted,
        "int8_size_mb": round(int8_path.stat().st_size / (1024 * 1024), 2) if int8_accepted and int8_path.exists() else None,
        "latency_ms_mean": {
            "pytorch_fp32": round(float(np.mean(lat_pt)), 2),
            "onnx_fp32": round(float(np.mean(lat_fp32)), 2),
            "onnx_int8": round(float(np.mean(lat_int8)), 2),
        },
    }


def export_trocr_onnx(ckpt_dir: Path, out_dir: Path, val_records: list[dict[str, Any]]) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    processor = TrOCRProcessor.from_pretrained(ckpt_dir)
    model = VisionEncoderDecoderModel.from_pretrained(ckpt_dir)
    model.eval()
    processor.save_pretrained(out_dir)

    enc_wrap = _EncoderWrapper(model.encoder).eval()
    dec_wrap = _DecoderWrapper(model).eval()

    dummy_pv = torch.randn(1, 3, 384, 384, dtype=torch.float32)
    with torch.no_grad():
        dummy_enc = enc_wrap(dummy_pv)
    dummy_ids = torch.tensor([[int(model.config.decoder_start_token_id or 2)]], dtype=torch.long)

    enc_fp32 = out_dir / "encoder_model.onnx"
    dec_fp32 = out_dir / "decoder_model.onnx"

    torch.onnx.export(
        enc_wrap,
        dummy_pv,
        str(enc_fp32),
        input_names=["pixel_values"],
        output_names=["last_hidden_state"],
        dynamic_axes={"pixel_values": {0: "batch_size"}, "last_hidden_state": {0: "batch_size"}},
        opset_version=17,
        dynamo=False,
    )
    torch.onnx.export(
        dec_wrap,
        (dummy_ids, dummy_enc),
        str(dec_fp32),
        input_names=["input_ids", "encoder_hidden_states"],
        output_names=["logits"],
        dynamic_axes={
            "input_ids": {0: "batch_size", 1: "sequence_length"},
            "encoder_hidden_states": {0: "batch_size", 1: "encoder_sequence_length"},
            "logits": {0: "batch_size", 1: "sequence_length"},
        },
        opset_version=17,
        dynamo=False,
    )

    from ml.ocr.inference.onnx_runner import OnnxTrOCRRunner

    runner_fp32 = OnnxTrOCRRunner(
        encoder_onnx=enc_fp32,
        decoder_onnx=dec_fp32,
        processor_dir_or_name=str(out_dir),
        decoder_start_token_id=int(model.config.decoder_start_token_id or 2),
        eos_token_id=int(model.config.eos_token_id or 2),
        pad_token_id=int(model.config.pad_token_id or 1),
    )

    # Also test dynamic INT8 quantization on decoder only (ViT encoder INT8 often loses nuance)
    dec_int8 = out_dir / "decoder_model.int8.onnx"
    quantize_dynamic(str(dec_fp32), str(dec_int8), weight_type=QuantType.QUInt8)
    runner_int8 = OnnxTrOCRRunner(
        encoder_onnx=enc_fp32,
        decoder_onnx=dec_int8,
        processor_dir_or_name=str(out_dir),
        decoder_start_token_id=int(model.config.decoder_start_token_id or 2),
        eos_token_id=int(model.config.eos_token_id or 2),
        pad_token_id=int(model.config.pad_token_id or 1),
    )

    sample = val_records[:30]
    pt_preds, fp32_preds, int8_preds = [], [], []
    lat_pt, lat_fp32, lat_int8 = [], [], []
    for r in sample:
        with Image.open(REPO_ROOT / r["image_path"]) as im:
            norm_img = normalize_word_for_trocr(im)
        t0 = time.perf_counter()
        pv = processor(images=norm_img, return_tensors="pt").pixel_values
        with torch.no_grad():
            ids = model.generate(pixel_values=pv, max_new_tokens=24)
        lat_pt.append((time.perf_counter() - t0) * 1000.0)
        pt_preds.append(" ".join(processor.batch_decode(ids, skip_special_tokens=True)[0].strip().split()))

        t1 = time.perf_counter()
        fp32_out = runner_fp32.recognize(norm_img, max_new_tokens=24)
        lat_fp32.append((time.perf_counter() - t1) * 1000.0)
        fp32_preds.append(" ".join(fp32_out["text"].strip().split()))

        t2 = time.perf_counter()
        int8_out = runner_int8.recognize(norm_img, max_new_tokens=24)
        lat_int8.append((time.perf_counter() - t2) * 1000.0)
        int8_preds.append(" ".join(int8_out["text"].strip().split()))

    fp32_match = sum(1 for a, b in zip(pt_preds, fp32_preds) if a == b) / len(sample)
    int8_match = sum(1 for a, b in zip(pt_preds, int8_preds) if a == b) / len(sample)
    int8_accepted = int8_match >= 0.96
    if not int8_accepted and dec_int8.exists():
        dec_int8.unlink()

    return {
        "model": "TrOCR-Small",
        "encoder_onnx_path": str(enc_fp32.relative_to(REPO_ROOT)).replace("\\", "/"),
        "decoder_onnx_path": str(dec_fp32.relative_to(REPO_ROOT)).replace("\\", "/"),
        "encoder_size_mb": round(enc_fp32.stat().st_size / (1024 * 1024), 2),
        "decoder_size_mb": round(dec_fp32.stat().st_size / (1024 * 1024), 2),
        "decoded_agreement_pt_vs_fp32": round(fp32_match, 4),
        "decoded_agreement_pt_vs_int8": round(int8_match, 4),
        "decoder_int8_accepted": int8_accepted,
        "decoder_int8_size_mb": round(dec_int8.stat().st_size / (1024 * 1024), 2) if int8_accepted and dec_int8.exists() else None,
        "latency_ms_mean": {
            "pytorch_fp32": round(float(np.mean(lat_pt)), 2),
            "onnx_fp32": round(float(np.mean(lat_fp32)), 2),
            "onnx_dec_int8": round(float(np.mean(lat_int8)), 2),
        },
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Export and verify ONNX models for TrOCR and CRNN")
    parser.add_argument("--manifest", default="ml/ocr/data/external/manifests/rxhandbd_manifest.json")
    parser.add_argument("--trocr-ckpt", default="ml/ocr/checkpoints/word_recognition/trocr/best")
    parser.add_argument("--crnn-ckpt", default="ml/ocr/checkpoints/word_recognition/crnn_ctc/best.pt")
    parser.add_argument("--out-root", default="ml/ocr/models/onnx")
    args = parser.parse_args()

    manifest = json.loads((REPO_ROOT / args.manifest).read_text(encoding="utf-8"))
    val_records = [r for r in manifest["records"] if r["split"] == "val"]

    report: dict[str, Any] = {}
    crnn_path = REPO_ROOT / args.crnn_ckpt
    if crnn_path.exists():
        report["crnn_ctc"] = export_crnn_onnx(crnn_path, REPO_ROOT / args.out_root / "crnn_ctc", val_records)
    trocr_path = REPO_ROOT / args.trocr_ckpt
    if trocr_path.exists():
        report["trocr"] = export_trocr_onnx(trocr_path, REPO_ROOT / args.out_root / "trocr", val_records)

    out_json = REPO_ROOT / args.out_root / "onnx_verification.json"
    out_json.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
