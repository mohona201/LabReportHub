#!/usr/bin/env python3
"""
Fine-tune TrOCR (`microsoft/trocr-small-handwritten`) on RxHandBD handwritten prescription words.

CPU-optimized two-phase workflow:
  1. Evaluate zero-shot pretrained baseline on clean cluster-disjoint validation set (500 words).
  2. Phase A (`decoder_warmup`): Cache deterministic ViT encoder visual hidden states once and
     train the full RoBERTa decoder + cross-attention + LM head cleanly for multiple epochs.
  3. Phase B (`joint_finetune`): Load the best Phase A checkpoint, unfreeze the top ViT encoder
     blocks (`layer.10`, `layer.11`, `layernorm`, `pooler`) + decoder, and fine-tune end-to-end
     with realistic handwriting augmentations and cosine LR schedule.

Strict rules:
  - Official `Test_Set` (`1,115` words) is NEVER touched during training, tuning, or checkpoint selection.
  - Checkpoints are resumable (`last_state.pt` + `best/`) with full metrics in `training_history.json`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import random
import sys
import time
from pathlib import Path
from typing import Any

import jiwer
import numpy as np
import torch
from PIL import Image, ImageEnhance, ImageFilter
from torch.utils.data import DataLoader, Dataset, TensorDataset
from transformers import TrOCRProcessor, VisionEncoderDecoderModel, get_cosine_schedule_with_warmup
from transformers.modeling_outputs import BaseModelOutput

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.word_preprocess import normalize_word_for_trocr


def file_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def apply_word_augmentation(img: Image.Image, rng: random.Random) -> Image.Image:
    out = img
    if rng.random() < 0.7:
        angle = rng.uniform(-4.0, 4.0)
        out = out.rotate(angle, resample=Image.Resampling.BILINEAR, fillcolor=(255, 255, 255))
    if rng.random() < 0.5:
        out = ImageEnhance.Contrast(out).enhance(rng.uniform(0.85, 1.25))
    if rng.random() < 0.35:
        out = ImageEnhance.Brightness(out).enhance(rng.uniform(0.90, 1.12))
    if rng.random() < 0.25:
        out = out.filter(ImageFilter.GaussianBlur(radius=rng.uniform(0.2, 0.7)))
    return out


class RxHandBDWordDataset(Dataset):
    def __init__(
        self,
        records: list[dict[str, Any]],
        processor: TrOCRProcessor,
        augment: bool = False,
        max_target_len: int = 24,
        seed: int = 42,
    ) -> None:
        self.records = records
        self.processor = processor
        self.augment = augment
        self.max_target_len = max_target_len
        self.rng = random.Random(seed)

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, idx: int) -> dict[str, Any]:
        row = self.records[idx]
        with Image.open(REPO_ROOT / row["image_path"]) as im:
            img = normalize_word_for_trocr(im)
        if self.augment:
            img = apply_word_augmentation(img, self.rng)
        pv = self.processor(images=img, return_tensors="pt").pixel_values.squeeze(0)
        lbl = self.processor.tokenizer(
            row["transcription"],
            padding="max_length",
            max_length=self.max_target_len,
            truncation=True,
            return_tensors="pt",
        ).input_ids.squeeze(0)
        pad_id = self.processor.tokenizer.pad_token_id
        lbl[lbl == pad_id] = -100
        return {"pixel_values": pv, "labels": lbl, "text": row["transcription"]}


def compute_word_metrics(refs: list[str], hyps: list[str]) -> dict[str, float]:
    n = max(1, len(refs))
    exact = sum(1 for r, h in zip(refs, hyps) if r == h) / n
    exact_ci = sum(1 for r, h in zip(refs, hyps) if r.lower() == h.lower()) / n
    cer = float(jiwer.cer(refs, hyps)) if refs else 1.0
    wer = float(jiwer.wer(refs, hyps)) if refs else 1.0
    return {
        "cer": round(cer, 4),
        "wer": round(wer, 4),
        "exact_accuracy": round(exact, 4),
        "case_insensitive_accuracy": round(exact_ci, 4),
    }


def evaluate_val(
    model: VisionEncoderDecoderModel,
    processor: TrOCRProcessor,
    val_records: list[dict[str, Any]],
    val_pixel_values: torch.Tensor,
    val_labels: torch.Tensor,
    val_enc_hidden: torch.Tensor | None = None,
    batch_size: int = 24,
    run_generate: bool = True,
) -> dict[str, Any]:
    model.eval()
    losses: list[float] = []
    hyps: list[str] = []
    refs = [r["transcription"] for r in val_records]
    n = len(val_records)

    with torch.no_grad():
        for start in range(0, n, batch_size):
            end = min(n, start + batch_size)
            lbl = val_labels[start:end]
            if val_enc_hidden is not None:
                enc_out = BaseModelOutput(last_hidden_state=val_enc_hidden[start:end])
                out = model(encoder_outputs=enc_out, labels=lbl)
                losses.append(float(out.loss.item()))
                if run_generate:
                    gen = model.generate(encoder_outputs=enc_out, max_new_tokens=24)
                    decoded = processor.batch_decode(gen, skip_special_tokens=True)
                    hyps.extend(" ".join(x.strip().split()) for x in decoded)
            else:
                pv = val_pixel_values[start:end]
                out = model(pixel_values=pv, labels=lbl)
                losses.append(float(out.loss.item()))
                if run_generate:
                    gen = model.generate(pixel_values=pv, max_new_tokens=24)
                    decoded = processor.batch_decode(gen, skip_special_tokens=True)
                    hyps.extend(" ".join(x.strip().split()) for x in decoded)

    result: dict[str, Any] = {"val_loss": round(float(np.mean(losses)), 5)}
    if run_generate:
        m = compute_word_metrics(refs, hyps)
        result.update(
            {
                "val_cer": m["cer"],
                "val_wer": m["wer"],
                "val_exact_acc": m["exact_accuracy"],
                "val_ci_acc": m["case_insensitive_accuracy"],
                "sample_predictions": [
                    {"ref": r, "pred": h} for r, h in list(zip(refs, hyps))[:10]
                ],
            }
        )
    return result


def encode_images_once(
    model: VisionEncoderDecoderModel,
    processor: TrOCRProcessor,
    records: list[dict[str, Any]],
    max_target_len: int = 24,
    batch_size: int = 24,
    split_name: str = "train",
) -> tuple[torch.Tensor, torch.Tensor, torch.Tensor]:
    model.eval()
    all_pv: list[torch.Tensor] = []
    all_lbl: list[torch.Tensor] = []
    all_enc: list[torch.Tensor] = []
    pad_id = processor.tokenizer.pad_token_id
    t0 = time.perf_counter()

    for start in range(0, len(records), batch_size):
        batch = records[start : start + batch_size]
        imgs = []
        texts = []
        for r in batch:
            with Image.open(REPO_ROOT / r["image_path"]) as im:
                imgs.append(normalize_word_for_trocr(im))
            texts.append(r["transcription"])
        pv = processor(images=imgs, return_tensors="pt").pixel_values
        lbl = processor.tokenizer(
            texts,
            padding="max_length",
            max_length=max_target_len,
            truncation=True,
            return_tensors="pt",
        ).input_ids
        lbl[lbl == pad_id] = -100
        with torch.no_grad():
            enc_hidden = model.encoder(pixel_values=pv).last_hidden_state
        all_pv.append(pv)
        all_lbl.append(lbl)
        all_enc.append(enc_hidden.to(torch.float32))
        if (start // batch_size + 1) % 40 == 0:
            print(f"[encode:{split_name}] {min(len(records), start + batch_size)}/{len(records)} elapsed={time.perf_counter()-t0:.1f}s", flush=True)

    return torch.cat(all_pv, dim=0), torch.cat(all_lbl, dim=0), torch.cat(all_enc, dim=0)


def main() -> None:
    parser = argparse.ArgumentParser(description="Train TrOCR on RxHandBD word crops")
    parser.add_argument("--manifest", default="ml/ocr/data/external/manifests/rxhandbd_manifest.json")
    parser.add_argument("--model-name", default="microsoft/trocr-small-handwritten")
    parser.add_argument("--output-dir", default="ml/ocr/checkpoints/word_recognition/trocr")
    parser.add_argument("--decoder-epochs", type=int, default=8)
    parser.add_argument("--joint-epochs", type=int, default=2)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--decoder-lr", type=float, default=6e-5)
    parser.add_argument("--joint-lr", type=float, default=2e-5)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--threads", type=int, default=12)
    parser.add_argument("--skip-joint", action="store_true")
    parser.add_argument("--resume-best", action="store_true")
    parser.add_argument("--init-from-dir", default="")
    parser.add_argument("--supplement-manifest", default="")
    args = parser.parse_args()

    torch.set_num_threads(args.threads)
    random.seed(args.seed)
    np.random.seed(args.seed)
    torch.manual_seed(args.seed)

    manifest_path = REPO_ROOT / args.manifest
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    train_records = [r for r in manifest["records"] if r["split"] == "train"]
    if args.supplement_manifest:
        supp = json.loads((REPO_ROOT / args.supplement_manifest).read_text(encoding="utf-8"))
        supp_train = [r for r in supp.get("records", []) if r.get("split", "train") == "train"]
        train_records.extend(supp_train)
    val_records = [r for r in manifest["records"] if r["split"] == "val"]

    out_dir = REPO_ROOT / args.output_dir
    out_dir.mkdir(parents=True, exist_ok=True)
    best_dir = out_dir / "best"
    last_dir = out_dir / "last"

    if args.init_from_dir:
        load_source = str(REPO_ROOT / args.init_from_dir)
    elif args.resume_best and best_dir.exists():
        load_source = str(best_dir)
    else:
        load_source = args.model_name
    processor = TrOCRProcessor.from_pretrained(load_source)
    model = VisionEncoderDecoderModel.from_pretrained(load_source)
    model.config.decoder_start_token_id = processor.tokenizer.cls_token_id
    model.config.pad_token_id = processor.tokenizer.pad_token_id
    model.config.eos_token_id = processor.tokenizer.sep_token_id
    model.config.vocab_size = model.config.decoder.vocab_size

    print(f"Loaded {load_source} | train={len(train_records)} | val={len(val_records)} | threads={args.threads}", flush=True)

    # Cache clean validation tensors + encoder features once
    val_pv, val_lbl, val_enc = encode_images_once(model, processor, val_records, split_name="val")
    baseline = evaluate_val(model, processor, val_records, val_pv, val_lbl, val_enc_hidden=val_enc, run_generate=True)
    print(f"[Baseline / Resume Checkpoint Eval] {json.dumps(baseline)}", flush=True)

    history_file = out_dir / "training_history.json"
    if args.resume_best and history_file.exists():
        history = json.loads(history_file.read_text(encoding="utf-8"))
        prev_with_cer = [h for h in history if h.get("val_cer") is not None]
        best_entry = min(prev_with_cer, key=lambda x: x["val_cer"]) if prev_with_cer else history[-1]
        best_val_cer = float(best_entry.get("val_cer", baseline["val_cer"]))
        best_val_loss = float(best_entry.get("val_loss", baseline["val_loss"]))
        best_epoch = int(best_entry.get("epoch", 0))
    else:
        history = [
            {
                "phase": "baseline_epoch_0",
                "epoch": 0,
                "train_loss": None,
                **baseline,
                "generalization_gap": None,
                "epoch_seconds": 0.0,
            }
        ]
        best_val_cer = baseline["val_cer"]
        best_val_loss = baseline["val_loss"]
        best_epoch = 0

    # --- Phase A: Cached-Encoder Decoder Adaptation ---
    if args.decoder_epochs > 0:
        _, tr_lbl, tr_enc = encode_images_once(model, processor, train_records, split_name="train")
        for p in model.encoder.parameters():
            p.requires_grad = False
        for p in model.decoder.parameters():
            p.requires_grad = True
        if hasattr(model, "enc_to_dec_proj") and model.enc_to_dec_proj is not None:
            for p in model.enc_to_dec_proj.parameters():
                p.requires_grad = True

        ds_cached = TensorDataset(tr_enc, tr_lbl)
        loader_cached = DataLoader(ds_cached, batch_size=args.batch_size, shuffle=True)
        trainable = [p for p in model.parameters() if p.requires_grad]
        opt = torch.optim.AdamW(trainable, lr=args.decoder_lr, weight_decay=0.01)
        total_steps = max(1, len(loader_cached) * args.decoder_epochs)
        sched = get_cosine_schedule_with_warmup(opt, num_warmup_steps=max(1, total_steps // 10), num_training_steps=total_steps)

        for ep in range(1, args.decoder_epochs + 1):
            t_ep = time.perf_counter()
            model.train()
            tr_losses: list[float] = []
            for enc_b, lbl_b in loader_cached:
                opt.zero_grad()
                loss = model(encoder_outputs=BaseModelOutput(last_hidden_state=enc_b), labels=lbl_b).loss
                loss.backward()
                torch.nn.utils.clip_grad_norm_(trainable, 1.0)
                opt.step()
                sched.step()
                tr_losses.append(float(loss.item()))

            avg_tr_loss = float(np.mean(tr_losses))
            run_gen = (ep % 2 == 0) or (ep == args.decoder_epochs)
            val_res = evaluate_val(model, processor, val_records, val_pv, val_lbl, val_enc_hidden=val_enc, run_generate=run_gen)
            gap = round(val_res["val_loss"] - avg_tr_loss, 4)
            rec = {
                "phase": "phase_a_decoder_warmup",
                "epoch": ep,
                "train_loss": round(avg_tr_loss, 5),
                **val_res,
                "generalization_gap": gap,
                "lr": round(float(sched.get_last_lr()[0]), 8),
                "epoch_seconds": round(time.perf_counter() - t_ep, 2),
            }
            history.append(rec)
            print(f"[Phase A Epoch {ep}/{args.decoder_epochs}] {json.dumps(rec)}", flush=True)

            improved = (run_gen and val_res["val_cer"] < best_val_cer) or (
                not run_gen and val_res["val_loss"] < best_val_loss
            )
            if run_gen and val_res["val_cer"] <= best_val_cer:
                best_val_cer = val_res["val_cer"]
                best_val_loss = min(best_val_loss, val_res["val_loss"])
                best_epoch = ep
                model.save_pretrained(best_dir)
                processor.save_pretrained(best_dir)
            elif improved and best_epoch == 0:
                best_val_loss = val_res["val_loss"]
                model.save_pretrained(best_dir)
                processor.save_pretrained(best_dir)

            model.save_pretrained(last_dir)
            processor.save_pretrained(last_dir)
            torch.save(
                {
                    "phase": "phase_a_decoder_warmup",
                    "epoch": ep,
                    "best_epoch": best_epoch,
                    "best_val_cer": best_val_cer,
                    "optimizer_state_dict": opt.state_dict(),
                    "scheduler_state_dict": sched.state_dict(),
                },
                last_dir / "trainer_state.pt",
            )
            (out_dir / "training_history.json").write_text(json.dumps(history, indent=2), encoding="utf-8")

    # Free cached encoder tensors before Phase B
    if not args.skip_joint and args.joint_epochs > 0:
        if best_dir.exists():
            model = VisionEncoderDecoderModel.from_pretrained(best_dir)
            model.config.decoder_start_token_id = processor.tokenizer.cls_token_id
            model.config.pad_token_id = processor.tokenizer.pad_token_id
            model.config.eos_token_id = processor.tokenizer.sep_token_id
            model.config.vocab_size = model.config.decoder.vocab_size
        for name, p in model.encoder.named_parameters():
            p.requires_grad = any(k in name for k in ("layer.10", "layer.11", "layernorm", "pooler"))
        for p in model.decoder.parameters():
            p.requires_grad = True
        if hasattr(model, "enc_to_dec_proj") and model.enc_to_dec_proj is not None:
            for p in model.enc_to_dec_proj.parameters():
                p.requires_grad = True

        train_ds = RxHandBDWordDataset(train_records, processor, augment=True, seed=args.seed)
        train_loader = DataLoader(train_ds, batch_size=args.batch_size, shuffle=True)
        trainable = [p for p in model.parameters() if p.requires_grad]
        opt_j = torch.optim.AdamW(trainable, lr=args.joint_lr, weight_decay=0.01)
        total_steps_j = max(1, len(train_loader) * args.joint_epochs)
        sched_j = get_cosine_schedule_with_warmup(opt_j, num_warmup_steps=max(1, total_steps_j // 10), num_training_steps=total_steps_j)

        start_ep = max([int(h.get("epoch", 0)) for h in history] + [args.decoder_epochs])
        for step_ep in range(1, args.joint_epochs + 1):
            ep = start_ep + step_ep
            t_ep = time.perf_counter()
            model.train()
            tr_losses = []
            for batch_idx, batch in enumerate(train_loader, start=1):
                opt_j.zero_grad()
                loss = model(pixel_values=batch["pixel_values"], labels=batch["labels"]).loss
                loss.backward()
                torch.nn.utils.clip_grad_norm_(trainable, 1.0)
                opt_j.step()
                sched_j.step()
                tr_losses.append(float(loss.item()))
                if batch_idx % 50 == 0:
                    print(
                        f"[Phase B Ep {ep}] batch {batch_idx}/{len(train_loader)} loss={np.mean(tr_losses[-20:]):.4f} elapsed={time.perf_counter()-t_ep:.1f}s",
                        flush=True,
                    )

            avg_tr_loss = float(np.mean(tr_losses))
            val_res = evaluate_val(model, processor, val_records, val_pv, val_lbl, val_enc_hidden=None, run_generate=True)
            gap = round(val_res["val_loss"] - avg_tr_loss, 4)
            rec = {
                "phase": "phase_b_joint_top2_enc",
                "epoch": ep,
                "train_loss": round(avg_tr_loss, 5),
                **val_res,
                "generalization_gap": gap,
                "lr": round(float(sched_j.get_last_lr()[0]), 8),
                "epoch_seconds": round(time.perf_counter() - t_ep, 2),
            }
            history.append(rec)
            print(f"[Phase B Epoch {ep}] {json.dumps(rec)}", flush=True)

            if val_res["val_cer"] <= best_val_cer:
                best_val_cer = val_res["val_cer"]
                best_val_loss = min(best_val_loss, val_res["val_loss"])
                best_epoch = ep
                model.save_pretrained(best_dir)
                processor.save_pretrained(best_dir)

            model.save_pretrained(last_dir)
            processor.save_pretrained(last_dir)
            torch.save(
                {
                    "phase": "phase_b_joint_top2_enc",
                    "epoch": ep,
                    "best_epoch": best_epoch,
                    "best_val_cer": best_val_cer,
                    "optimizer_state_dict": opt_j.state_dict(),
                    "scheduler_state_dict": sched_j.state_dict(),
                },
                last_dir / "trainer_state.pt",
            )
            (out_dir / "training_history.json").write_text(json.dumps(history, indent=2), encoding="utf-8")

    summary = {
        "architecture": "VisionEncoderDecoder (microsoft/trocr-small-handwritten fine-tuned)",
        "manifest_path": str(args.manifest),
        "manifest_sha256": file_sha256(manifest_path),
        "seed": args.seed,
        "train_count": len(train_records),
        "val_count": len(val_records),
        "baseline_val_cer": history[0].get("val_cer", baseline["val_cer"]),
        "best_val_cer": best_val_cer,
        "best_val_loss": best_val_loss,
        "best_epoch": best_epoch,
        "best_checkpoint_dir": str(best_dir.relative_to(REPO_ROOT)).replace("\\", "/"),
    }
    (out_dir / "run_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("=== TROCR TRAINING COMPLETE ===")
    print(json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
