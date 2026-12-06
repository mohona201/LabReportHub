#!/usr/bin/env python3
"""
Strict Loopback (127.0.0.1) Local Server for LabReportHub Prescription Annotation Studio.

Benefits:
  - Auto-loads ml/ocr/data/annotations/annotations_verified.json (if resuming) or annotations_template.json.
  - Serves local normalized prescription images directly without external cloud transfer.
  - Persists saved human annotations directly into ml/ocr/data/annotations/annotations_verified.json & .csv.
"""

from __future__ import annotations

import csv
import json
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[3]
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
            cols = [k for k in rows[0].keys() if k != "line_transcriptions"]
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
