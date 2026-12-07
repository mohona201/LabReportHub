/**
 * Conservative Generic Medical Report Parser
 * Identifies metadata suggestions and candidate test-result rows from OCR text.
 * Never fabricates values; marks all candidate rows as needsReview: true.
 */

import { isDateInFuture, parseDateToIso } from '../../utils/dateUtils.js';

const COMMON_TEST_NAMES = [
  'Complete Blood Count',
  'CBC',
  'Lipid Profile',
  'Lipid Panel',
  'Comprehensive Metabolic Panel',
  'Basic Metabolic Panel',
  'Liver Function Test',
  'LFT',
  'Renal Function Test',
  'RFT',
  'Kidney Function Test',
  'Thyroid Profile',
  'Thyroid Function Test',
  'TFT',
  'Blood Glucose Test',
  'Fasting Blood Sugar',
  'Oral Glucose Tolerance Test',
  'HbA1c',
  'Urine Routine Examination',
  'Electrolytes Panel',
  'Serum Electrolytes',
  'Coagulation Profile',
  'Hemoglobin A1c'
];

const CLINIC_KEYWORDS = [
  'hospital',
  'diagnostic',
  'laboratory',
  'laboratories',
  'clinic',
  'pathology',
  'medical center',
  'healthcare',
  'health services',
  'specialized hospital'
];

const COMMON_UNITS = [
  'g/dl',
  'mg/dl',
  'mmol/l',
  'umol/l',
  '10^3/ul',
  '10^6/ul',
  '10*3/ul',
  '10*6/ul',
  'x10^3/ul',
  'x10^6/ul',
  'x10*3/ul',
  'x10*6/ul',
  '/ul',
  'ul',
  'fl',
  'pg',
  'miu/l',
  'uiu/ml',
  'u/l',
  'iu/l',
  'ng/ml',
  'ug/dl',
  'meq/l',
  'mm/hr',
  'cells/mcl',
  'mcg/dl',
  'pmol/l',
  'nmol/l',
  '%'
];

// Noise lines that should not be parsed as test results
const NOISE_PATTERNS = [
  /patient\s*(name|id|mrn|code)/i,
  /doctor|physician|referred\s*by/i,
  /age\s*[\/:]/i,
  /gender|sex\s*[\/:]/i,
  /sample\s*(date|time|type|collected)/i,
  /reporting\s*date/i,
  /page\s*\d+\s*(of|\/)\s*\d+/i,
  /test\s*name\s*(result|value|unit)/i,
  /parameter\s*(result|value|unit|reference)/i,
  /investigation\s*(result|unit|reference)/i,
  /signature|pathologist|technologist|director/i,
  /department|division|pathology\s*[•-]|plaza|suite|floor|road|avenue|street/i,
  /interpretation|note|comments|disclaimer/i,
  /all\s*rights\s*reserved/i
];

/**
 * Extracts metadata suggestions (reportTitle, diagnosticCenter, testDate) from raw lines.
 */
export function extractMetadataCandidates(allLines = []) {
  let reportTitle = '';
  let diagnosticCenter = '';
  let testDate = '';

  const cleanLines = allLines.slice(0, 20); // Metadata is typically in the first 20 lines

  // 1. Detect Diagnostic Center
  for (const line of cleanLines) {
    const lower = line.toLowerCase();
    if (CLINIC_KEYWORDS.some(kw => lower.includes(kw))) {
      // Remove trailing contact info or address markers
      const cleaned = line
        .replace(/(tel|phone|email|website|address|road|lane|hotline).*$/i, '')
        .trim();
      if (cleaned.length >= 4 && cleaned.length <= 70) {
        diagnosticCenter = cleaned;
        break;
      }
    }
  }

  // 2. Detect Report Title
  for (const line of cleanLines) {
    const trimmed = line.trim();
    const matchedTest = COMMON_TEST_NAMES.find(t =>
      new RegExp(`\\b${t}\\b`, 'i').test(trimmed)
    );
    if (matchedTest) {
      reportTitle = matchedTest;
      break;
    }
  }

  // 3. Detect Test Date
  // Match YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, DD-MMM-YYYY, MMM DD, YYYY
  const dateRegex = /\b(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\s,]+\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}[,\s]+\d{2,4})\b/i;

  for (const line of cleanLines) {
    const match = line.match(dateRegex);
    if (match) {
      const candidateStr = match[1];
      const iso = parseDateToIso(candidateStr);
      if (iso && !isDateInFuture(iso)) {
        testDate = iso;
        break;
      }
    }
  }

  return {
    reportTitle,
    diagnosticCenter,
    testDate
  };
}

