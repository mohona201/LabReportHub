#!/usr/bin/env python3
"""
Fine-Tuning Pipeline for Specialized Handwritten Prescription OCR (TrOCR).

Architecture choice:
  - Default pretrained checkpoint: microsoft/trocr-small-handwritten (~62M params, ViT/DeiT encoder + RoBERTa decoder)
  - Larger GPU option: microsoft/trocr-base-handwritten
  Why selected over training CRNN/Transformer from scratch:
    Dataset 1 has at most 121 unique prescription images (85 train / 18 val / 18 test clusters).
    Training a vision-language sequence recognizer from scratch on <100 prescriptions would severely overfit;
    transfer learning from handwritten English TrOCR weights leverages pretrained cursive stroke representations.

Critical Safety Rule:
  - Strictly refuses to train unless verified ground-truth pairs exist (annotation_status == 'verified').
  - Never uses unverified OCR pseudo-labels as ground truth.
  - Verifies zero duplicate_cluster_id leakage across train/val/test splits.
  - Augmentations run dynamically in-memory only and are never counted as extra real samples.
"""

from __future__ import annotations

import argparse
import io
import json
import math
import os
import platform
import random
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import jiwer
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.pipeline import normalize_image_for_ocr, preprocess_prescription_image  # noqa: E402

DEFAULT_VERIFIED = REPO_ROOT / "ml" / "ocr" / "data" / "annotations" / "annotations_verified.json"
DEFAULT_ANNOTATIONS = REPO_ROOT / "ml" / "ocr" / "data" / "annotations" / "annotations_template.json"
DEFAULT_OUTPUT_DIR = REPO_ROOT / "ml" / "ocr" / "checkpoints" / "trocr-prescription"


def apply_realistic_handwriting_augmentation(img: Image.Image, rng: random.Random) -> Image.Image:
    """
    Applies mild photometric and geometric perturbations reflecting smartphone clinic photos
    without inverting, cropping out glyphs, or changing textual semantics.
    """
    out = img.convert("RGB")

    # 1. Small rotation (-3.5 to +3.5 deg) with white paper fill
    angle = rng.uniform(-3.5, 3.5)
    out = out.rotate(angle, resample=Image.Resampling.BILINEAR, fillcolor=(245, 242, 236))

    # 2. Brightness & contrast variation
    out = ImageEnhance.Brightness(out).enhance(rng.uniform(0.84, 1.15))
    out = ImageEnhance.Contrast(out).enhance(rng.uniform(0.86, 1.22))

    # 3. Uneven lighting / subtle paper shadow gradient
    arr = np.asarray(out, dtype=np.float32)
    h, w, _ = arr.shape
    if h > 8 and w > 8 and rng.random() < 0.7:
        direction = rng.choice(["x", "y"])
        strength = rng.uniform(0.76, 0.96)
        if direction == "x":
            grad = np.linspace(strength, 1.0, w, dtype=np.float32)[None, :, None]
        else:
            grad = np.linspace(strength, 1.0, h, dtype=np.float32)[:, None, None]
        if rng.random() < 0.5:
            grad = grad[:, ::-1, :] if direction == "x" else grad[::-1, :, :]
        arr = np.clip(arr * grad, 0.0, 255.0)

    # 4. Mild Gaussian sensor noise
    if rng.random() < 0.5:
        sigma = rng.uniform(2.0, 7.0)
        noise = np.random.default_rng(rng.randint(0, 1_000_000)).normal(0.0, sigma, size=arr.shape).astype(np.float32)
        arr = np.clip(arr + noise, 0.0, 255.0)

    out = Image.fromarray(arr.astype(np.uint8), mode="RGB")

    # 5. Mild blur or JPEG re-compression simulation
    if rng.random() < 0.35:
        out = out.filter(ImageFilter.GaussianBlur(radius=rng.uniform(0.3, 0.8)))
    if rng.random() < 0.4:
        buf = io.BytesIO()
        out.save(buf, format="JPEG", quality=rng.randint(55, 85))
        buf.seek(0)
        with Image.open(buf) as recomp:
            out = recomp.convert("RGB")

    return out


