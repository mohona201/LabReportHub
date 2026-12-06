"""
Modular Python Inference Pipeline for Handwritten Medical Prescriptions.

Pipeline stages:
  1. Image ingestion & EXIF/container normalization
  2. Orientation & quality assessment (blur, low resolution, low contrast, dark lighting)
  3. Illumination-normalized preprocessing (preserving fine cursive pen strokes)
  4. Horizontal projection line segmentation (producing line crops + bounding boxes)
  5. Pluggable handwritten text recognition (Fine-tuned / Pretrained TrOCR or ONNX)
  6. Per-line confidence estimation & low-confidence review flagging
  7. Optional, disabled-by-default fuzzy spelling suggestions (never auto-replacing OCR text)
  8. Structured human-review response preserving raw text & image regions
"""

from __future__ import annotations

import difflib
import json
import time
from dataclasses import dataclass, asdict
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image, ImageFilter, ImageOps

LOW_CONFIDENCE_BANNER = "Unable to confidently recognize this text. Please review the original prescription."


def normalize_image_for_ocr(image_input: str | Path | Image.Image, max_edge: int = 2000) -> Image.Image:
    """Loads any supported image (including WEBP/GIF/BMP/PNG/JPG), fixes EXIF orientation, and converts to RGB."""
    if isinstance(image_input, Image.Image):
        img = image_input
    else:
        with Image.open(image_input) as opened:
            img = opened.copy()

    img = ImageOps.exif_transpose(img)
    if img.mode in ("P", "RGBA", "LA") or ("transparency" in img.info):
        rgba = img.convert("RGBA")
        bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
        img = Image.alpha_composite(bg, rgba).convert("RGB")
    else:
        img = img.convert("RGB")

    w, h = img.size
    longest = max(w, h)
    if longest > max_edge:
        scale = max_edge / float(longest)
        img = img.resize((max(1, int(round(w * scale))), max(1, int(round(h * scale)))), Image.Resampling.BILINEAR)
    return img


def assess_prescription_quality(rgb_img: Image.Image) -> dict[str, Any]:
    gray = np.asarray(rgb_img.convert("L"), dtype=np.float32)
    brightness = float(np.mean(gray))
    contrast = float(np.std(gray))
    lap = (
        -4.0 * gray[1:-1, 1:-1]
        + gray[:-2, 1:-1]
        + gray[2:, 1:-1]
        + gray[1:-1, :-2]
        + gray[1:-1, 2:]
    ) if min(gray.shape) >= 3 else np.zeros((1, 1), dtype=np.float32)
    sharpness = float(np.var(lap))
    w, h = rgb_img.size

    warnings = []
    if min(w, h) < 400:
        warnings.append("Low image resolution may obscure handwritten dosages.")
    if brightness < 85:
        warnings.append("Image appears underexposed or dark.")
    if contrast < 26:
        warnings.append("Low contrast between ink and paper background.")
    if sharpness < 60:
        warnings.append("Image may be out of focus or blurry.")

    return {
        "width": w,
        "height": h,
        "aspect_ratio": round(w / max(1, h), 3),
        "mean_brightness": round(brightness, 2),
        "contrast_std": round(contrast, 2),
        "sharpness_lap_var": round(sharpness, 2),
        "warnings": warnings,
    }


