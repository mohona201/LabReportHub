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
import random
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.pipeline import normalize_image_for_ocr, preprocess_prescription_image  # noqa: E402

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
        status_counts[st] = status_counts.get(st, 0) + 1
        text = str(row.get("transcription") or "").strip()
        if st == "verified" and text:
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


def train_trocr(
    annotations_path: Path,
    model_name: str,
    output_dir: Path,
    epochs: int = 8,
    batch_size: int = 4,
    lr: float = 3e-5,
    min_verified_required: int = 30,
    seed: int = 42,
) -> dict[str, Any]:
    verified_rows, summary = load_verified_records(annotations_path)
    if len(verified_rows) < min_verified_required:
        return {
            "status": "blocked_insufficient_verified_data",
            "verified_count": len(verified_rows),
            "min_verified_required": min_verified_required,
            "summary": summary,
            "message": (
                f"Cannot run supervised fine-tuning: only {len(verified_rows)} verified transcriptions exist "
                f"(minimum {min_verified_required} verified documents required; full dataset target is 121 unique clusters). "
                "Complete human verification using ml/ocr/data/annotations/annotator.html first."
            ),
        }

    import torch  # noqa: WPS433
    from torch.utils.data import DataLoader  # noqa: WPS433
    from transformers import TrOCRProcessor, VisionEncoderDecoderModel, get_cosine_schedule_with_warmup  # noqa: WPS433

    torch.manual_seed(seed)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

    processor = TrOCRProcessor.from_pretrained(model_name)
    model = VisionEncoderDecoderModel.from_pretrained(model_name)
    model.config.decoder_start_token_id = processor.tokenizer.cls_token_id
    model.config.pad_token_id = processor.tokenizer.pad_token_id
    model.config.vocab_size = model.config.decoder.vocab_size
    model.to(device)

    train_ds, val_ds = build_torch_datasets(verified_rows, processor, seed=seed)
    if len(train_ds) == 0 or len(val_ds) == 0:
        raise ValueError(f"Verified records must cover both train ({len(train_ds)}) and val ({len(val_ds)}) splits.")

    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False)

    optimizer = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=0.01)
    total_steps = max(1, len(train_loader) * epochs)
    scheduler = get_cosine_schedule_with_warmup(optimizer, num_warmup_steps=max(1, total_steps // 10), num_training_steps=total_steps)

    output_dir.mkdir(parents=True, exist_ok=True)
    best_val_loss = math.inf
    history: list[dict[str, Any]] = []
    t_start = time.perf_counter()

    for epoch in range(1, epochs + 1):
        model.train()
        train_losses: list[float] = []
        for batch in train_loader:
            optimizer.zero_grad()
            pixel_values = batch["pixel_values"].to(device)
            labels = batch["labels"].to(device)
            outputs = model(pixel_values=pixel_values, labels=labels)
            loss = outputs.loss
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
            optimizer.step()
            scheduler.step()
            train_losses.append(float(loss.item()))

        model.eval()
        val_losses: list[float] = []
        with torch.no_grad():
            for batch in val_loader:
                pixel_values = batch["pixel_values"].to(device)
                labels = batch["labels"].to(device)
                outputs = model(pixel_values=pixel_values, labels=labels)
                val_losses.append(float(outputs.loss.item()))

        avg_train = float(np.mean(train_losses)) if train_losses else math.nan
        avg_val = float(np.mean(val_losses)) if val_losses else math.nan
        epoch_log = {"epoch": epoch, "train_loss": round(avg_train, 5), "val_loss": round(avg_val, 5)}
        history.append(epoch_log)

        if avg_val < best_val_loss:
            best_val_loss = avg_val
            best_dir = output_dir / "best"
            model.save_pretrained(best_dir)
            processor.save_pretrained(best_dir)

    duration_s = round(time.perf_counter() - t_start, 2)
    run_report = {
        "status": "completed",
        "model_base": model_name,
        "device": str(device),
        "epochs": epochs,
        "batch_size": batch_size,
        "learning_rate": lr,
        "real_train_samples": len(train_ds),
        "real_val_samples": len(val_ds),
        "best_val_loss": round(best_val_loss, 5),
        "training_duration_sec": duration_s,
        "history": history,
        "best_checkpoint_dir": str(output_dir / "best"),
    }
    (output_dir / "training_history.json").write_text(json.dumps(run_report, indent=2), encoding="utf-8")
    return run_report


def main() -> int:
    parser = argparse.ArgumentParser(description="Fine-tune handwritten prescription TrOCR model on verified pairs.")
    parser.add_argument("--annotations", type=Path, default=DEFAULT_ANNOTATIONS)
    parser.add_argument("--model", type=str, default="microsoft/trocr-small-handwritten")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_OUTPUT_DIR)
    parser.add_argument("--epochs", type=int, default=8)
    parser.add_argument("--batch-size", type=int, default=4)
    parser.add_argument("--lr", type=float, default=3e-5)
    parser.add_argument("--min-verified", type=int, default=30)
    args = parser.parse_args()

    result = train_trocr(
        annotations_path=args.annotations,
        model_name=args.model,
        output_dir=args.output_dir,
        epochs=args.epochs,
        batch_size=args.batch_size,
        lr=args.lr,
        min_verified_required=args.min_verified,
    )
    print(json.dumps(result, indent=2))
    return 0 if result["status"] == "completed" else 2


if __name__ == "__main__":
    sys.exit(main())
