import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeCsvCell, generateComparisonCsvString } from '../src/utils/csvExport.js';

test('escapeCsvCell formats null and undefined as empty quoted cell', () => {
  assert.equal(escapeCsvCell(null), '""');
  assert.equal(escapeCsvCell(undefined), '""');
});

test('escapeCsvCell handles numbers and plain strings', () => {
  assert.equal(escapeCsvCell(12.5), '"12.5"');
  assert.equal(escapeCsvCell('Hemoglobin'), '"Hemoglobin"');
});

test('escapeCsvCell correctly escapes commas, quotes, and newlines per RFC 4180', () => {
  // Comma
  assert.equal(escapeCsvCell('Comprehensive Metabolic Panel, Serum'), '"Comprehensive Metabolic Panel, Serum"');
  // Quotes (double quotes escaped by doubling them)
  assert.equal(escapeCsvCell('Blood "Special" Test'), '"Blood ""Special"" Test"');
  // Newlines
  assert.equal(escapeCsvCell('Line1\nLine2'), '"Line1\nLine2"');
  assert.equal(escapeCsvCell('Line1\r\nLine2'), '"Line1\r\nLine2"');
});

test('generateComparisonCsvString returns default header when inputs are empty', () => {
  const emptyCsv = generateComparisonCsvString([], []);
  assert.equal(emptyCsv, 'Parameter,Unit,Reference Range\n');
});

test('generateComparisonCsvString creates correctly structured comparison matrix', () => {
  const selectedReports = [
    {
      id: 'rep-1',
      testName: 'Complete Blood Count',
      isoDate: '2026-01-15',
      diagnosticCenter: 'Evercare Hospital'
    },
    {
      id: 'rep-2',
      testName: 'CBC Follow-up',
      isoDate: '2026-03-20',
      diagnosticCenter: 'Square Hospitals'
    }
  ];

  const alignedParameters = [
    {
      name: 'Hemoglobin',
      unit: 'g/dL',
      reference: '13.8 - 17.2',
      values: [
        { result: 14.2, unit: 'g/dL' },
        { result: 15.0, unit: 'g/dL' }
      ],
      diffResult: { difference: 0.8, message: '+0.80 g/dL' },
      pctResult: { percentageChange: 5.63, message: '+5.63%' }
    },
    {
      name: 'Platelets',
      unit: '10^3/uL',
      reference: '150 - 450',
      values: [
        { result: 220, unit: '10^3/uL' },
        { result: null, unit: '10^3/uL' }
      ],
      diffResult: { error: 'Missing value in one or more reports' },
      pctResult: { error: 'Missing value in one or more reports' }
    }
  ];

  const csvResult = generateComparisonCsvString(selectedReports, alignedParameters);
  const rows = csvResult.split('\r\n');

  assert.equal(rows.length, 3); // 1 header + 2 data rows

  // Verify header contains both report metadata identifiers
  assert.match(rows[0], /Complete Blood Count/);
  assert.match(rows[0], /Evercare Hospital/);
  assert.match(rows[0], /CBC Follow-up/);
  assert.match(rows[0], /Square Hospitals/);
  assert.match(rows[0], /Delta/);
  assert.match(rows[0], /Percentage Change/);

  // Verify first parameter row
  assert.match(rows[1], /Hemoglobin/);
  assert.match(rows[1], /14.2 g\/dL/);
  assert.match(rows[1], /15 g\/dL/);
  assert.match(rows[1], /\+0.80 g\/dL/);
  assert.match(rows[1], /\+5.63%/);

  // Verify second parameter row handles missing report value gracefully
  assert.match(rows[2], /Platelets/);
  assert.match(rows[2], /220 10\^3\/uL/);
  assert.match(rows[2], /—/);
  assert.match(rows[2], /Missing value/);
});

