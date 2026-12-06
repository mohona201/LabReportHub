#!/usr/bin/env python3
"""
Authenticated Standalone Inference Service Scaffold for Specialized Prescription OCR.

Security guarantees (Section 10):
  - Intended ONLY for optional dedicated server deployment when fine-tuned weights exist.
  - Verifies Supabase JWT / Bearer authentication before processing any prescription image.
  - Processes bytes strictly in-memory (no patient upload retention on disk).
  - Returns raw recognized lines, bounding boxes, confidences, and mandatory review notice.
"""

from __future__ import annotations

import base64
import io
import json
import os
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

from PIL import Image

from pathlib import Path

from .onnx_runner import OnnxTrOCRRunner
from .pipeline import PrescriptionOcrPipeline

REPO_ROOT = Path(__file__).resolve().parents[3]
MAX_PAYLOAD_BYTES = 12 * 1024 * 1024
_PIPELINE: PrescriptionOcrPipeline | OnnxTrOCRRunner | None = None


def _load_cc_by_train_lexicon() -> list[str]:
    lex_path = REPO_ROOT / "ml" / "ocr" / "checkpoints" / "full_page" / "medication_lexicon_train.json"
    if not lex_path.exists():
        return []
    try:
        data = json.loads(lex_path.read_text(encoding="utf-8"))
        return [t for t in data.get("terms", []) if isinstance(t, str)]
    except Exception:  # noqa: BLE001
        return []


def get_pipeline() -> PrescriptionOcrPipeline | OnnxTrOCRRunner:
    global _PIPELINE
    if _PIPELINE is None:
        explicit_path = os.environ.get("PRESCRIPTION_OCR_MODEL_PATH")
        lexicon_terms = _load_cc_by_train_lexicon()
        if explicit_path:
            _PIPELINE = PrescriptionOcrPipeline(model_name_or_path=explicit_path, lexicon_terms=lexicon_terms)
            return _PIPELINE

        onnx_dir = REPO_ROOT / "ml" / "ocr" / "models" / "onnx" / "trocr"
        enc_onnx = onnx_dir / "encoder_model.onnx"
        dec_onnx = onnx_dir / "decoder_model.onnx"
        if enc_onnx.exists() and dec_onnx.exists():
            _PIPELINE = OnnxTrOCRRunner(
                encoder_onnx=enc_onnx,
                decoder_onnx=dec_onnx,
                processor_dir_or_name=onnx_dir,
                lexicon_terms=lexicon_terms,
            )
            return _PIPELINE

        trained_ckpt = REPO_ROOT / "ml" / "ocr" / "checkpoints" / "word_recognition" / "trocr" / "best"
        model_path = str(trained_ckpt) if trained_ckpt.exists() else "microsoft/trocr-small-handwritten"
        _PIPELINE = PrescriptionOcrPipeline(model_name_or_path=model_path, lexicon_terms=lexicon_terms)
    return _PIPELINE


def verify_supabase_bearer(auth_header: str | None) -> dict[str, Any] | None:
    if not auth_header or not auth_header.startswith("Bearer "):
        return None
    token = auth_header.split(" ", 1)[1].strip()
    if not token:
        return None

    supabase_url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    supabase_key = os.environ.get("SUPABASE_ANON_KEY") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not supabase_url or not supabase_key:
        return None

    req = urllib.request.Request(
        f"{supabase_url}/auth/v1/user",
        headers={
            "Authorization": f"Bearer {token}",
            "apikey": supabase_key,
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, json.JSONDecodeError):
        return None
    return None


class PrescriptionOcrHandler(BaseHTTPRequestHandler):
    def _send_json(self, code: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send_json(200, {"status": "ok", "service": "prescription-ocr", "in_memory_only": True})
            return
        self._send_json(404, {"error": "Not Found"})

    def do_POST(self) -> None:
        if self.path != "/v1/ocr/prescription":
            self._send_json(404, {"error": "Not Found"})
            return

        user = verify_supabase_bearer(self.headers.get("Authorization"))
        if not user:
            self._send_json(401, {"error": "Authentication required."})
            return

        length = int(self.headers.get("Content-Length", "0") or "0")
        if length <= 0 or length > MAX_PAYLOAD_BYTES:
            self._send_json(400, {"error": "Invalid payload size."})
            return

        try:
            body = json.loads(self.rfile.read(length).decode("utf-8"))
            b64 = body.get("imageBase64", "")
            if "," in b64:
                b64 = b64.split(",", 1)[1]
            img_bytes = base64.b64decode(b64, validate=True)
            with Image.open(io.BytesIO(img_bytes)) as im:
                result = get_pipeline().recognize_prescription(im.copy())
            self._send_json(200, result)
        except Exception as exc:  # noqa: BLE001
            self._send_json(400, {"error": f"Unable to process prescription image: {exc}"})

    def log_message(self, fmt: str, *args: Any) -> None:
        # Never log patient filenames or text content
        return


def serve(host: str = "127.0.0.1", port: int = 8091) -> None:
    server = ThreadingHTTPServer((host, port), PrescriptionOcrHandler)
    print(f"Prescription OCR authenticated service listening on http://{host}:{port}")
    server.serve_forever()


if __name__ == "__main__":
    serve()