/**
 * Parses a single text line to identify candidate medical test parameters.
 * Returns null if the line cannot be parsed as a test result row.
 */
export function parseCandidateRowFromLine(lineText, pageNumber = 1, lineConfidence = 80) {
  if (!lineText || typeof lineText !== 'string') return null;
  const line = lineText.trim();
  if (line.length < 4 || line.length > 200) return null;

  // Filter out headers, demography, and metadata noise
  if (NOISE_PATTERNS.some(p => p.test(line))) {
    return null;
  }

  // Look for a numeric result (or qualitative status like Positive/Negative)
  // Supports decimals, commas, inequalities (< 0.5, > 100), negative numbers
  const numberTokenRegex = /(?:^|\s)([<>]?=?\s*-?\d+(?:[.,]\d+)?)(?:\s|$)/;
  const numMatch = line.match(numberTokenRegex);

  if (!numMatch) {
    // Check for qualitative test result (e.g. Non-reactive, Negative, Positive)
    const qualitativeRegex = /(?:^|\s)(Negative|Positive|Non-reactive|Reactive|Normal)(?:\s|$)/i;
    const qualMatch = line.match(qualitativeRegex);
    if (!qualMatch) return null;

    const splitIdx = line.indexOf(qualMatch[0]);
    const namePart = line.substring(0, splitIdx).replace(/[:;=-]+$/, '').trim();
    if (!namePart || namePart.length < 2) return null;

    return {
      parameterName: cleanParamName(namePart),
      value: qualMatch[1],
      unit: '',
      referenceRange: 'Negative',
      reportedFlag: qualMatch[1].toLowerCase().includes('pos') ? 'High' : 'Normal',
      ocrConfidence: lineConfidence,
      pageNumber,
      sourceLine: line,
      needsReview: true
    };
  }

  const rawValueToken = numMatch[1].trim();
  const matchIndex = line.indexOf(numMatch[0]);
  const namePart = line.substring(0, matchIndex).replace(/[:;=-]+$/, '').trim();
  const remainder = line.substring(matchIndex + numMatch[0].length).trim();

  // Validate parameter name
  const cleanedName = cleanParamName(namePart);
  if (!cleanedName || cleanedName.length < 2 || /^\d+$/.test(cleanedName)) {
    return null;
  }

  // Parse Unit and Reference Range from remainder
  let unit = '';
  let referenceRange = '';
  let reportedFlag = 'Normal';

  // Identify unit from remainder first so exponential units (e.g. 10*3/uL) are stripped before flag parsing
  const words = remainder.split(/\s+/);
  let remainderWithoutUnit = remainder;

  for (const word of words) {
    const cleanWord = word.toLowerCase().replace(/[(),;:]/g, '');
    const matchedUnit = COMMON_UNITS.find(u => u === cleanWord);
    if (matchedUnit) {
      unit = word.replace(/[(),;:]/g, '');
      remainderWithoutUnit = remainder.replace(new RegExp(`(?:^|\\s)${escapeRegExp(word)}(?=\\s|$)`, 'i'), ' ').trim();
      break;
    }
  }

  // Check explicit lab flags: [H], [L], High, Low, standalone *
  if (/(?:^|\s)(?:high|\[h\]|\*h|\*)(?=\s|$)/i.test(remainderWithoutUnit)) {
    reportedFlag = 'High';
  } else if (/(?:^|\s)(?:low|\[l\]|\*l)(?=\s|$)/i.test(remainderWithoutUnit)) {
    reportedFlag = 'Low';
  }

  // Identify reference range in remainder
  // Pattern 1: Low - High (e.g. 13.8 - 17.2, 70 - 99, 4.0-10.0)
  const rangePattern = /(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)/i;
  const rangeMatch = remainderWithoutUnit.match(rangePattern);
  const numVal = parseFloat(rawValueToken.replace(/[^\d.-]/g, ''));

  if (rangeMatch) {
    referenceRange = `${rangeMatch[1]} - ${rangeMatch[2]}`;
    const lowBound = parseFloat(rangeMatch[1]);
    const highBound = parseFloat(rangeMatch[2]);

    if (Number.isFinite(numVal) && Number.isFinite(lowBound) && Number.isFinite(highBound)) {
      if (numVal < lowBound) reportedFlag = 'Low';
      else if (numVal > highBound) reportedFlag = 'High';
      else reportedFlag = 'Normal';
    }
  } else {
    // Pattern 2: Cutoff range (e.g. < 200, <= 5.7, > 60, >= 40)
    const cutoffPattern = /([<>]=?)\s*(\d+(?:\.\d+)?)/i;
    const cutoffMatch = remainderWithoutUnit.match(cutoffPattern);
    if (cutoffMatch) {
      const op = cutoffMatch[1];
      const threshold = parseFloat(cutoffMatch[2]);
      referenceRange = `${op} ${cutoffMatch[2]}`.trim();
      if (Number.isFinite(numVal) && Number.isFinite(threshold)) {
        if (op === '<') reportedFlag = numVal < threshold ? 'Normal' : 'High';
        else if (op === '<=') reportedFlag = numVal <= threshold ? 'Normal' : 'High';
        else if (op === '>') reportedFlag = numVal > threshold ? 'Normal' : 'Low';
        else if (op === '>=') reportedFlag = numVal >= threshold ? 'Normal' : 'Low';
      }
    }
  }

  return {
    parameterName: cleanedName,
    value: rawValueToken,
    unit: unit,
    referenceRange: referenceRange,
    reportedFlag,
    ocrConfidence: lineConfidence,
    pageNumber,
    sourceLine: line,
    needsReview: true
  };
}

