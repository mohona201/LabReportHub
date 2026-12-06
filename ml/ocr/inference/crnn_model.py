"""
Compact CNN + Bidirectional LSTM + CTC Sequence Model for Handwritten Prescription Words.

Designed for:
  - Closed-vocabulary printable clinical charset (zero English-prose hallucination)
  - Fast CPU training and sub-10ms ONNX inference
  - Clean PyTorch <-> ONNX FP32/INT8 structural compatibility
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any

import numpy as np
import torch
import torch.nn as nn

DEFAULT_CLINICAL_CHARSET = " %()-./012345678?ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"


class RxHandCRNN(nn.Module):
    """Convolutional feature extractor + 2-layer BiLSTM sequence model for CTC OCR."""

    def __init__(self, num_classes: int = 70, rnn_hidden: int = 192, dropout: float = 0.2) -> None:
        super().__init__()
        self.num_classes = num_classes
        self.cnn = nn.Sequential(
            # Input: (B, 1, 64, 256)
            nn.Conv2d(1, 48, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(48),
            nn.SiLU(inplace=True),
            nn.MaxPool2d(2, 2),  # -> (B, 48, 32, 128)
            nn.Conv2d(48, 96, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(96),
            nn.SiLU(inplace=True),
            nn.MaxPool2d(2, 2),  # -> (B, 96, 16, 64)
            nn.Conv2d(96, 192, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(192),
            nn.SiLU(inplace=True),
            nn.Conv2d(192, 192, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(192),
            nn.SiLU(inplace=True),
            nn.MaxPool2d((2, 1), (2, 1)),  # -> (B, 192, 8, 64)
            nn.Conv2d(192, 256, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(256),
            nn.SiLU(inplace=True),
            nn.Conv2d(256, 256, kernel_size=3, padding=1, bias=False),
            nn.BatchNorm2d(256),
            nn.SiLU(inplace=True),
            nn.MaxPool2d((2, 1), (2, 1)),  # -> (B, 256, 4, 64)
            nn.Conv2d(256, 256, kernel_size=(4, 1), bias=False),
            nn.BatchNorm2d(256),
            nn.SiLU(inplace=True),  # -> (B, 256, 1, 64)
        )
        self.drop = nn.Dropout(dropout)
        self.rnn = nn.LSTM(
            input_size=256,
            hidden_size=rnn_hidden,
            num_layers=2,
            bidirectional=True,
            dropout=dropout,
        )
        self.head = nn.Linear(rnn_hidden * 2, num_classes)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        # x: (B, 1, 64, 256) -> returns logits (T=64, B, num_classes)
        feat = self.cnn(x).squeeze(2).permute(2, 0, 1)
        feat = self.drop(feat)
        seq, _ = self.rnn(feat)
        return self.head(seq)


class CtcVocab:
    """Bijective character-to-index CTC vocabulary with blank index 0."""

    def __init__(self, charset: str = DEFAULT_CLINICAL_CHARSET) -> None:
        self.blank_idx = 0
        self.charset = "".join(sorted(set(charset)))
        self.idx_to_char = ["<blank>"] + list(self.charset)
        self.char_to_idx = {ch: i + 1 for i, ch in enumerate(self.charset)}

    @property
    def num_classes(self) -> int:
        return len(self.idx_to_char)

    def encode(self, text: str) -> list[int]:
        return [self.char_to_idx[c] for c in text if c in self.char_to_idx]

    def decode_logits_greedy(self, logits_tb_c: np.ndarray) -> list[tuple[str, float]]:
        """
        Decode numpy logits of shape (T, B, C) into [(text, confidence), ...].
        Confidence uses geometric mean probability across emitted non-blank frames.
        """
        shifted = logits_tb_c - np.max(logits_tb_c, axis=-1, keepdims=True)
        exp_v = np.exp(shifted)
        probs = exp_v / np.sum(exp_v, axis=-1, keepdims=True)
        best_ids = np.argmax(probs, axis=-1)  # (T, B)
        best_probs = np.take_along_axis(probs, best_ids[..., None], axis=-1).squeeze(-1)

        t_steps, batch_size = best_ids.shape
        outputs: list[tuple[str, float]] = []
        for b in range(batch_size):
            chars: list[str] = []
            conf_vals: list[float] = []
            prev = self.blank_idx
            for t in range(t_steps):
                idx = int(best_ids[t, b])
                if idx != self.blank_idx and idx != prev and idx < len(self.idx_to_char):
                    chars.append(self.idx_to_char[idx])
                    conf_vals.append(max(1e-6, float(best_probs[t, b])))
                prev = idx
            text = " ".join("".join(chars).strip().split())
            conf = float(math.exp(sum(math.log(c) for c in conf_vals) / len(conf_vals))) if conf_vals else 0.0
            outputs.append((text, round(conf, 4)))
        return outputs

    def to_dict(self) -> dict[str, Any]:
        return {"blank_idx": self.blank_idx, "charset": self.charset}

    def save(self, path: Path) -> None:
        path.write_text(json.dumps(self.to_dict(), indent=2, ensure_ascii=False), encoding="utf-8")

    @classmethod
    def load(cls, path: Path) -> "CtcVocab":
        payload = json.loads(path.read_text(encoding="utf-8"))
        return cls(charset=payload["charset"])
