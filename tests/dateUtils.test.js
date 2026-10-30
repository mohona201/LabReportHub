import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDateInFuture,
  isDateAfter,
  calculateAdvanceNoticeDate,
  formatDisplayDate,
  SRS_LEAD_TIME_OPTIONS,
  getLocalTodayIso
} from '../src/utils/dateUtils.js';

test('isDateInFuture correctly identifies past, today, and future dates', () => {
  assert.equal(isDateInFuture('2020-01-01'), false);
  assert.equal(isDateInFuture(getLocalTodayIso()), false);
  assert.equal(isDateInFuture('2099-12-31'), true);
});

test('isDateAfter ensures dateAfter is strictly greater than dateBefore', () => {
  assert.equal(isDateAfter('2026-01-01', '2026-01-02'), true);
  assert.equal(isDateAfter('2026-06-15', '2026-09-15'), true);
  assert.equal(isDateAfter('2026-05-10', '2026-05-10'), false);
  assert.equal(isDateAfter('2026-10-15', '2026-08-01'), false);
});

test('SRS lead time options match exactly the 5 specified options', () => {
  const expected = ['Same day', '1 day', '3 days', '1 week', '1 month'];
  assert.deepEqual(SRS_LEAD_TIME_OPTIONS, expected);
});

test('calculateAdvanceNoticeDate calculates correct notice dates for lead times', () => {
  const dueDate = '2027-01-15';

  assert.equal(calculateAdvanceNoticeDate(dueDate, 'Same day'), '2027-01-15');
  assert.equal(calculateAdvanceNoticeDate(dueDate, '1 day'), '2027-01-14');
  assert.equal(calculateAdvanceNoticeDate(dueDate, '3 days'), '2027-01-12');
  assert.equal(calculateAdvanceNoticeDate(dueDate, '1 week'), '2027-01-08');
  assert.equal(calculateAdvanceNoticeDate(dueDate, '1 month'), '2026-12-15');
});

test('formatDisplayDate formats valid ISO dates cleanly', () => {
  const formatted = formatDisplayDate('2026-10-05', 'en-US');
  assert.ok(formatted.includes('2026'));
  assert.ok(formatted.includes('Oct') || formatted.includes('10'));
});