/**
 * Sanitizes candidate parameter names.
 */
function cleanParamName(name) {
  if (!name) return '';
  return name
    .replace(/^[^a-zA-Z0-9(]+/, '')
    .replace(/[^a-zA-Z0-9)%\]]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Full parsing pipeline across all document pages.
 */
export function parseMedicalDocument({ pages = [], rawText = '', source = 'image-ocr' }) {
  const warnings = [];

  if (!pages || pages.length === 0) {
    return {
      source,
      pageCount: 0,
      rawText: '',
      pages: [],
      metadataCandidates: { reportTitle: '', diagnosticCenter: '', testDate: '' },
      resultCandidates: [],
      unmatchedLines: [],
      warnings: ['No pages or text available to parse.']
    };
  }

  // Collect all lines across all pages
  const allLines = [];
  const candidateRows = [];
  const unmatchedLines = [];

  pages.forEach(p => {
    const pageNum = p.pageNumber || 1;
    const pageConfidence = p.confidence || 0;

    // Use structured lines if available, otherwise split text by newlines
    const linesToParse = (p.lines && p.lines.length > 0)
      ? p.lines
      : (p.text || '').split('\n').map(t => ({ text: t.trim(), confidence: pageConfidence }));

    linesToParse.forEach(lineObj => {
      const lineText = (lineObj.text || '').trim();
      if (!lineText) return;

      allLines.push(lineText);
      const conf = lineObj.confidence || pageConfidence;
      const parsedRow = parseCandidateRowFromLine(lineText, pageNum, conf);

      if (parsedRow) {
        // Prevent duplicate parameters from same page
        const isDuplicate = candidateRows.some(
          existing => existing.parameterName.toLowerCase() === parsedRow.parameterName.toLowerCase() &&
                      existing.pageNumber === parsedRow.pageNumber
        );
        if (!isDuplicate) {
          candidateRows.push(parsedRow);
        }
      } else {
        if (!NOISE_PATTERNS.some(p => p.test(lineText))) {
          unmatchedLines.push({
            pageNumber: pageNum,
            text: lineText
          });
        }
      }
    });
  });

  const metadataCandidates = extractMetadataCandidates(allLines);

  // If no text was recognized at all, warn clearly
  const totalCharacters = allLines.join('').trim().length;
  if (totalCharacters === 0) {
    warnings.push('OCR engine completed without recognizing any text. Document may be empty, unreadable, or rotated.');
  } else if (candidateRows.length === 0) {
    warnings.push('OCR recognized text, but no standardized medical result rows could be confidently parsed. You can review the raw text below and manually add parameters.');
  }

  return {
    source,
    pageCount: pages.length,
    rawText: rawText || allLines.join('\n'),
    pages,
    metadataCandidates,
    resultCandidates: candidateRows,
    unmatchedLines,
    warnings
  };
}
