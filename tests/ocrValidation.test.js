import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateDocumentFile,
  detectSignature,
  MAX_FILE_SIZE_BYTES
} from '../src/services/ocr/imagePreprocessor.js';

test('detectSignature identifies PDF, JPEG, and PNG magic byte headers', () => {
  // PDF: %PDF (0x25, 0x50, 0x44, 0x46)
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x37]);
  assert.equal(detectSignature(pdfBytes), 'pdf');

  // JPEG: 0xFF, 0xD8, 0xFF
  const jpegBytes = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10]);
  assert.equal(detectSignature(jpegBytes), 'image');

  // PNG: 0x89, 0x50, 0x4E, 0x47
  const pngBytes = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  assert.equal(detectSignature(pngBytes), 'image');

  // Unknown / Executable (e.g. MZ)
  const exeBytes = new Uint8Array([0x4D, 0x5A, 0x90, 0x00]);
  assert.equal(detectSignature(exeBytes), null);
});

test('validateDocumentFile rejects files exceeding 10 MB limit', async () => {
  const oversizedFile = {
    name: 'giant_scan.pdf',
    size: MAX_FILE_SIZE_BYTES + 1024,
    type: 'application/pdf'
  };

  await assert.rejects(
    async () => validateDocumentFile(oversizedFile),
    /exceeds the 10 MB limit/
  );
});

test('validateDocumentFile rejects unsupported file extensions and MIME types', async () => {
  const zipFile = {
    name: 'reports.zip',
    size: 50000,
    type: 'application/zip'
  };

  await assert.rejects(
    async () => validateDocumentFile(zipFile),
    /Unsupported file extension/
  );

  const exeFile = {
    name: 'malware.exe',
    size: 20000,
    type: 'application/x-msdownload'
  };

  await assert.rejects(
    async () => validateDocumentFile(exeFile),
    /Unsupported file extension/
  );
});

test('validateDocumentFile accepts valid PDF, JPG, and PNG files', async () => {
  const validPdf = {
    name: 'lab_report.pdf',
    size: 1024 * 1024,
    type: 'application/pdf'
  };
  const resPdf = await validateDocumentFile(validPdf);
  assert.equal(resPdf.isValid, true);
  assert.equal(resPdf.fileType, 'pdf');

  const validJpg = {
    name: 'scan.jpg',
    size: 500 * 1024,
    type: 'image/jpeg'
  };
  const resJpg = await validateDocumentFile(validJpg);
  assert.equal(resJpg.isValid, true);
  assert.equal(resJpg.fileType, 'image');
});

