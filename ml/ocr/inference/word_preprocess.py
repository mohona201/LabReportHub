"""
Shared domain-consistent preprocessing for handwritten prescription word & line crops.

Used identically across training, validation/test evaluation, ONNX export, and live
local inference to guarantee zero train/serve preprocessing skew.
"""

from __future__ import annotations

from typing import Any

import numpy as np
from PIL import Image, ImageOps


def crop_foreground_ink(
    image: Image.Image,
    pad_x: int = 16,
    pad_y: int = 12,
    white_margin_ratio: float = 0.05,
) -> Image.Image:
    """Crop excess blank scanner/canvas padding around dark handwriting strokes."""
    gray = ImageOps.exif_transpose(image).convert("L")
    arr = np.asarray(gray, dtype=np.uint8)
    if arr.size == 0:
        return gray

    # Adaptive dark-ink mask: handle both bright white backgrounds and shaded scans
    bg_estimate = float(np.percentile(arr, 85))
    ink_cutoff = min(220.0, max(90.0, bg_estimate - 32.0))
    mask = arr < ink_cutoff

    if not mask.any():
        return gray

    ys, xs = np.where(mask)
    h, w = arr.shape
    y0 = max(0, int(ys.min()) - pad_y)
    y1 = min(h, int(ys.max()) + pad_y + 1)
    x0 = max(0, int(xs.min()) - pad_x)
    x1 = min(w, int(xs.max()) + pad_x + 1)

    cropped_w = x1 - x0
    cropped_h = y1 - y0
    # Only crop when meaningful blank margin exists
    if cropped_w <= 4 or cropped_h <= 4:
        return gray
    if cropped_w > w * (1.0 - white_margin_ratio) and cropped_h > h * (1.0 - white_margin_ratio):
        return gray
    return gray.crop((x0, y0, x1, y1))


