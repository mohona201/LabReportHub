/**
 * PDF Processing Service using Mozilla PDF.js 6.4.299
 * Extracts native embedded text where available; renders scanned pages to canvas for Tesseract OCR.
 */

import * as pdfjsLib from 'pdfjs-dist/build/pdf.mjs';
import { recognizeCanvas } from './browserOcrService.js';

// Configure PDF.js worker path to point to same-origin public asset
if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  const origin = window.location.origin;
  pdfjsLib.GlobalWorkerOptions.workerSrc = `${origin}/pdf/pdf.worker.min.mjs`;
}

/**
 * Loads and inspects a PDF document in browser memory.
 */
export async function loadPdfDocument(fileOrBuffer) {
  let arrayBuffer;
  if (fileOrBuffer instanceof ArrayBuffer) {
    arrayBuffer = fileOrBuffer;
  } else if (typeof fileOrBuffer?.arrayBuffer === 'function') {
    arrayBuffer = await fileOrBuffer.arrayBuffer();
  } else {
    throw new Error('Invalid PDF input. Expected File, Blob, or ArrayBuffer.');
  }

  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(arrayBuffer),
      useWorkerFetch: true,
      isEvalSupported: false,
      useSystemFonts: true
    });

    const pdfDoc = await loadingTask.promise;
    return pdfDoc;
  } catch (err) {
    if (err?.name === 'PasswordException') {
      throw new Error('Password-protected PDFs are not supported. Please remove the password and try again.');
    }
    throw new Error(`Failed to read PDF document: ${err.message || 'Malformed PDF.'}`);
  }
}

/**
 * Evaluates whether extracted native PDF text is usable or whether raster OCR is required.
 */
export function isNativeTextUsable(extractedText, minCharThreshold = 40) {
  if (!extractedText || typeof extractedText !== 'string') return false;
  const trimmed = extractedText.trim();
  if (trimmed.length < minCharThreshold) return false;

  // Count printable alphanumeric characters
  const alphaNumericMatches = trimmed.match(/[a-zA-Z0-9]/g);
  if (!alphaNumericMatches || alphaNumericMatches.length < 25) return false;

  return true;
}

/**
 * Reconstructs lines from PDF.js text items with approximate vertical and horizontal sorting.
 */
export function groupTextItemsIntoLines(items = []) {
  if (!items || items.length === 0) return { text: '', lines: [] };

  // Sort by Y descending (PDF coordinates have 0 at bottom), then X ascending
  const sorted = [...items].sort((a, b) => {
    const yA = a.transform ? a.transform[5] : 0;
    const yB = b.transform ? b.transform[5] : 0;
    const yDiff = yB - yA;
    if (Math.abs(yDiff) > 4) {
      return yDiff; // Different lines
    }
    const xA = a.transform ? a.transform[4] : 0;
    const xB = b.transform ? b.transform[4] : 0;
    return xA - xB;
  });

  const lineGroups = [];
  let currentGroup = [];
  let lastY = null;

  for (const item of sorted) {
    const itemText = (item.str || '').trim();
    if (!itemText) continue;

    const y = item.transform ? item.transform[5] : 0;
    if (lastY === null || Math.abs(lastY - y) <= 4) {
      currentGroup.push(itemText);
    } else {
      if (currentGroup.length > 0) {
        lineGroups.push(currentGroup.join(' '));
      }
      currentGroup = [itemText];
    }
    lastY = y;
  }

  if (currentGroup.length > 0) {
    lineGroups.push(currentGroup.join(' '));
  }

  const structuredLines = lineGroups.map(lineText => ({
    text: lineText,
    confidence: 100, // Native PDF text has 100% optical character extraction fidelity
    bbox: null
  }));

  const fullText = lineGroups.join('\n');
  return {
    text: fullText,
    lines: structuredLines
  };
}

