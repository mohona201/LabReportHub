import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseCandidateRowFromLine,
  extractMetadataCandidates,
  parseMedicalDocument
} from '../src/services/ocr/medicalReportParser.js';

test('parseCandidateRowFromLine parses standard decimal parameter with range and unit', () => {
  const line = 'Hemoglobin 13.5 g/dL 12.0 - 16.0 Normal';
  const row = parseCandidateRowFromLine(line, 1, 95);

  assert.ok(row, 'Should parse candidate row');
  assert.equal(row.parameterName, 'Hemoglobin');
  assert.equal(row.value, '13.5');
  assert.equal(row.unit, 'g/dL');
  assert.equal(row.referenceRange, '12.0 - 16.0');
  assert.equal(row.reportedFlag, 'Normal');
  assert.equal(row.ocrConfidence, 95);
  assert.equal(row.needsReview, true);
});

test('parseCandidateRowFromLine parses cutoff range (< 200) and integer value', () => {
  const line = 'Total Cholesterol 185 mg/dL < 200';
  const row = parseCandidateRowFromLine(line, 1, 90);

  assert.ok(row);
  assert.equal(row.parameterName, 'Total Cholesterol');
  assert.equal(row.value, '185');
  assert.equal(row.unit, 'mg/dL');
  assert.equal(row.referenceRange, '< 200');
  assert.equal(row.needsReview, true);
});

test('parseCandidateRowFromLine handles high status flag correctly', () => {
  const line = 'Fasting Blood Sugar 145 mg/dL 70 - 99 High';
  const row = parseCandidateRowFromLine(line, 1, 92);

  assert.ok(row);
  assert.equal(row.parameterName, 'Fasting Blood Sugar');
  assert.equal(row.value, '145');
  assert.equal(row.reportedFlag, 'High');
});

test('parseCandidateRowFromLine handles low status flag correctly', () => {
  const line = 'Potassium 2.8 mmol/L 3.5 - 5.1 Low';
  const row = parseCandidateRowFromLine(line, 1, 88);

  assert.ok(row);
  assert.equal(row.parameterName, 'Potassium');
  assert.equal(row.value, '2.8');
  assert.equal(row.reportedFlag, 'Low');
});

test('parseCandidateRowFromLine handles exponential units like 10^3/uL', () => {
  const line = 'Platelet Count 240 10^3/uL 150 - 450 Normal';
  const row = parseCandidateRowFromLine(line, 1, 94);

  assert.ok(row);
  assert.equal(row.parameterName, 'Platelet Count');
  assert.equal(row.value, '240');
  assert.equal(row.unit, '10^3/uL');
  assert.equal(row.referenceRange, '150 - 450');
});

test('parseCandidateRowFromLine filters out noise, demographic lines, and footers', () => {
  assert.equal(parseCandidateRowFromLine('Patient Name: John Doe'), null);
  assert.equal(parseCandidateRowFromLine('Age / Gender: 45 Yrs / Male'), null);
  assert.equal(parseCandidateRowFromLine('Referred By: Dr. Smith, MD'), null);
  assert.equal(parseCandidateRowFromLine('Page 1 of 2'), null);
  assert.equal(parseCandidateRowFromLine('All rights reserved.'), null);
});

test('extractMetadataCandidates identifies clinic, report title, and date', () => {
  const lines = [
    'Metro Health Diagnostic Center',
    'Department of Clinical Pathology',
    'Date: 2026-03-15',
    'Patient Name: Jane Doe',
    'Complete Blood Count',
    'Investigation Parameter Observed Value'
  ];

  const meta = extractMetadataCandidates(lines);
  assert.equal(meta.diagnosticCenter, 'Metro Health Diagnostic Center');
  assert.equal(meta.reportTitle, 'Complete Blood Count');
  assert.equal(meta.testDate, '2026-03-15');
});

test('parseMedicalDocument produces structured candidates and retains unmatched lines', () => {
  const samplePages = [
    {
      pageNumber: 1,
      confidence: 90,
      lines: [
        { text: 'Metro Health Diagnostic Center', confidence: 95 },
        { text: 'Date: 2026-03-15', confidence: 95 },
        { text: 'Complete Blood Count', confidence: 92 },
        { text: 'Hemoglobin 13.5 g/dL 12.0 - 16.0 Normal', confidence: 95 },
        { text: 'Glucose 96 mg/dL 70 - 99 Normal', confidence: 94 },
        { text: 'Clinical specimen was analyzed under standardized protocol', confidence: 85 }
      ]
    }
  ];

  const result = parseMedicalDocument({ pages: samplePages, source: 'image-ocr' });

  assert.equal(result.pageCount, 1);
  assert.equal(result.metadataCandidates.reportTitle, 'Complete Blood Count');
  assert.equal(result.metadataCandidates.diagnosticCenter, 'Metro Health Diagnostic Center');
  assert.equal(result.metadataCandidates.testDate, '2026-03-15');
  assert.equal(result.resultCandidates.length, 2);

  assert.equal(result.resultCandidates[0].parameterName, 'Hemoglobin');
  assert.equal(result.resultCandidates[0].value, '13.5');
  assert.equal(result.resultCandidates[1].parameterName, 'Glucose');
  assert.equal(result.resultCandidates[1].value, '96');

  // Verify unmatched commentary line is retained for manual review
  assert.ok(result.unmatchedLines.some(u => u.text.includes('Clinical specimen')));
  assert.equal(result.warnings.length, 0);
});

test('parseMedicalDocument safely handles empty pages with clear warning', () => {
  const result = parseMedicalDocument({ pages: [{ pageNumber: 1, text: '', lines: [] }] });
  assert.equal(result.resultCandidates.length, 0);
  assert.ok(result.warnings.some(w => w.includes('OCR engine completed without recognizing any text')));
});

test('parseCandidateRowFromLine flags cutoff intervals and exponential units accurately', () => {
  const highChol = parseCandidateRowFromLine('Total Cholesterol 240 mg/dL < 200', 1, 95);
  assert.ok(highChol);
  assert.equal(highChol.reportedFlag, 'High');

  const highA1c = parseCandidateRowFromLine('HbA1c 6.4 % <= 5.7', 1, 95);
  assert.ok(highA1c);
  assert.equal(highA1c.reportedFlag, 'High');

  const lowHdl = parseCandidateRowFromLine('HDL Cholesterol 32 mg/dL > 40', 1, 95);
  assert.ok(lowHdl);
  assert.equal(lowHdl.reportedFlag, 'Low');

  const expWbc = parseCandidateRowFromLine('WBC Count 7.5 10*3/uL 4.0 - 11.0', 1, 94);
  assert.ok(expWbc);
  assert.equal(expWbc.unit, '10*3/uL');
  assert.equal(expWbc.reportedFlag, 'Normal');
});

