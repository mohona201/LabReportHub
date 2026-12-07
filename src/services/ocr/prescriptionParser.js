/**
 * Conservative Handwritten Prescription Parser & Line Safety Classifier
 *
 * Healthcare Safety Rules:
 *  - Never fabricates medicine names, dosages, strengths, frequencies, or durations.
 *  - Never substitutes or auto-corrects recognized drug text.
 *  - Flags low-confidence lines and emits mandatory review warnings.
 *  - Preserves raw text, line bounding boxes, and cropped line previews for side-by-side verification.
 */

import { isDateInFuture, parseDateToIso } from '../../utils/dateUtils.js';

export const LOW_CONFIDENCE_BANNER =
  'Unable to confidently recognize this text. Please review the original prescription.';

export const DEFAULT_PRESCRIPTION_CONFIDENCE_THRESHOLD = 65;

const DOSAGE_REGEX = /\b(\d+(?:\.\d+)?\s*(?:mg|mcg|g|gm|ml|iu|units?|%))\b/i;
const FREQUENCY_REGEX =
  /\b(\d\s*\+\s*\d\s*\+\s*\d(?:\s*\+\s*\d)?|once daily|twice daily|thrice daily|every \d+\s*hours?|before meal|after meal|at bedtime|q\.?d\.?|b\.?i\.?d\.?|t\.?i\.?d\.?|q\.?i\.?d\.?|od|bd|tds|qid|hs|sos|prn)\b/i;
const DURATION_REGEX =
  /\b((?:for|x)\s*\d+\s*(?:day|days|week|weeks|month|months|d|w|m)|\d+\s*(?:day|days|week|weeks|month|months))\b/i;
const FORM_PREFIX_REGEX = /^(?:rx[:\s]*|tab\.?|cap\.?|syp\.?|syrup|inj\.?|drop|oint\.?|gel|susp\.?|tablet|capsule)\s*/i;

export function extractExplicitPrescriptionTokens(lineText) {
  if (!lineText || typeof lineText !== 'string') {
    return {
      candidateType: 'other',
      medicationCandidate: '',
      dosageCandidate: '',
      frequencyCandidate: '',
      durationCandidate: ''
    };
  }

  const trimmed = lineText.trim();
  const dosageMatch = trimmed.match(DOSAGE_REGEX);
  const freqMatch = trimmed.match(FREQUENCY_REGEX);
  const durMatch = trimmed.match(DURATION_REGEX);

  const dosageCandidate = dosageMatch ? dosageMatch[1].trim() : '';
  const frequencyCandidate = freqMatch ? freqMatch[1].trim() : '';
  const durationCandidate = durMatch ? durMatch[1].trim() : '';

  const looksLikeMedication = Boolean(
    FORM_PREFIX_REGEX.test(trimmed) || dosageCandidate || frequencyCandidate || /\brx\b/i.test(trimmed)
  );

  let medicationCandidate = '';
  if (looksLikeMedication) {
    const prefixMatch = trimmed.match(FORM_PREFIX_REGEX);
    const prefixLen = prefixMatch ? prefixMatch[0].length : 0;
    let stripped = trimmed.slice(prefixLen).trim();
    const strippedDosageMatch = stripped.match(DOSAGE_REGEX);
    if (strippedDosageMatch && strippedDosageMatch.index > 0) {
      stripped = stripped.slice(0, strippedDosageMatch.index).trim();
    }
    medicationCandidate = stripped.replace(/[^a-zA-Z0-9\-\s.+()/]/g, '').trim();
  }

  return {
    candidateType: looksLikeMedication ? 'medication_or_regimen' : 'clinical_note_or_header',
    medicationCandidate,
    dosageCandidate,
    frequencyCandidate,
    durationCandidate
  };
}

export function extractPrescriptionMetadata(allLines = []) {
  let doctorName = '';
  let clinicName = '';
  let prescriptionDate = '';

  const headerLines = allLines.slice(0, 15);
  const dateRegex =
    /\b(\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*[\s,]+\d{2,4})\b/i;

  for (const line of headerLines) {
    const t = line.trim();
    if (!doctorName && /\bdr\.?\s+[A-Za-z]/i.test(t) && t.length <= 65) {
      doctorName = t;
    } else if (!clinicName && /\b(hospital|clinic|medical|health|center|centre|chamber)\b/i.test(t) && t.length <= 75) {
      clinicName = t;
    }
    if (!prescriptionDate) {
      const m = t.match(dateRegex);
      if (m) {
        const iso = parseDateToIso(m[1]);
        if (iso && !isDateInFuture(iso)) {
          prescriptionDate = iso;
        }
      }
    }
  }

  return { doctorName, clinicName, prescriptionDate };
}

export function parseHandwrittenPrescription({
  pages = [],
  rawText = '',
  source = 'image-prescription-ocr',
  quality = null,
  confidenceThreshold = DEFAULT_PRESCRIPTION_CONFIDENCE_THRESHOLD
} = {}) {
  const recognizedLines = [];
  const rawLineTexts = [];

  (pages || []).forEach((p) => {
    const pageNum = p.pageNumber || 1;
    const pageConf = typeof p.confidence === 'number' ? p.confidence : 0;
    const sourceLines =
      Array.isArray(p.lines) && p.lines.length > 0
        ? p.lines
        : (p.text || '')
            .split('\n')
            .map((t) => ({ text: t.trim(), confidence: pageConf, bbox: null, cropDataUrl: null }))
            .filter((l) => l.text.length > 0);

    sourceLines.forEach((lineObj) => {
      const text = (lineObj.text || '').trim();
      if (!text) return;
      rawLineTexts.push(text);
      const confidence = typeof lineObj.confidence === 'number' ? Math.round(lineObj.confidence) : Math.round(pageConf);
      const lowConfidence = confidence < confidenceThreshold;
      const tokens = extractExplicitPrescriptionTokens(text);

      recognizedLines.push({
        lineIndex: recognizedLines.length + 1,
        pageNumber: pageNum,
        text,
        confidence,
        lowConfidence,
        bbox: lineObj.bbox || null,
        cropDataUrl: lineObj.cropDataUrl || null,
        ...tokens
      });
    });
  });

  const averageConfidence =
    recognizedLines.length > 0
      ? Math.round(recognizedLines.reduce((acc, item) => acc + item.confidence, 0) / recognizedLines.length)
      : 0;

  const hasLowConfidenceLines = recognizedLines.some((l) => l.lowConfidence);
  const needsReview = recognizedLines.length === 0 || averageConfidence < confidenceThreshold || hasLowConfidenceLines;
  const warnings = [...(quality?.warnings || [])];
  if (needsReview) {
    warnings.unshift(LOW_CONFIDENCE_BANNER);
  }

  return {
    documentMode: 'prescription',
    source,
    pageCount: (pages || []).length,
    rawText: (rawText || rawLineTexts.join('\n')).trim(),
    averageConfidence,
    confidenceThreshold,
    processingStatus: needsReview ? 'needs_review' : 'ok',
    reviewRequired: true,
    lowConfidenceBanner: needsReview ? LOW_CONFIDENCE_BANNER : null,
    metadataCandidates: extractPrescriptionMetadata(rawLineTexts),
    recognizedLines,
    quality: quality || null,
    warnings
  };
}
