#!/usr/bin/env python3
"""
Train Compact CNN + BiLSTM + CTC word OCR model (`RxHandCRNN`) end-to-end on RxHandBD.

Strict rules:
  - Uses ONLY `train` (`3,963`) and cluster-disjoint `val` (`500`) from `rxhandbd_manifest.json`.
  - Official `Test_Set` (`1,115`) is never touched during training, normalization, or early stopping.
  - Supports `--resume` from `last_checkpoint.pt` and saves complete training logs + best weights.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import random
import sys
import time
from pathlib import Path
from typing import Any

import jiwer
import numpy as np
import torch
import torch.nn as nn
from PIL import Image, ImageEnhance, ImageFilter
from torch.utils.data import DataLoader, Dataset

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.crnn_model import CtcVocab, RxHandCRNN
from ml.ocr.inference.word_preprocess import normalize_word_for_crnn


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def augment_crnn_image(img: Image.Image, rng: random.Random) -> Image.Image:
    out = img
    if rng.random() < 0.7:
        out = out.rotate(rng.uniform(-4.5, 4.5), resample=Image.Resampling.BILINEAR, fillcolor=(255, 255, 255))
    if rng.random() < 0.55:
        out = ImageEnhance.Contrast(out).enhance(rng.uniform(0.80, 1.35))
    if rng.random() < 0.40:
        out = ImageEnhance.Brightness(out).enhance(rng.uniform(0.88, 1.15))
    if rng.random() < 0.30:
        out = out.filter(ImageFilter.GaussianBlur(radius=rng.uniform(0.2, 0.75)))
    return out


class CrnnWordDataset(Dataset):
    def __init__(
        self,
        records: list[dict[str, Any]],
        vocab: CtcVocab,
        augment: bool = False,
        seed: int = 42,
    ) -> None:
        self.records = records
        self.vocab = vocab
        self.augment = augment
        self.rng = random.Random(seed)

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, idx: int) -> tuple[torch.Tensor, torch.Tensor, str]:
        row = self.records[idx]
        with Image.open(REPO_ROOT / row["image_path"]) as im:
            rgb = im.convert("RGB")
        if self.augment:
            rgb = augment_crnn_image(rgb, self.rng)
        arr = normalize_word_for_crnn(rgb, target_w=256, target_h=64)
        encoded = torch.tensor(self.vocab.encode(row["transcription"]), dtype=torch.long)
        return torch.from_numpy(arr), encoded, row["transcription"]


def crnn_collate(batch: list[tuple[torch.Tensor, torch.Tensor, str]]) -> dict[str, Any]:
    imgs = torch.stack([b[0] for b in batch], dim=0)
    lengths = torch.tensor([len(b[1]) for b in batch], dtype=torch.long)
    targets = torch.cat([b[1] for b in batch], dim=0)
    texts = [b[2] for b in batch]
    return {"images": imgs, "targets": targets, "target_lengths": lengths, "texts": texts}


def evaluate_crnn(
    model: RxHandCRNN,
    loader: DataLoader,
    vocab: CtcVocab,
    ctc_loss: nn.CTCLoss,
) -> dict[str, Any]:
    model.eval()
    losses: list[float] = []
    refs: list[str] = []
    hyps: list[str] = []
    confs: list[float] = []
    with torch.no_grad():
        for batch in loader:
            imgs = batch["images"]
            targets = batch["targets"]
            tgt_lens = batch["target_lengths"]
            logits = model(imgs)  # (T=64, B, C)
            in_lens = torch.full((imgs.shape[0],), logits.shape[0], dtype=torch.long)
            loss = ctc_loss(logits.log_softmax(dim=2), targets, in_lens, tgt_lens)
            losses.append(float(loss.item()))
            decoded = vocab.decode_logits_greedy(logits.cpu().numpy())
            for r, (h, conf) in zip(batch["texts"], decoded):
                refs.append(r)
                hyps.append(h)
                confs.append(conf)

    n = max(1, len(refs))
    exact = sum(1 for r, h in zip(refs, hyps) if r == h) / n
    ci = sum(1 for r, h in zip(refs, hyps) if r.lower() == h.lower()) / n
    cer = float(jiwer.cer(refs, hyps)) if refs else 1.0
    wer = float(jiwer.wer(refs, hyps)) if refs else 1.0
    return {
        "val_loss": round(float(np.mean(losses)), 5),
        "val_cer": round(cer, 4),
        "val_wer": round(wer, 4),
        "val_exact_acc": round(exact, 4),
        "val_ci_acc": round(ci, 4),
        "mean_confidence": round(float(np.mean(confs)) if confs else 0.0, 4),
        "sample_predictions": [{"ref": r, "pred": h} for r, h in list(zip(refs, hyps))[:10]],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Train RxHandCRNN CTC word model on RxHandBD")
    parser.add_argument("--manifest", default="ml/ocr/data/external/manifests/rxhandbd_manifest.json")
    parser.add_argument("--output-dir", default="ml/ocr/checkpoints/word_recognition/crnn_ctc")
    parser.add_argument("--epochs", type=int, default=18)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=1.5e-3)
    parser.add_argument("--patience", type=int, default=6)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--threads", type=int, default=12)
    parser.add_argument("--resume", action="store_true")
    args = parser.parse_args()

    torch.set_num_threads(args.threads)
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)

    manifest_path = REPO_ROOT / args.manifest
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    train_records = [r for r in manifest["records"] if r["split"] == "train"]
    val_records = [r for r in manifest["records"] if r["split"] == "val"]

    vocab = CtcVocab(manifest["summary"]["charset"])
    out_dir = REPO_ROOT / args.output_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    vocab.save(out_dir / "vocab.json")

    train_ds = CrnnWordDataset(train_records, vocab, augment=True, seed=args.seed)
    val_ds = CrnnWordDataset(val_records, vocab, augment=False, seed=args.seed)
    train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True, collate_fn=crnn_collate)
    val_loader = DataLoader(val_ds, batch_size=args.batch_size, shuffle=False, collate_fn=crnn_collate)

    model = RxHandCRNN(num_classes=vocab.num_classes)
    ctc_loss = nn.CTCLoss(blank=vocab.blank_idx, zero_infinity=True)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.OneCycleLR(
        optimizer,
        max_lr=args.lr,
        epochs=args.epochs,
        steps_per_epoch=max(1, len(train_loader)),
        pct_start=0.15,
    )

    history: list[dict[str, Any]] = []
    start_epoch = 1
    best_val_cer = 1.0
    best_val_loss = float("inf")
    best_epoch = 0
    no_improve = 0

    last_ckpt = out_dir / "last_checkpoint.pt"
    if args.resume and last_ckpt.exists():
        state = torch.load(last_ckpt, map_location="cpu", weights_only=False)
        model.load_state_dict(state["model_state_dict"])
        optimizer.load_state_dict(state["optimizer_state_dict"])
        scheduler.load_state_dict(state["scheduler_state_dict"])
        start_epoch = int(state["epoch"]) + 1
        best_val_cer = float(state["best_val_cer"])
        best_val_loss = float(state["best_val_loss"])
        best_epoch = int(state["best_epoch"])
        if (out_dir / "training_history.json").exists():
            history = json.loads((out_dir / "training_history.json").read_text(encoding="utf-8"))
        print(f"Resumed RxHandCRNN from epoch {start_epoch - 1} (best_val_cer={best_val_cer})", flush=True)
    else:
        baseline = evaluate_crnn(model, val_loader, vocab, ctc_loss)
        history.append({"epoch": 0, "train_loss": None, **baseline, "generalization_gap": None, "epoch_seconds": 0.0})
        print(f"[CRNN Epoch 0 Baseline] val_loss={baseline['val_loss']} val_cer={baseline['val_cer']}", flush=True)

    param_count = sum(p.numel() for p in model.parameters())
    print(f"Training RxHandCRNN ({param_count:,} params) | train={len(train_records)} val={len(val_records)} epochs={args.epochs}", flush=True)

    for ep in range(start_epoch, args.epochs + 1):
        t0 = time.perf_counter()
        model.train()
        tr_losses: list[float] = []
        for batch in train_loader:
            optimizer.zero_grad()
            imgs = batch["images"]
            targets = batch["targets"]
            tgt_lens = batch["target_lengths"]
            logits = model(imgs)
            in_lens = torch.full((imgs.shape[0],), logits.shape[0], dtype=torch.long)
            loss = ctc_loss(logits.log_softmax(dim=2), targets, in_lens, tgt_lens)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 2.0)
            optimizer.step()
            scheduler.step()
            tr_losses.append(float(loss.item()))

        avg_tr = float(np.mean(tr_losses))
        val_res = evaluate_crnn(model, val_loader, vocab, ctc_loss)
        gap = round(val_res["val_loss"] - avg_tr, 4)
        rec = {
            "epoch": ep,
            "train_loss": round(avg_tr, 5),
            **val_res,
            "generalization_gap": gap,
            "lr": round(float(scheduler.get_last_lr()[0]), 7),
            "epoch_seconds": round(time.perf_counter() - t0, 2),
        }
        history.append(rec)
        print(
            f"[CRNN Ep {ep}/{args.epochs}] tr_loss={rec['train_loss']} val_loss={rec['val_loss']} "
            f"val_cer={rec['val_cer']} exact={rec['val_exact_acc']} ({rec['epoch_seconds']}s)",
            flush=True,
        )

        improved = val_res["val_cer"] < best_val_cer or (
            math.isclose(val_res["val_cer"], best_val_cer) and val_res["val_loss"] < best_val_loss
        )
        if improved:
            best_val_cer = val_res["val_cer"]
            best_val_loss = val_res["val_loss"]
            best_epoch = ep
            no_improve = 0
            torch.save(
                {
                    "epoch": ep,
                    "model_state_dict": model.state_dict(),
                    "vocab": vocab.to_dict(),
                    "val_cer": best_val_cer,
                    "val_exact_acc": val_res["val_exact_acc"],
                },
                out_dir / "best.pt",
            )
        else:
            no_improve += 1

        torch.save(
            {
                "epoch": ep,
                "model_state_dict": model.state_dict(),
                "optimizer_state_dict": optimizer.state_dict(),
                "scheduler_state_dict": scheduler.state_dict(),
                "best_epoch": best_epoch,
                "best_val_cer": best_val_cer,
                "best_val_loss": best_val_loss,
            },
            last_ckpt,
        )
        (out_dir / "training_history.json").write_text(json.dumps(history, indent=2), encoding="utf-8")
        if no_improve >= args.patience:
            print(f"Early stopping CRNN after {ep} epochs (no improvement for {args.patience} epochs).", flush=True)
            break

    summary = {
        "architecture": "RxHandCRNN (CNN + 2-Layer BiLSTM + CTC)",
        "parameters": param_count,
        "manifest_path": str(args.manifest),
        "manifest_sha256": file_sha256(manifest_path),
        "seed": args.seed,
        "train_count": len(train_records),
        "val_count": len(val_records),
        "best_epoch": best_epoch,
        "best_val_cer": best_val_cer,
        "best_val_loss": best_val_loss,
        "best_checkpoint": str((out_dir / "best.pt").relative_to(REPO_ROOT)).replace("\\", "/"),
    }
    (out_dir / "run_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("=== CRNN TRAINING COMPLETE ===")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
