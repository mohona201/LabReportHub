/**
 * In-Browser Tesseract.js Worker Service
 * Runs Tesseract OCR locally in a Web Worker using WebAssembly.
 * Configured strictly with same-origin static assets: workerPath, corePath, and langPath.
 */

import { createWorker } from 'tesseract.js';

let activeWorkerInstance = null;
let activeWorkerLang = null;

/**
 * Returns worker configuration paths relative to application base origin.
 */
export function getOcrAssetPaths() {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return {
    workerPath: `${origin}/ocr/worker.min.js`,
    corePath: `${origin}/ocr/tesseract-core`,
    langPath: `${origin}/ocr/lang-data`,
    gzip: true
  };
}

/**
 * Creates or reuses a Tesseract worker configured with same-origin assets.
 */
export async function getOrCreateWorker(lang = 'eng', onProgress = null) {
  // If an active worker exists for the requested language, reuse it
  if (activeWorkerInstance && activeWorkerLang === lang) {
    return activeWorkerInstance;
  }

  // Terminate previous worker if language changed
  if (activeWorkerInstance) {
    await terminateWorker();
  }

  const paths = getOcrAssetPaths();

  // Custom logger forwarding only status and numeric percentage to progress callback.
  // Strictly avoids logging patient text, document bytes, or medical values.
  const workerLogger = (message) => {
    if (!onProgress || !message) return;
    const progress = typeof message.progress === 'number' ? message.progress : 0;
    onProgress({
      phase: message.status || 'loading OCR engine',
      progress: Math.min(1, Math.max(0, progress))
    });
  };

  const worker = await createWorker(lang, 1, {
    workerPath: paths.workerPath,
    corePath: paths.corePath,
    langPath: paths.langPath,
    gzip: paths.gzip,
    logger: workerLogger,
    errorHandler: (err) => {
      console.warn('OCR engine notice:', err?.message || err);
    }
  });

  activeWorkerInstance = worker;
  activeWorkerLang = lang;
  return worker;
}

/**
 * Terminates the active Tesseract worker and releases memory.
 */
export async function terminateWorker() {
  if (activeWorkerInstance) {
    const worker = activeWorkerInstance;
    activeWorkerInstance = null;
    activeWorkerLang = null;
    try {
      await worker.terminate();
    } catch (err) {
      console.warn('Worker termination cleanup notice:', err.message);
    }
  }
}

/**
 * Recognizes text from a prepared canvas or image source using the local Tesseract worker.
 * Returns text, confidence score, lines, and words.
 */
export async function recognizeCanvas(canvas, options = {}) {
  const {
    lang = 'eng',
    pageNumber = 1,
    onProgress = null,
    checkCancelled = null
  } = options;

  if (checkCancelled && checkCancelled()) {
    throw new Error('OCR operation cancelled by user.');
  }

  const worker = await getOrCreateWorker(lang, (m) => {
    if (onProgress) {
      onProgress({
        ...m,
        pageNumber
      });
    }
  });

  if (checkCancelled && checkCancelled()) {
    throw new Error('OCR operation cancelled by user.');
  }

  // Execute recognition requesting structured blocks
  const result = await worker.recognize(canvas, {}, {
    text: true,
    blocks: true
  });

  if (checkCancelled && checkCancelled()) {
    throw new Error('OCR operation cancelled by user.');
  }

  const data = result?.data || {};
  const rawText = (data.text || '').trim();
  const confidence = typeof data.confidence === 'number' ? Math.round(data.confidence) : 0;

  // Extract structured lines
  const lines = (data.lines || []).map(line => ({
    text: (line.text || '').trim(),
    confidence: typeof line.confidence === 'number' ? Math.round(line.confidence) : confidence,
    bbox: line.bbox ? {
      x0: line.bbox.x0,
      y0: line.bbox.y0,
      x1: line.bbox.x1,
      y1: line.bbox.y1
    } : null
  })).filter(l => l.text.length > 0);

  // Extract structured words
  const words = (data.words || []).map(w => ({
    text: (w.text || '').trim(),
    confidence: typeof w.confidence === 'number' ? Math.round(w.confidence) : confidence,
    bbox: w.bbox ? {
      x0: w.bbox.x0,
      y0: w.bbox.y0,
      x1: w.bbox.x1,
      y1: w.bbox.y1
    } : null
  })).filter(w => w.text.length > 0);

  return {
    pageNumber,
    text: rawText,
    confidence,
    lines,
    words
  };
}