def normalize_word_for_trocr(
    image: Image.Image,
    canvas_size: int = 384,
    max_content_height: int = 224,
) -> Image.Image:
    """
    Crop blank padding and place aspect-preserving handwritten crop on a square
    384x384 white canvas so ViT patchification avoids aspect distortion and whitespace hallucinations.
    """
    crop = crop_foreground_ink(image, pad_x=16, pad_y=12)
    cw, ch = crop.size
    inner_w = canvas_size - 24
    inner_h = min(canvas_size - 24, max_content_height)
    scale = min(inner_w / max(1, cw), inner_h / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    # Mild contrast stretch to suppress faint paper haze while preserving stroke edges
    arr = np.asarray(resized, dtype=np.float32)
    hi = float(np.percentile(arr, 95))
    lo = float(np.percentile(arr, 3))
    if hi > lo + 12.0:
        arr = np.clip((arr - lo) * (255.0 / (hi - lo)), 0.0, 255.0)
    clean_crop = Image.fromarray(arr.astype(np.uint8), mode="L")

    canvas = Image.new("L", (canvas_size, canvas_size), 255)
    canvas.paste(clean_crop, ((canvas_size - nw) // 2, (canvas_size - nh) // 2))
    return canvas.convert("RGB")


def normalize_word_for_crnn(
    image: Image.Image,
    target_w: int = 256,
    target_h: int = 64,
) -> np.ndarray:
    """
    Aspect-preserving crop & normalize to float32 grayscale array [1, target_h, target_w] in [-1, 1].
    """
    crop = crop_foreground_ink(image, pad_x=12, pad_y=8)
    cw, ch = crop.size
    scale = min((target_w - 8) / max(1, cw), (target_h - 8) / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new("L", (target_w, target_h), 255)
    canvas.paste(resized, ((target_w - nw) // 2, (target_h - nh) // 2))
    arr = np.asarray(canvas, dtype=np.float32) / 127.5 - 1.0
    return arr[None, :, :]


def segment_line_into_words(
    line_img: Image.Image,
    min_word_width: int = 16,
    max_words: int = 10,
) -> list[Image.Image]:
    """
    Split a wide multi-word prescription line into constituent word crops using
    adaptive vertical blank-column projection while leaving tight single-word crops intact.
    """
    gray = ImageOps.exif_transpose(line_img).convert("L")
    arr = np.asarray(gray, dtype=np.float32)
    h, w = arr.shape
    if w <= 0 or h <= 0 or (w / max(1, h)) < 2.2:
        return [gray.convert("RGB")]

    bg = float(np.percentile(arr, 84))
    ink = np.maximum(bg - arr, 0.0) > 20.0
    col_density = ink.mean(axis=0)
    active = col_density > 0.015

    # Minimum horizontal whitespace gap separating adjacent words in a line
    min_gap = max(8, int(round(h * 0.28)))
    spans: list[tuple[int, int]] = []
    start: int | None = None
    gap = 0
    for x in range(w):
        if active[x]:
            if start is None:
                start = x
            gap = 0
        elif start is not None:
            gap += 1
            if gap > min_gap:
                end = x - gap
                if end - start >= min_word_width:
                    spans.append((start, end))
                start = None
                gap = 0
    if start is not None and (w - 1) - start >= min_word_width:
        spans.append((start, w - 1))

    if len(spans) <= 1:
        return [gray.convert("RGB")]

    crops: list[Image.Image] = []
    for x0, x1 in spans[:max_words]:
        pad_l = max(0, x0 - 6)
        pad_r = min(w, x1 + 6)
        crops.append(gray.crop((pad_l, 0, pad_r, h)).convert("RGB"))
    return crops or [gray.convert("RGB")]


def detect_prescription_word_boxes(
    pil_img: Image.Image,
    max_boxes: int = 48,
) -> list[dict[str, Any]]:
    """
    Detect candidate handwritten word regions on a full prescription page using
    illumination-invariant adaptive thresholding, ruled-line suppression, and
    connected-component filtering.
    """
    import cv2  # noqa: WPS433

    rgb = ImageOps.exif_transpose(pil_img).convert("RGB")
    gray = np.asarray(rgb.convert("L"), dtype=np.uint8)
    h, w = gray.shape
    if h < 32 or w < 32:
        return []

    blur = cv2.GaussianBlur(gray, (3, 3), 0)
    bw = cv2.adaptiveThreshold(blur, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 31, 12)
    # Remove horizontal & vertical form divider lines before merging glyphs into words
    horiz_lines = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (max(40, w // 4), 1)))
    vert_lines = cv2.morphologyEx(bw, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (1, max(40, h // 4))))
    bw_clean = cv2.subtract(bw, cv2.bitwise_or(horiz_lines, vert_lines))

    k_w = max(10, w // 68)
    k_h = max(3, h // 280)
    dilated = cv2.dilate(bw_clean, cv2.getStructuringElement(cv2.MORPH_RECT, (k_w, k_h)), iterations=1)
    num_labels, _, stats, _ = cv2.connectedComponentsWithStats(dilated, connectivity=8)

    raw_boxes: list[tuple[int, int, int, int]] = []
    for i in range(1, num_labels):
        x, y, bw_w, bw_h, _ = stats[i]
        if bw_h < 14 or bw_w < 24:
            continue
        if bw_h > h * 0.14 or bw_w > w * 0.55:
            continue
        aspect = bw_w / max(1, bw_h)
        if aspect > 12.0 or aspect < 0.7:
            continue
        ink_density = float(np.mean(bw_clean[y : y + bw_h, x : x + bw_w] > 0))
        if ink_density < 0.04 or ink_density > 0.65:
            continue
        raw_boxes.append((int(y), int(x), int(x + bw_w), int(y + bw_h)))

    raw_boxes.sort(key=lambda b: (b[0] // 28, b[1]))
    results: list[dict[str, Any]] = []
    for idx, (y0, x0, x1, y1) in enumerate(raw_boxes[:max_boxes], start=1):
        px0, py0 = max(0, x0 - 6), max(0, y0 - 4)
        px1, py1 = min(w, x1 + 6), min(h, y1 + 4)
        results.append(
            {
                "word_index": idx,
                "bbox": {"x0": px0, "y0": py0, "x1": px1, "y1": py1},
                "image": rgb.crop((px0, py0, px1, py1)),
            }
        )
    return results


