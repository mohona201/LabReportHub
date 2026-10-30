import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNumericValue,
  areUnitsCompatible,
  calculateDifference,
  calculatePercentageChange
} from '../src/utils/mathUtils.js';

test('parseNumericValue parses valid numbers and numbers with commas', () => {
  assert.equal(parseNumericValue(13.5), 13.5);
  assert.equal(parseNumericValue('13.5'), 13.5);
  assert.equal(parseNumericValue('250,000'), 250000);
  assert.equal(parseNumericValue(' 7,200 '), 7200);
  assert.equal(parseNumericValue(0), 0);
  assert.equal(parseNumericValue('0'), 0);
});

test('parseNumericValue safely returns NaN for invalid strings or null', () => {
  assert.ok(Number.isNaN(parseNumericValue(null)));
  assert.ok(Number.isNaN(parseNumericValue(undefined)));
  assert.ok(Number.isNaN(parseNumericValue('')));
  assert.ok(Number.isNaN(parseNumericValue('N/A')));
  assert.ok(Number.isNaN(parseNumericValue('Positive')));
});

test('areUnitsCompatible verifies identical units and flags mismatches', () => {
  assert.equal(areUnitsCompatible('g/dL', 'g/dL'), true);
  assert.equal(areUnitsCompatible('mg/dL', 'MG/DL'), true);
  assert.equal(areUnitsCompatible('g/dL', 'mg/dL'), false);
  assert.equal(areUnitsCompatible('%', 'g/dL'), false);
  assert.equal(areUnitsCompatible('million/µL', '/µL'), false);
});

test('calculateDifference calculates absolute difference safely', () => {
  const result1 = calculateDifference('11.3', '13.5', 'g/dL', 'g/dL');
  assert.equal(result1.error, null);
  assert.equal(result1.difference, 2.2);
  assert.equal(result1.message, '+2.2');

  const result2 = calculateDifference('14.0', '13.5', 'g/dL', 'g/dL');
  assert.equal(result2.error, null);
  assert.equal(result2.difference, -0.5);
  assert.equal(result2.message, '-0.5');
});

test('calculateDifference handles non-numeric and incompatible units', () => {
  const incompatible = calculateDifference('100', '110', 'mg/dL', 'g/dL');
  assert.equal(incompatible.error, 'incompatible_units');
  assert.equal(incompatible.difference, null);

  const nonNumeric = calculateDifference('Negative', 'Positive', 'unit', 'unit');
  assert.equal(nonNumeric.error, 'non_numeric');
  assert.equal(nonNumeric.difference, null);
});

test('calculatePercentageChange calculates valid percentage shifts', () => {
  const res1 = calculatePercentageChange('100', '125', 'mg/dL', 'mg/dL');
  assert.equal(res1.error, null);
  assert.equal(res1.percentChange, 25.0);
  assert.equal(res1.message, '+25%');

  const res2 = calculatePercentageChange('200', '150', 'mg/dL', 'mg/dL');
  assert.equal(res2.error, null);
  assert.equal(res2.percentChange, -25.0);
  assert.equal(res2.message, '-25%');
});

test('calculatePercentageChange strictly prevents division by zero', () => {
  const zeroBase = calculatePercentageChange('0', '10', 'g/dL', 'g/dL');
  assert.equal(zeroBase.error, 'zero_baseline');
  assert.equal(zeroBase.percentChange, null);
  assert.notEqual(zeroBase.percentChange, Infinity);

  const bothZero = calculatePercentageChange('0', '0', 'g/dL', 'g/dL');
  assert.equal(bothZero.error, null);
  assert.equal(bothZero.percentChange, 0);
});

test('calculatePercentageChange handles incompatible units and missing values', () => {
  const badUnits = calculatePercentageChange('10', '12', 'g/dL', '%');
  assert.equal(badUnits.error, 'incompatible_units');
  assert.equal(badUnits.percentChange, null);

  const missing = calculatePercentageChange(null, '12', 'g/dL', 'g/dL');
  assert.equal(missing.error, 'non_numeric');
  assert.equal(missing.percentChange, null);
});

