/**
 * Math and Parameter Comparison Utilities for Medical Test Values
 * Adheres strictly to non-diagnostic calculation guidelines:
 * - Never divides by zero
 * - Never silently compares incompatible units
 * - Rejects non-numeric strings safely
 */

/**
 * Clean and parse a numeric value from user/extracted report string.
 * Strips formatting commas, trims spaces, handles common decimal separators.
 * Returns NaN if string contains non-numeric characters (excluding valid decimal).
 */
export function parseNumericValue(val) {
  if (val === null || val === undefined) return NaN;
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  
  const cleaned = String(val).replace(/,/g, '').trim();
  if (cleaned === '') return NaN;
  
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : NaN;
}

/**
 * Verify whether two parameter units are mathematically and clinically comparable directly.
 * Without explicit verified conversion factors, different unit strings are treated as incompatible.
 */
export function areUnitsCompatible(unitA, unitB) {
  if (!unitA && !unitB) return true;
  if (!unitA || !unitB) return false;
  
  const normA = String(unitA).trim().toLowerCase();
  const normB = String(unitB).trim().toLowerCase();
  
  return normA === normB;
}

/**
 * Calculate absolute difference between baseline and current value.
 * Returns null if either value is non-numeric, missing, or units are incompatible.
 */
export function calculateDifference(baselineVal, currentVal, unitA = null, unitB = null) {
  if (unitA !== null && unitB !== null && !areUnitsCompatible(unitA, unitB)) {
    return {
      difference: null,
      error: 'incompatible_units',
      message: 'Units are different and cannot be compared directly.'
    };
  }

  const base = parseNumericValue(baselineVal);
  const curr = parseNumericValue(currentVal);

  if (Number.isNaN(base) || Number.isNaN(curr)) {
    return {
      difference: null,
      error: 'non_numeric',
      message: 'One or both values are non-numeric.'
    };
  }

  const diff = Number((curr - base).toFixed(2));
  return {
    difference: diff,
    error: null,
    message: diff > 0 ? `+${diff}` : `${diff}`
  };
}

/**
 * Calculate percentage change from baseline value: ((current - baseline) / baseline) * 100.
 * Strictly prevents division by zero.
 */
export function calculatePercentageChange(baselineVal, currentVal, unitA = null, unitB = null) {
  if (unitA !== null && unitB !== null && !areUnitsCompatible(unitA, unitB)) {
    return {
      percentChange: null,
      error: 'incompatible_units',
      message: 'Incompatible units'
    };
  }

  const base = parseNumericValue(baselineVal);
  const curr = parseNumericValue(currentVal);

  if (Number.isNaN(base) || Number.isNaN(curr)) {
    return {
      percentChange: null,
      error: 'non_numeric',
      message: 'Non-numeric value'
    };
  }

  // Handle zero baseline to avoid division by zero / Infinity
  if (base === 0) {
    if (curr === 0) {
      return {
        percentChange: 0,
        error: null,
        message: '0.0%'
      };
    }
    return {
      percentChange: null,
      error: 'zero_baseline',
      message: 'Cannot calculate % change from zero baseline'
    };
  }

  const pct = Number((((curr - base) / Math.abs(base)) * 100).toFixed(1));
  const formatted = pct > 0 ? `+${pct}%` : `${pct}%`;

  return {
    percentChange: pct,
    error: null,
    message: formatted
  };
}