def load_verified_records(annotations_path: Path) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    if not annotations_path.exists():
        raise FileNotFoundError(f"Annotations file missing: {annotations_path}")

    raw_rows = json.loads(annotations_path.read_text(encoding="utf-8"))
    status_counts: dict[str, int] = {}
    verified: list[dict[str, Any]] = []

    for row in raw_rows:
        st = row.get("annotation_status", "unverified")
        rev = row.get("review_status", "pending")
        status_counts[st] = status_counts.get(st, 0) + 1
        text = str(row.get("transcription") or "").strip()
        if st == "verified" and rev != "rejected" and text:
            verified.append(row)

    # Leakage verification across grouped clusters
    split_clusters: dict[str, set[str]] = {"train": set(), "val": set(), "test": set()}
    for row in verified:
        sp = row.get("proposed_split", "train")
        cid = row.get("duplicate_cluster_id") or row.get("document_id")
        if sp in split_clusters and cid:
            split_clusters[sp].add(cid)

    overlap_tv = split_clusters["train"] & split_clusters["val"]
    overlap_tt = split_clusters["train"] & split_clusters["test"]
    overlap_vt = split_clusters["val"] & split_clusters["test"]
    if overlap_tv or overlap_tt or overlap_vt:
        raise ValueError(
            f"Grouped split leakage detected! Overlapping clusters: tv={overlap_tv}, tt={overlap_tt}, vt={overlap_vt}"
        )

    summary = {
        "total_records": len(raw_rows),
        "status_counts": status_counts,
        "verified_count": len(verified),
        "verified_split_counts": {
            sp: sum(1 for r in verified if r.get("proposed_split") == sp) for sp in ("train", "val", "test")
        },
    }
    return verified, summary


def build_torch_datasets(verified_rows: list[dict[str, Any]], processor: Any, seed: int = 42) -> tuple[Any, Any]:
    import torch  # noqa: WPS433
    from torch.utils.data import Dataset  # noqa: WPS433

    class PrescriptionLineDataset(Dataset):
        def __init__(self, rows: list[dict[str, Any]], augment: bool, max_target_len: int = 128) -> None:
            self.rows = rows
            self.augment = augment
            self.max_target_len = max_target_len
            self.rng = random.Random(seed)

        def __len__(self) -> int:
            return len(self.rows)

        def __getitem__(self, idx: int) -> dict[str, torch.Tensor]:
            row = self.rows[idx]
            img_rel = row.get("processed_image_path") or row["image_path"]
            img_path = Path(img_rel)
            if not img_path.is_absolute():
                img_path = REPO_ROOT / img_path
            img = preprocess_prescription_image(normalize_image_for_ocr(img_path, max_edge=1600))
            if self.augment:
                img = apply_realistic_handwriting_augmentation(img, self.rng)

            pixel_values = processor(images=img, return_tensors="pt").pixel_values.squeeze(0)
            labels = processor.tokenizer(
                row["transcription"],
                padding="max_length",
                max_length=self.max_target_len,
                truncation=True,
                return_tensors="pt",
            ).input_ids.squeeze(0)

            pad_id = processor.tokenizer.pad_token_id
            labels[labels == pad_id] = -100
            return {"pixel_values": pixel_values, "labels": labels}

    train_rows = [r for r in verified_rows if r.get("proposed_split", "train") == "train"]
    val_rows = [r for r in verified_rows if r.get("proposed_split") == "val"]
    return PrescriptionLineDataset(train_rows, augment=True), PrescriptionLineDataset(val_rows, augment=False)


