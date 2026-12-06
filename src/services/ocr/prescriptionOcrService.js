/**
 * Specialized Handwritten Prescription OCR Service for LabReportHub.
 *
 * Preserves LabReportHub's existing general medical report pipeline completely untouched.
 * Executes locally in-browser by default (zero external requests / full document privacy),
 * using shadow-normalized preprocessing and per-line image-region extraction so users
 * can compare raw handwritten crops directly beside recognized lines.
 */

import { validateDocumentFile, preparePrescriptionCanvas } from './imagePreprocessor.js';
import { recognizeCanvas, terminateWorker } from './browserOcrService.js';
import { processPdfDocument } from './pdfInputService.js';
import {
  DEFAULT_PRESCRIPTION_CONFIDENCE_THRESHOLD,
  parseHandwrittenPrescription
} from './prescriptionParser.js';

let isPrescriptionCancellationRequested = false;

export function cancelPrescriptionOcr() {
  isPrescriptionCancellationRequested = true;
  terminateWorker().catch(() => {});
}

function cropLineDataUrl(sourceCanvas, bbox) {
  if (!sourceCanvas || !bbox || typeof document === 'undefined') return null;
  const pad = 6;
  const x0 = Math.max(0, Math.floor((bbox.x0 || 0) - pad));
  const y0 = Math.max(0, Math.floor((bbox.y0 || 0) - pad));
  const x1 = Math.min(sourceCanvas.width, Math.ceil((bbox.x1 || 0) + pad));
  const y1 = Math.min(sourceCanvas.height, Math.ceil((bbox.y1 || 0) + pad));
  const w = x1 - x0;
  const h = y1 - y0;
  if (w < 4 || h < 4) return null;

  try {
    const crop = document.createElement('canvas');
    crop.width = w;
    crop.height = h;
    const ctx = crop.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(sourceCanvas, x0, y0, w, h, 0, 0, w, h);
    const url = crop.toDataURL('image/png');
    crop.width = 0;
    crop.height = 0;
    return url;
  } catch {
    return null;
  }
}

export async function processPrescriptionFile(file, options = {}) {
  const {
    lang = 'eng',
    onProgress = null,
    confidenceThreshold = DEFAULT_PRESCRIPTION_CONFIDENCE_THRESHOLD
  } = options;

  isPrescriptionCancellationRequested = false;
  const checkCancelled = () => isPrescriptionCancellationRequested;

  const validation = await validateDocumentFile(file, { allowExtendedImages: true });

  if (checkCancelled()) {
    throw new Error('OCR operation cancelled by user.');
  }

  let pages = [];
  let rawText = '';
  let source = 'image-prescription-ocr';
  let quality = null;

  try {
    if (validation.fileType === 'pdf') {
      const pdfResult = await processPdfDocument(file, {
        lang,
        onProgress,
        checkCancelled
      });
      pages = pdfResult.pages;
      rawText = pdfResult.rawText;
      source = `prescription-${pdfResult.source}`;
    } else {
      if (onProgress) {
        onProgress({ phase: 'Normalizing prescription lighting & orientation', progress: 0.15, pageNumber: 1, totalPages: 1 });
      }

      const prepared = await preparePrescriptionCanvas(file);
      quality = prepared.quality;

      try {
        if (checkCancelled()) {
          throw new Error('OCR operation cancelled by user.');
        }

        const ocrResult = await recognizeCanvas(prepared.canvas, {
          lang,
          pageNumber: 1,
          onProgress,
          checkCancelled
        });

        // Attach visual line region snippets for human side-by-side verification
        const enrichedLines = (ocrResult.lines || []).map((line) => ({
          ...line,
          cropDataUrl: cropLineDataUrl(prepared.canvas, line.bbox)
        }));

        pages = [
          {
            pageNumber: 1,
            source: 'image-prescription-ocr',
            text: ocrResult.text,
            confidence: ocrResult.confidence,
            lines: enrichedLines,
            words: ocrResult.words
          }
        ];
        rawText = ocrResult.text;
        source = 'image-prescription-ocr';
      } finally {
        prepared.cleanup();
      }
    }

    if (checkCancelled()) {
      throw new Error('OCR operation cancelled by user.');
    }

    if (onProgress) {
      onProgress({ phase: 'Structuring prescription review lines', progress: 0.96, pageNumber: 1, totalPages: pages.length || 1 });
    }

    const parsed = parseHandwrittenPrescription({
      pages,
      rawText,
      source,
      quality,
      confidenceThreshold
    });

    if (onProgress) {
      onProgress({ phase: 'Ready for clinician/patient review', progress: 1.0, pageNumber: 1, totalPages: pages.length || 1 });
    }

    return {
      fileName: file.name,
      fileType: validation.fileType === 'pdf' ? 'PDF' : 'Image',
      ...parsed
    };
  } finally {
    await terminateWorker();
  }
}

export default {
  processPrescriptionFile,
  cancelPrescriptionOcr
};