def preprocess_prescription_image(rgb_img: Image.Image) -> Image.Image:
    """
    Normalizes uneven paper illumination while preserving thin cursive ink strokes.
    Unlike harsh global thresholding (which erases faint pen ink), divides pixel
    intensity by a smoothed background envelope and gently clips highlights.
    """
    gray = rgb_img.convert("L")
    radius = max(12, min(gray.size) // 25)
    bg = gray.filter(ImageFilter.GaussianBlur(radius=radius))

    gray_arr = np.asarray(gray, dtype=np.float32)
    bg_arr = np.maximum(np.asarray(bg, dtype=np.float32), 24.0)

    # Background normalization: lifts shadows without breaking strokes
    normalized = np.clip((gray_arr / bg_arr) * 235.0, 0.0, 255.0)
    # Percentile contrast stretch
    low_p, high_p = np.percentile(normalized, [1.5, 98.5])
    if high_p - low_p > 12:
        normalized = np.clip((normalized - low_p) * (255.0 / (high_p - low_p)), 0.0, 255.0)

    return Image.fromarray(normalized.astype(np.uint8), mode="L").convert("RGB")


def segment_text_lines(
    preprocessed_rgb: Image.Image,
    min_line_height: int = 16,
    max_lines: int = 28,
) -> list[dict[str, Any]]:
    """
    Segments candidate horizontal handwritten text lines via adaptive projection profiling.
    Preserves bounding boxes relative to normalized image dimensions.
    """
    gray = np.asarray(preprocessed_rgb.convert("L"), dtype=np.float32)
    h, w = gray.shape
    if h < 10 or w < 10:
        return []

    # Ink darkness mask relative to local paper median
    paper_level = float(np.percentile(gray, 82))
    ink_strength = np.maximum(paper_level - gray, 0.0)
    ink_binary = (ink_strength > 18.0).astype(np.float32)

    row_density = ink_binary.mean(axis=1)
    # Smooth 1D projection
    kernel = np.ones(max(3, h // 120), dtype=np.float32)
    kernel /= kernel.sum()
    smoothed = np.convolve(row_density, kernel, mode="same")

    active_thresh = max(0.008, float(np.percentile(smoothed, 60)) * 1.15)
    is_text_row = smoothed > active_thresh

    bands: list[tuple[int, int]] = []
    start = None
    gap_tol = max(4, h // 180)
    gap_count = 0

    for y in range(h):
        if is_text_row[y]:
            if start is None:
                start = y
            gap_count = 0
        elif start is not None:
            gap_count += 1
            if gap_count > gap_tol:
                end = y - gap_count
                if end - start >= min_line_height:
                    bands.append((start, end))
                start = None
                gap_count = 0

    if start is not None and (h - 1) - start >= min_line_height:
        bands.append((start, h - 1))

    # Fallback if dense cursive page merges into whole-page region
    if not bands:
        bands = [(0, h)]

    # Split overly tall blocks (>22% height and >160px) into uniform overlapping strips
    refined_bands: list[tuple[int, int]] = []
    for y0, y1 in bands:
        band_h = y1 - y0
        if band_h > max(180, int(h * 0.25)):
            strip_h = max(72, h // 10)
            step = max(48, int(strip_h * 0.78))
            cur = y0
            while cur < y1:
                sub_end = min(y1, cur + strip_h)
                if sub_end - cur >= min_line_height:
                    refined_bands.append((cur, sub_end))
                if sub_end >= y1:
                    break
                cur += step
        else:
            refined_bands.append((y0, y1))

    crops: list[dict[str, Any]] = []
    pad_y = max(4, h // 220)
    for idx, (y0, y1) in enumerate(refined_bands[:max_lines], start=1):
        cy0 = max(0, y0 - pad_y)
        cy1 = min(h, y1 + pad_y)
        sub_mask = ink_binary[cy0:cy1, :]
        col_density = sub_mask.mean(axis=0)
        xs = np.where(col_density > 0.005)[0]
        if len(xs) >= 8:
            cx0 = max(0, int(xs[0]) - 10)
            cx1 = min(w, int(xs[-1]) + 10)
        else:
            cx0, cx1 = 0, w

        crop_img = preprocessed_rgb.crop((cx0, cy0, cx1, cy1))
        crops.append({
            "line_index": idx,
            "bbox": {"x0": int(cx0), "y0": int(cy0), "x1": int(cx1), "y1": int(cy1)},
            "image": crop_img,
        })

    return crops


@dataclass
class RecognizedLine:
    line_index: int
    text: str
    confidence: float
    bbox: dict[str, int]
    low_confidence: bool
    suggestions: list[str]


class PrescriptionOcrPipeline:
    """
    Loads a pretrained or fine-tuned TrOCR checkpoint cleanly for handwritten line recognition.
    Never modifies recognized text silently; optional vocabulary provides non-destructive suggestions only.
    """

    def __init__(
        self,
        model_name_or_path: str | Path = "microsoft/trocr-small-handwritten",
        confidence_threshold: float = 0.65,
        lexicon_terms: list[str] | None = None,
        device: str | None = None,
    ) -> None:
        self.model_name_or_path = str(model_name_or_path)
        self.confidence_threshold = confidence_threshold
        self.lexicon_terms = [t.upper() for t in (lexicon_terms or []) if isinstance(t, str) and len(t) >= 3]
        self._device = device
        self._processor = None
        self._model = None

    def load(self) -> None:
        if self._model is not None and self._processor is not None:
            return
        import torch  # noqa: WPS433
        from transformers import TrOCRProcessor, VisionEncoderDecoderModel  # noqa: WPS433

        if self._device is None:
            self._device = "cuda" if torch.cuda.is_available() else "cpu"

        self._processor = TrOCRProcessor.from_pretrained(self.model_name_or_path)
        self._model = VisionEncoderDecoderModel.from_pretrained(self.model_name_or_path).to(self._device)
        self._model.eval()

    def _suggest_medications(self, text: str) -> list[str]:
        if not self.lexicon_terms or not text.strip():
            return []
        suggestions: list[str] = []
        for token in text.split():
            cleaned = "".join(ch for ch in token if ch.isalpha()).upper()
            if len(cleaned) < 4:
                continue
            matches = difflib.get_close_matches(cleaned, self.lexicon_terms, n=2, cutoff=0.80)
            for m in matches:
                display = m.title()
                if display not in suggestions:
                    suggestions.append(display)
        return suggestions[:4]

    def recognize_line(self, line_image: Image.Image) -> tuple[str, float]:
        import torch  # noqa: WPS433
        from ml.ocr.inference.word_preprocess import normalize_word_for_trocr  # noqa: WPS433

        self.load()
        assert self._processor is not None and self._model is not None
        normalized_crop = normalize_word_for_trocr(line_image)
        pixel_values = self._processor(images=normalized_crop, return_tensors="pt").pixel_values.to(self._device)

        with torch.no_grad():
            outputs = self._model.generate(
                pixel_values,
                max_new_tokens=64,
                output_scores=True,
                return_dict_in_generate=True,
            )

        decoded = self._processor.batch_decode(outputs.sequences, skip_special_tokens=True)[0].strip()

        # Derive geometric-mean token probability as conservative confidence proxy [0, 1]
        confidence = 0.0
        if getattr(outputs, "scores", None):
            probs = []
            for step_idx, logits in enumerate(outputs.scores):
                token_probs = torch.softmax(logits[0], dim=-1)
                seq_pos = step_idx + 1
                if seq_pos < outputs.sequences.shape[1]:
                    tok_id = int(outputs.sequences[0, seq_pos].item())
                    p = float(token_probs[tok_id].item())
                    if p > 0:
                        probs.append(p)
            if probs:
                confidence = float(np.exp(np.mean(np.log(np.clip(probs, 1e-6, 1.0)))))

        if not decoded:
            confidence = 0.0

        return decoded, round(confidence, 4)

    def recognize_prescription(self, image_input: str | Path | Image.Image, max_lines: int = 16) -> dict[str, Any]:
        from ml.ocr.inference.word_preprocess import detect_prescription_word_boxes  # noqa: WPS433

        t0 = time.perf_counter()
        rgb = normalize_image_for_ocr(image_input)
        quality = assess_prescription_quality(rgb)
        pre = preprocess_prescription_image(rgb)
        segments = segment_text_lines(pre, max_lines=max_lines)
        if len(segments) < 3 and max(rgb.size) > 450:
            word_boxes = detect_prescription_word_boxes(pre, max_boxes=max(max_lines, 32))
            if len(word_boxes) > len(segments):
                segments = [
                    {"line_index": b["word_index"], "bbox": b["bbox"], "image": b["image"]}
                    for b in word_boxes
                ]

        recognized_lines: list[RecognizedLine] = []
        for seg in segments:
            text, conf = self.recognize_line(seg["image"])
            low_conf = conf < self.confidence_threshold or len(text) == 0
            recognized_lines.append(
                RecognizedLine(
                    line_index=seg["line_index"],
                    text=text,
                    confidence=conf,
                    bbox=seg["bbox"],
                    low_confidence=low_conf,
                    suggestions=self._suggest_medications(text),
                )
            )

        non_empty = [l for l in recognized_lines if l.text]
        avg_conf = round(float(np.mean([l.confidence for l in non_empty])), 4) if non_empty else 0.0
        review_required = avg_conf < self.confidence_threshold or len(non_empty) == 0 or any(l.low_confidence for l in non_empty)

        raw_text = "\n".join(l.text for l in recognized_lines if l.text)
        warnings = list(quality["warnings"])
        if review_required:
            warnings.insert(0, LOW_CONFIDENCE_BANNER)

        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        return {
            "model": self.model_name_or_path,
            "raw_text": raw_text,
            "lines": [asdict(l) for l in recognized_lines],
            "average_confidence": avg_conf,
            "processing_status": "needs_review" if review_required else "ok",
            "review_required": True,  # Medical safety policy: human verification is always mandatory
            "low_confidence_banner": LOW_CONFIDENCE_BANNER if review_required else None,
            "quality": quality,
            "warnings": warnings,
            "latency_ms": elapsed_ms,
        }


def load_optional_lexicon_safe(path: Path) -> list[str]:
    """Loads research lexicon ONLY when file explicitly allows usage or explicit override is provided by script."""
    if not path.exists():
        return []
    data = json.loads(path.read_text(encoding="utf-8"))
    if not data.get("allow_in_production", False):
        return []
    return [item["term"] for item in data.get("terms", []) if isinstance(item, dict) and item.get("term")]