/**
 * Processes a PDF document page-by-page.
 * Chooses native text extraction or renders page to canvas for Tesseract OCR.
 */
export async function processPdfDocument(fileOrBuffer, options = {}) {
  const {
    lang = 'eng',
    onProgress = null,
    checkCancelled = null,
    maxPages = 15
  } = options;

  const pdfDoc = await loadPdfDocument(fileOrBuffer);
  const numPages = pdfDoc.numPages;

  if (numPages === 0) {
    throw new Error('The selected PDF file contains 0 pages.');
  }

  const pagesToProcess = Math.min(numPages, maxPages);
  const pagesResults = [];
  let textPageCount = 0;
  let ocrPageCount = 0;

  for (let pageNum = 1; pageNum <= pagesToProcess; pageNum++) {
    if (checkCancelled && checkCancelled()) {
      throw new Error('PDF processing cancelled by user.');
    }

    if (onProgress) {
      onProgress({
        phase: `Processing page ${pageNum} of ${pagesToProcess}`,
        progress: (pageNum - 1) / pagesToProcess,
        pageNumber: pageNum,
        totalPages: pagesToProcess
      });
    }

    const page = await pdfDoc.getPage(pageNum);

    try {
      // Step 1: Try native text content extraction
      const textContent = await page.getTextContent();
      const grouped = groupTextItemsIntoLines(textContent.items);

      if (isNativeTextUsable(grouped.text)) {
        // Native text is usable!
        textPageCount++;
        pagesResults.push({
          pageNumber: pageNum,
          source: 'pdf-text',
          text: grouped.text,
          confidence: 100,
          lines: grouped.lines,
          words: []
        });
      } else {
        // Step 2: Native text absent or unreadable (scanned page) -> Render to canvas for OCR
        ocrPageCount++;
        if (checkCancelled && checkCancelled()) {
          throw new Error('PDF processing cancelled by user.');
        }

        if (onProgress) {
          onProgress({
            phase: `Rendering scanned page ${pageNum} for OCR`,
            progress: (pageNum - 0.5) / pagesToProcess,
            pageNumber: pageNum,
            totalPages: pagesToProcess
          });
        }

        // Render at up to 2.0x scale while proportionally capping the longest dimension at 2600px
        const baseViewport = page.getViewport({ scale: 1.0 });
        const maxDim = Math.max(baseViewport.width, baseViewport.height, 1);
        const targetScale = Math.min(2.0, 2600 / maxDim);
        const viewport = page.getViewport({ scale: targetScale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(viewport.width));
        canvas.height = Math.max(1, Math.round(viewport.height));

        const renderContext = {
          canvasContext: canvas.getContext('2d'),
          viewport
        };

        await page.render(renderContext).promise;

        const ocrResult = await recognizeCanvas(canvas, {
          lang,
          pageNumber: pageNum,
          onProgress,
          checkCancelled
        });

        pagesResults.push({
          pageNumber: pageNum,
          source: 'pdf-ocr',
          text: ocrResult.text,
          confidence: ocrResult.confidence,
          lines: ocrResult.lines,
          words: ocrResult.words
        });

        // Release canvas memory immediately
        canvas.width = 0;
        canvas.height = 0;
      }
    } finally {
      // Release PDF.js page resources immediately
      if (typeof page.cleanup === 'function') {
        page.cleanup();
      }
    }
  }

  // Determine overall document source classification
  let source = 'pdf-text';
  if (ocrPageCount > 0 && textPageCount === 0) {
    source = 'pdf-ocr';
  } else if (ocrPageCount > 0 && textPageCount > 0) {
    source = 'mixed-pdf';
  }

  const rawText = pagesResults.map(p => `--- Page ${p.pageNumber} (${p.source}) ---\n${p.text}`).join('\n\n');

  return {
    source,
    pageCount: pagesToProcess,
    totalPagesInFile: numPages,
    pages: pagesResults,
    rawText
  };
}

