/**
 * In-Browser OCR Pipeline for LabReportHub
 * Integrates Tesseract.js 7.0.0 (Web Worker / WebAssembly) and Mozilla PDF.js 6.4.299
 * Runs 100% locally on the user's device without transmitting document bytes to third parties.
 */

import { validateDocumentFile, prepareImageCanvas } from './imagePreprocessor.js';
import { recognizeCanvas, terminateWorker } from './browserOcrService.js';
import { processPdfDocument } from './pdfInputService.js';
import { parseMedicalDocument } from './medicalReportParser.js';
import { processPrescriptionFile, cancelPrescriptionOcr } from './prescriptionOcrService.js';
import { LOW_CONFIDENCE_BANNER, parseHandwrittenPrescription } from './prescriptionParser.js';

let isCancellationRequested = false;

/**
 * Checks whether browser environment supports Web Worker, WebAssembly, and Canvas.
 */
export function isOcrSupported() {
  if (typeof window === 'undefined') return false;
  const hasWorker = typeof window.Worker !== 'undefined';
  const hasWasm = typeof window.WebAssembly !== 'undefined';
  const hasCanvas = typeof document !== 'undefined' && typeof document.createElement === 'function';
  return hasWorker && hasWasm && hasCanvas;
}

/**
 * Browser-based OCR is built-in and self-contained; no external API key or cloud provider required.
 */
export function isOcrConfigured() {
  return true;
}

/**
 * Request cancellation of active OCR task.
 */
export function cancelCurrentOcr() {
  isCancellationRequested = true;
  terminateWorker().catch(() => {});
}

/**
 * Main OCR entry point: Accepts a browser File or Blob, routes between image and PDF,
 * recognizes text locally, and parses candidate medical test rows.
 */
export async function processDocumentFile(file, options = {}) {
  const {
    lang = 'eng',
    onProgress = null
  } = options;

  isCancellationRequested = false;
  const checkCancelled = () => isCancellationRequested;

  // 1. Validate file format and size
  const validation = await validateDocumentFile(file);

  if (checkCancelled()) {
    throw new Error('OCR operation cancelled by user.');
  }

  let pages = [];
  let rawText = '';
  let source = 'image-ocr';
  let pageCount = 1;

  try {
    if (validation.fileType === 'pdf') {
      // PDF Route: Process page-by-page using PDF.js and Tesseract for scanned pages
      const pdfResult = await processPdfDocument(file, {
        lang,
        onProgress,
        checkCancelled
      });

      pages = pdfResult.pages;
      rawText = pdfResult.rawText;
      source = pdfResult.source;
      pageCount = pdfResult.pageCount;
    } else {
      // Image Route (JPG, JPEG, PNG): Prepare canvas and recognize with Tesseract
      if (onProgress) {
        onProgress({ phase: 'Preprocessing image', progress: 0.1, pageNumber: 1, totalPages: 1 });
      }

      const prepared = await prepareImageCanvas(file);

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

        pages = [
          {
            pageNumber: 1,
            source: 'image-ocr',
            text: ocrResult.text,
            confidence: ocrResult.confidence,
            lines: ocrResult.lines,
            words: ocrResult.words
          }
        ];
        rawText = ocrResult.text;
        source = 'image-ocr';
        pageCount = 1;
      } finally {
        prepared.cleanup();
      }
    }

    if (checkCancelled()) {
      throw new Error('OCR operation cancelled by user.');
    }

    if (onProgress) {
      onProgress({ phase: 'Extracting candidate test rows', progress: 0.95, pageNumber: pageCount, totalPages: pageCount });
    }

    // Step 3: Generic conservative parsing of metadata and test results
    const parsed = parseMedicalDocument({ pages, rawText, source });

    if (onProgress) {
      onProgress({ phase: 'Ready for review', progress: 1.0, pageNumber: pageCount, totalPages: pageCount });
    }

    return {
      fileName: file.name,
      fileType: validation.fileType === 'pdf' ? 'PDF' : 'Image',
      source: parsed.source,
      pageCount: parsed.pageCount,
      rawText: parsed.rawText,
      pages: parsed.pages,
      metadataCandidates: parsed.metadataCandidates,
      resultCandidates: parsed.resultCandidates,
      unmatchedLines: parsed.unmatchedLines,
      warnings: parsed.warnings
    };
  } finally {
    // Terminate worker to free WebAssembly and worker memory
    await terminateWorker();
  }
}

export {
  validateDocumentFile,
  prepareImageCanvas,
  recognizeCanvas,
  processPdfDocument,
  parseMedicalDocument,
  processPrescriptionFile,
  cancelPrescriptionOcr,
  parseHandwrittenPrescription,
  LOW_CONFIDENCE_BANNER
};

export default {
  processDocumentFile,
  processPrescriptionFile,
  isOcrSupported,
  isOcrConfigured,
  cancelCurrentOcr,
  cancelPrescriptionOcr
};
