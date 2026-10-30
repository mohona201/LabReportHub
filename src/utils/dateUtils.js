/**
 * Date and Temporal Handling Utilities
 * Preserves date-only semantics (YYYY-MM-DD) to prevent off-by-one UTC day shifts.
 * Validates clinical test dates, vaccine schedules, and reminder lead times.
 */

export const SRS_LEAD_TIME_OPTIONS = [
  'Same day',
  '1 day',
  '3 days',
  '1 week',
  '1 month'
];

/**
 * Returns today's date formatted as YYYY-MM-DD in the local timezone.
 */
export function getLocalTodayIso() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parse a YYYY-MM-DD string into a pure Date object set to local midnight.
 */
export function parseIsoDateOnly(isoString) {
  if (!isoString) return null;
  const parts = String(isoString).split('T')[0].split('-');
  if (parts.length !== 3) return null;
  const [year, month, day] = parts.map(Number);
  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) return null;
  return new Date(year, month - 1, day, 0, 0, 0, 0);
}

/**
 * Parses diverse human or OCR date formats into standard YYYY-MM-DD.
 */
export function parseDateToIso(dateStr) {
  if (!dateStr) return null;
  const clean = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean;

  // DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = clean.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0');
    const month = dmyMatch[2].padStart(2, '0');
    let year = dmyMatch[3];
    if (year.length === 2) year = `20${year}`;
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(clean);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  return null;
}

/**
 * Validate that a given date is not in the future relative to local midnight.
 */
export function isDateInFuture(isoDate) {
  const d = parseIsoDateOnly(isoDate);
  if (!d) return false;
  const today = parseIsoDateOnly(getLocalTodayIso());
  return d.getTime() > today.getTime();
}

/**
 * Validate that dateAfter is strictly greater than dateBefore.
 */
export function isDateAfter(dateBefore, dateAfter) {
  const b = parseIsoDateOnly(dateBefore);
  const a = parseIsoDateOnly(dateAfter);
  if (!b || !a) return false;
  return a.getTime() > b.getTime();
}

/**
 * Calculate the advance notice trigger date based on due date and SRS lead-time.
 */
export function calculateAdvanceNoticeDate(dueDateIso, leadTime) {
  const due = parseIsoDateOnly(dueDateIso);
  if (!due) return null;

  const noticeDate = new Date(due.getTime());

  switch (leadTime) {
    case 'Same day':
      // 0 days before
      break;
    case '1 day':
      noticeDate.setDate(noticeDate.getDate() - 1);
      break;
    case '3 days':
      noticeDate.setDate(noticeDate.getDate() - 3);
      break;
    case '1 week':
      noticeDate.setDate(noticeDate.getDate() - 7);
      break;
    case '1 month':
      noticeDate.setMonth(noticeDate.getMonth() - 1);
      break;
    default:
      noticeDate.setDate(noticeDate.getDate() - 7); // Fallback to 1 week
  }

  const year = noticeDate.getFullYear();
  const month = String(noticeDate.getMonth() + 1).padStart(2, '0');
  const day = String(noticeDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Format an ISO date (YYYY-MM-DD) into a human-readable string (e.g. "Oct 05, 2026").
 */
export function formatDisplayDate(isoDate, locale = 'en-US') {
  const d = parseIsoDateOnly(isoDate);
  if (!d) return isoDate || '—';
  
  return d.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: '2-digit'
  });
}
