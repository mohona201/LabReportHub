#!/usr/bin/env python3
"""
Strict Loopback (127.0.0.1) Local Server for LabReportHub Prescription Annotation Studio.

Benefits:
  - Auto-loads ml/ocr/data/annotations/annotations_verified.json (if resuming) or annotations_template.json.
  - Serves local normalized prescription images directly without external cloud transfer.
  - Persists saved human annotations directly into ml/ocr/data/annotations/annotations_verified.json & .csv.
"""

from __future__ import annotations

import base64
import csv
import io
import json
import sys
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(REPO_ROOT))

from ml.ocr.inference.pipeline import (  # noqa: E402
    normalize_image_for_ocr,
    preprocess_prescription_image,
    segment_text_lines,
)

ANN_DIR = REPO_ROOT / "ml" / "ocr" / "data" / "annotations"
IMG_DIR = REPO_ROOT / "ml" / "ocr" / "data" / "processed" / "normalized_images"

TEMPLATE_PATH = ANN_DIR / "annotations_template.json"
VERIFIED_JSON = ANN_DIR / "annotations_verified.json"
VERIFIED_CSV = ANN_DIR / "annotations_verified.csv"
ANNOTATOR_HTML = ANN_DIR / "annotator.html"


class LocalAnnotatorHandler(BaseHTTPRequestHandler):
    def _send(self, code: int, body: bytes, content_type: str) -> None:
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path in ("/", "/annotator.html"):
            self._send(200, ANNOTATOR_HTML.read_bytes(), "text/html; charset=utf-8")
            return
        if parsed.path == "/api/records":
            src = VERIFIED_JSON if VERIFIED_JSON.exists() else TEMPLATE_PATH
            self._send(200, src.read_bytes(), "application/json; charset=utf-8")
            return
        if parsed.path.startswith("/api/lines/"):
            doc_id = Path(urllib.parse.unquote(parsed.path[len("/api/lines/"):])).name
            target = (IMG_DIR / f"{doc_id}.png").resolve()
            if not target.is_relative_to(IMG_DIR.resolve()) or not target.is_file():
                self._send(404, json.dumps({"lines": [], "error": "Image not found"}).encode("utf-8"), "application/json")
                return
            rgb = normalize_image_for_ocr(target, max_edge=1600)
            pre = preprocess_prescription_image(rgb)
            segments = segment_text_lines(pre, max_lines=20)
            out_lines: list[dict[str, Any]] = []
            for seg in segments:
                buf = io.BytesIO()
                seg["image"].save(buf, format="PNG")
                b64 = base64.b64encode(buf.getvalue()).decode("ascii")
                out_lines.append({
                    "line_index": seg["line_index"],
                    "bbox": seg["bbox"],
                    "width": seg["image"].width,
                    "height": seg["image"].height,
                    "data_url": f"data:image/png;base64,{b64}",
                })
            self._send(200, json.dumps({"document_id": doc_id, "lines": out_lines}).encode("utf-8"), "application/json")
            return
        if parsed.path.startswith("/api/image/"):
            fname = Path(urllib.parse.unquote(parsed.path[len("/api/image/"):])).name
            target = (IMG_DIR / fname).resolve()
            if not target.is_relative_to(IMG_DIR.resolve()) or not target.is_file():
                self._send(404, b"Not Found", "text/plain")
                return
            self._send(200, target.read_bytes(), "image/png")
            return
        self._send(404, b"Not Found", "text/plain")

    def do_POST(self) -> None:
        if self.path != "/api/save":
            self._send(404, b"Not Found", "text/plain")
            return
        length = int(self.headers.get("Content-Length", "0") or "0")
        rows = json.loads(self.rfile.read(length).decode("utf-8"))
        VERIFIED_JSON.write_text(json.dumps(rows, indent=2, ensure_ascii=False), encoding="utf-8")
        if rows:
            nested_keys = {"line_transcriptions", "gemini_draft_lines", "gemini_structured"}
            cols: list[str] = []
            for r in rows:
                for k in r.keys():
                    if k not in nested_keys and k not in cols:
                        cols.append(k)
            with VERIFIED_CSV.open("w", newline="", encoding="utf-8-sig") as f:
                w = csv.DictWriter(f, fieldnames=cols)
                w.writeheader()
                for r in rows:
                    w.writerow({k: r.get(k, "") for k in cols})
        self._send(200, json.dumps({"saved": len(rows)}).encode("utf-8"), "application/json")

    def log_message(self, fmt: str, *args: Any) -> None:
        return


def main() -> None:
    server = ThreadingHTTPServer(("127.0.0.1", 8092), LocalAnnotatorHandler)
    print("Offline Prescription Annotator running strictly locally at http://127.0.0.1:8092/ (Ctrl+C to stop)")
    server.serve_forever()


if __name__ == "__main__":
    main()