def inspect_hardware_profile() -> dict[str, Any]:
    import ctypes
    import shutil
    import torch  # noqa: WPS433

    cuda = torch.cuda.is_available()
    mps = bool(getattr(torch.backends, "mps", None) and torch.backends.mps.is_available())
    mem = ctypes.c_ulonglong(0)
    ram_gb = None
    try:
        ctypes.windll.kernel32.GetPhysicallyInstalledSystemMemory(ctypes.byref(mem))
        if mem.value > 0:
            ram_gb = round(mem.value / (1024 * 1024), 2)
    except Exception:
        ram_gb = None
    disk_free_gb = round(shutil.disk_usage(REPO_ROOT).free / (1024 ** 3), 2)
    return {
        "python_version": platform.python_version(),
        "torch_version": torch.__version__,
        "cuda_available": cuda,
        "mps_available": mps,
        "device_name": torch.cuda.get_device_name(0) if cuda else f"CPU ({os.cpu_count()} logical cores)",
        "cpu_count": os.cpu_count(),
        "system_ram_gb": ram_gb,
        "disk_free_gb": disk_free_gb,
    }


def evaluate_validation_split(model: Any, val_loader: Any, processor: Any, device: Any) -> dict[str, float]:
    import torch  # noqa: WPS433

    model.eval()
    val_losses: list[float] = []
    refs: list[str] = []
    hyps: list[str] = []

    with torch.no_grad():
        for batch in val_loader:
            pixel_values = batch["pixel_values"].to(device)
            labels = batch["labels"].to(device)
            outputs = model(pixel_values=pixel_values, labels=labels)
            val_losses.append(float(outputs.loss.item()))

            gen_ids = model.generate(pixel_values, max_new_tokens=64)
            decoded = processor.batch_decode(gen_ids, skip_special_tokens=True)

            pad_id = processor.tokenizer.pad_token_id
            for lbl_row, hyp in zip(batch["labels"], decoded):
                clean_lbl = lbl_row.clone()
                clean_lbl[clean_lbl == -100] = pad_id
                ref_text = " ".join(processor.tokenizer.decode(clean_lbl, skip_special_tokens=True).split())
                hyp_text = " ".join((hyp or "").split())
                if ref_text:
                    refs.append(ref_text)
                    hyps.append(hyp_text)

    avg_loss = float(np.mean(val_losses)) if val_losses else math.nan
    val_cer = float(jiwer.cer(refs, hyps)) if refs else 1.0
    val_wer = float(jiwer.wer(refs, hyps)) if refs else 1.0
    return {
        "val_loss": round(avg_loss, 5),
        "val_cer": round(val_cer, 4),
        "val_wer": round(val_wer, 4),
    }


def check_overfitting_signal(history: list[dict[str, Any]], gap_threshold: float = 0.65) -> dict[str, Any]:
    if not history:
        return {"overfitting_detected": False, "generalization_gap": 0.0}
    last = history[-1]
    gap = round(float(last.get("val_loss", 0.0) - last.get("train_loss", 0.0)), 4)
    diverging = len(history) >= 3 and (history[-1]["val_loss"] > history[-2]["val_loss"] > history[-3]["val_loss"]) and (history[-1]["train_loss"] < history[-3]["train_loss"])
    return {
        "overfitting_detected": bool(gap > gap_threshold or diverging),
        "generalization_gap": gap,
        "consecutive_val_loss_rise": diverging,
    }


