import test from 'node:test';
import assert from 'node:assert/strict';

import {
  detectSignature,
  validateDocumentFile
} from '../src/services/ocr/imagePreprocessor.js';
import {
  LOW_CONFIDENCE_BANNER,
  extractExplicitPrescriptionTokens,
  extractPrescriptionMetadata,
  parseHandwrittenPrescription
} from '../src/services/ocr/prescriptionParser.js';
import { trySpecializedPrescriptionEndpoint } from '../src/services/ocr/prescriptionOcrService.js';
import { parseMedicalDocument } from '../src/services/ocr/medicalReportParser.js';

test('Specialized Handwritten Prescription OCR & Safety Unit Tests', async (t) => {
  await t.test('1. Extended image signature detection supports Dataset 1 WEBP/GIF/BMP containers while still rejecting EXE spoofs', async () => {
    const exeBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00, 0x04, 0x00, 0x00, 0x00]);
    assert.equal(detectSignature(exeBytes, { allowExtendedImages: true }), null);

    // RIFF....WEBP magic header
    const webpBytes = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);
    assert.equal(detectSignature(webpBytes, { allowExtendedImages: false }), null);
    assert.equal(detectSignature(webpBytes, { allowExtendedImages: true }), 'image');

    // GIF89a magic header
    const gifBytes = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00]);
    assert.equal(detectSignature(gifBytes, { allowExtendedImages: true }), 'image');

    const webpFile = new File([webpBytes], 'rx_010.webp', { type: 'image/webp' });
    await assert.rejects(validateDocumentFile(webpFile, { allowExtendedImages: false }), /Unsupported/);
    const okCheck = await validateDocumentFile(webpFile, { allowExtendedImages: true });
    assert.equal(okCheck.fileType, 'image');
  });

  await t.test('2. Conservative token extraction never invents missing dosages, frequencies, or durations', () => {
    const partial = extractExplicitPrescriptionTokens('Tab Amoxicillin');
    assert.equal(partial.candidateType, 'medication_or_regimen');
    assert.equal(partial.medicationCandidate, 'Amoxicillin');
    assert.equal(partial.dosageCandidate, '');
    assert.equal(partial.frequencyCandidate, '');
    assert.equal(partial.durationCandidate, '');

    const full = extractExplicitPrescriptionTokens('Tab Azithromycin 500 mg 1+0+0 x 5 days');
    assert.equal(full.medicationCandidate, 'Azithromycin');
    assert.equal(full.dosageCandidate, '500 mg');
    assert.equal(full.frequencyCandidate, '1+0+0');
    assert.match(full.durationCandidate, /5 days/i);

    const prefixedCap = extractExplicitPrescriptionTokens('Cap. Amoxicillin 250mg twice daily');
    assert.equal(prefixedCap.medicationCandidate, 'Amoxicillin');
    assert.equal(prefixedCap.dosageCandidate, '250mg');
  });

  await t.test('3. Low-confidence and empty prescription OCR results force LOW_CONFIDENCE_BANNER & reviewRequired', () => {
    const emptyResult = parseHandwrittenPrescription({ pages: [], rawText: '' });
    assert.equal(emptyResult.documentMode, 'prescription');
    assert.equal(emptyResult.reviewRequired, true);
    assert.equal(emptyResult.processingStatus, 'needs_review');
    assert.equal(emptyResult.lowConfidenceBanner, LOW_CONFIDENCE_BANNER);

    const lowConf = parseHandwrittenPrescription({
      pages: [
        {
          pageNumber: 1,
          confidence: 42,
          text: 'Rx Tab Met... 500mg',
          lines: [{ text: 'Rx Tab Met... 500mg', confidence: 42, bbox: { x0: 10, y0: 10, x1: 200, y1: 45 } }]
        }
      ],
      rawText: 'Rx Tab Met... 500mg'
    });
    assert.equal(lowConf.averageConfidence, 42);
    assert.equal(lowConf.processingStatus, 'needs_review');
    assert.equal(lowConf.recognizedLines[0].lowConfidence, true);
    assert.ok(lowConf.warnings.includes(LOW_CONFIDENCE_BANNER));
  });

  await t.test('4. Metadata detection extracts doctor/clinic/non-future dates cleanly without corrupting future dates', () => {
    const meta = extractPrescriptionMetadata([
      'Dr. Rahman Medical Chamber',
      'Dhaka Care Clinic',
      'Date: 2025-11-10',
      'Date: 2099-01-01'
    ]);
    assert.equal(meta.doctorName, 'Dr. Rahman Medical Chamber');
    assert.equal(meta.clinicName, 'Dhaka Care Clinic');
    assert.equal(meta.prescriptionDate, '2025-11-10');
  });

  await t.test('5. Existing general medical report parser remains intact for printed laboratory panels', () => {
    const labParsed = parseMedicalDocument({
      pages: [
        {
          pageNumber: 1,
          confidence: 95,
          text: 'Evercare Hospital\nComplete Blood Count\nHemoglobin 13.8 g/dL 13.0 - 17.0',
          lines: [
            { text: 'Evercare Hospital', confidence: 96 },
            { text: 'Complete Blood Count', confidence: 95 },
            { text: 'Hemoglobin 13.8 g/dL 13.0 - 17.0', confidence: 94 }
          ]
        }
      ]
    });
    assert.equal(labParsed.metadataCandidates.reportTitle, 'Complete Blood Count');
    assert.equal(labParsed.resultCandidates[0].parameterName, 'Hemoglobin');
    assert.equal(labParsed.resultCandidates[0].value, '13.8');
  });

  await t.test('6. Optional specialized OCR endpoint bridge returns null safely when unconfigured or offline without breaking WebAssembly fallback', async () => {
    assert.equal(await trySpecializedPrescriptionEndpoint(null, {}), null);
    assert.equal(await trySpecializedPrescriptionEndpoint({ toDataURL: () => 'data:image/png;base64,' }, { specializedServerUrl: 'http://127.0.0.1:8091' }), null);
  });
});