def train_trocr(
    annotations_path: Path,
    model_name: str,
    output_dir: Path,
    epochs: int = 8,
    batch_size: int = 2,
    gradient_accumulation_steps: int = 2,
    lr: float = 3e-5,
    min_verified_required: int = 30,
    min_train_required: int = 1,
    min_val_required: int = 1,
    freeze_encoder: bool = False,
    patience: int = 3,
    seed: int = 42,
) -> dict[str, Any]:
    hardware = inspect_hardware_profile()
    verified_rows, summary = load_verified_records(annotations_path)
    split_counts = summary.get("verified_split_counts", {})
    tr_cnt = int(split_counts.get("train", 0))
    va_cnt = int(split_counts.get("val", 0))

    if len(verified_rows) < min_verified_required or tr_cnt < min_train_required or va_cnt < min_val_required:
        return {
            "status": "blocked_insufficient_verified_data",
            "hardware": hardware,
            "verified_count": len(verified_rows),
            "min_verified_required": min_verified_required,
            "min_train_required": min_train_required,
            "min_val_required": min_val_required,
            "summary": summary,
            "message": (
                f"Cannot run supervised fine-tuning: verified_count={len(verified_rows)} "
                f"(train={tr_cnt}, val={va_cnt}, test={split_counts.get('test', 0)}); requires >= {min_verified_required} total "
                f"with train>={min_train_required} and val>={min_val_required}. Complete human verification at http://127.0.0.1:8092/ first."
            ),
        }

    import torch  # noqa: WPS433
    import tracemalloc
    from torch.utils.data import DataLoader  # noqa: WPS433
    from transformers import TrOCRProcessor, VisionEncoderDecoderModel, get_cosine_schedule_with_warmup  # noqa: WPS433

    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)
    device = torch.device("cuda" if torch.cuda.is_available() else ("mps" if hardware.get("mps_available") else "cpu"))

    processor = TrOCRProcessor.from_pretrained(model_name)
    model = VisionEncoderDecoderModel.from_pretrained(model_name)
    model.config.decoder_start_token_id = processor.tokenizer.cls_token_id
    model.config.pad_token_id = processor.tokenizer.pad_token_id
    model.config.vocab_size = model.config.decoder.vocab_size
    if freeze_encoder:
        for param in model.encoder.parameters():
            param.requires_grad = False
    model.to(device)

    train_ds, val_ds = build_torch_datasets(verified_rows, processor, seed=seed)
    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False)

    # Pretrained Epoch-0 baseline metrics strictly on validation set (never test set!)
    baseline_val = evaluate_validation_split(model, val_loader, processor, device)

    trainable_params = [p for p in model.parameters() if p.requires_grad]
    optimizer = torch.optim.AdamW(trainable_params, lr=lr, weight_decay=0.01)
    accum = max(1, int(gradient_accumulation_steps))
    total_steps = max(1, math.ceil(len(train_loader) / accum) * epochs)
    scheduler = get_cosine_schedule_with_warmup(optimizer, num_warmup_steps=max(1, total_steps // 10), num_training_steps=total_steps)

    output_dir.mkdir(parents=True, exist_ok=True)
    best_val_cer = baseline_val["val_cer"]
    best_val_loss = baseline_val["val_loss"]
    best_epoch = 0
    no_improve_epochs = 0
    history: list[dict[str, Any]] = []
    t_start = time.perf_counter()
    tracemalloc.start()

    for epoch in range(1, epochs + 1):
        ep_t0 = time.perf_counter()
        model.train()
        train_losses: list[float] = []
        optimizer.zero_grad()
        for step_idx, batch in enumerate(train_loader, start=1):
            pixel_values = batch["pixel_values"].to(device)
            labels = batch["labels"].to(device)
            outputs = model(pixel_values=pixel_values, labels=labels)
            raw_loss = outputs.loss
            train_losses.append(float(raw_loss.item()))
            (raw_loss / accum).backward()
            if (step_idx % accum == 0) or (step_idx == len(train_loader)):
                torch.nn.utils.clip_grad_norm_(trainable_params, max_norm=1.0)
                optimizer.step()
                scheduler.step()
                optimizer.zero_grad()

        val_metrics = evaluate_validation_split(model, val_loader, processor, device)
        avg_train = float(np.mean(train_losses)) if train_losses else math.nan
        epoch_log = {
            "epoch": epoch,
            "train_loss": round(avg_train, 5),
            **val_metrics,
            "epoch_sec": round(time.perf_counter() - ep_t0, 2),
        }
        history.append(epoch_log)

        # Save periodic epoch snapshot & history incrementally for safe CPU resume/audit
        latest_dir = output_dir / "latest"
        model.save_pretrained(latest_dir)
        processor.save_pretrained(latest_dir)

        improved = (val_metrics["val_cer"] < best_val_cer - 1e-4) or (
            abs(val_metrics["val_cer"] - best_val_cer) <= 1e-4 and val_metrics["val_loss"] < best_val_loss
        )
        if improved:
            best_val_cer = val_metrics["val_cer"]
            best_val_loss = val_metrics["val_loss"]
            best_epoch = epoch
            no_improve_epochs = 0
            best_dir = output_dir / "best"
            model.save_pretrained(best_dir)
            processor.save_pretrained(best_dir)
        else:
            no_improve_epochs += 1

        (output_dir / "training_history.json").write_text(
            json.dumps({"status": "in_progress", "epoch": epoch, "history": history}, indent=2),
            encoding="utf-8",
        )
        if no_improve_epochs >= patience:
            break

    _, peak_py_bytes = tracemalloc.get_traced_memory()
    tracemalloc.stop()
    overfit_info = check_overfitting_signal(history)
    duration_s = round(time.perf_counter() - t_start, 2)
    run_report = {
        "status": "completed",
        "model_base": model_name,
        "hardware": hardware,
        "device": str(device),
        "seed": seed,
        "freeze_encoder": freeze_encoder,
        "trainable_parameter_count": sum(p.numel() for p in trainable_params),
        "epochs_completed": len(history),
        "early_stopping_patience": patience,
        "stopped_early": no_improve_epochs >= patience,
        "batch_size": batch_size,
        "gradient_accumulation_steps": accum,
        "learning_rate": lr,
        "real_train_samples": len(train_ds),
        "real_val_samples": len(val_ds),
        "epoch_0_pretrained_val_baseline": baseline_val,
        "best_epoch": best_epoch,
        "best_val_cer": round(best_val_cer, 4),
        "best_val_loss": round(best_val_loss, 5),
        "overfitting_diagnostics": overfit_info,
        "peak_traced_py_mb": round(peak_py_bytes / (1024 * 1024), 2),
        "training_duration_sec": duration_s,
        "history": history,
        "best_checkpoint_dir": str(output_dir / "best"),
    }
    (output_dir / "training_history.json").write_text(json.dumps(run_report, indent=2), encoding="utf-8")
    return run_report


def main() -> int:
    parser = argparse.ArgumentParser(description="Fine-tune handwritten prescription TrOCR model on verified pairs.")
    parser.add_argument("--annotations", type=Path, default=None)
    parser.add_argument("--model", type=str, default="microsoft/trocr-small-handwritten")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--batch-size", type=int, default=2)
    parser.add_argument("--gradient-accumulation-steps", type=int, default=2)
    parser.add_argument("--lr", type=float, default=3e-5)
    parser.add_argument("--min-verified", type=int, default=30)
    parser.add_argument("--min-train", type=int, default=1)
    parser.add_argument("--min-val", type=int, default=1)
    parser.add_argument("--freeze-encoder", action="store_true")
    parser.add_argument("--patience", type=int, default=3)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    ann_path = args.annotations or (DEFAULT_VERIFIED if DEFAULT_VERIFIED.exists() else DEFAULT_ANNOTATIONS)
    result = train_trocr(
        annotations_path=ann_path,
        model_name=args.model,
        output_dir=args.output_dir,
        epochs=args.epochs,
        batch_size=args.batch_size,
        gradient_accumulation_steps=args.gradient_accumulation_steps,
        lr=args.lr,
        min_verified_required=args.min_verified,
        min_train_required=args.min_train,
        min_val_required=args.min_val,
        freeze_encoder=args.freeze_encoder,
        patience=args.patience,
        seed=args.seed,
    )
    print(json.dumps(result, indent=2))
    return 0 if result["status"] == "completed" else 2


if __name__ == "__main__":
    sys.exit(main())
