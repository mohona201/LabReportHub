/**
 * Utilities for RFC 4180 compliant CSV generation and downloading.
 */

/**
 * Escapes a cell value for CSV format according to RFC 4180.
 * Wraps values with quotes if they contain commas, quotes, or newlines.
 */
export function escapeCsvCell(val) {
  if (val === null || val === undefined) return '""';
  const str = String(val);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return `"${str}"`;
}

/**
 * Builds CSV string for comparison parameters across selected reports.
 */
export function generateComparisonCsvString(selectedReports = [], alignedParameters = []) {
  if (!selectedReports.length || !alignedParameters.length) {
    return 'Parameter,Unit,Reference Range\n';
  }

  // Header
  const headers = [
    'Parameter',
    'Unit',
    'Reference Range',
    ...selectedReports.map(r => `${r.testName || 'Report'} (${r.isoDate || r.date || 'Unknown Date'}) [${r.diagnosticCenter || 'Clinic'}]`),
    'Delta (Latest vs Baseline)',
    'Percentage Change'
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  // Parameter data rows
  alignedParameters.forEach(param => {
    const row = [
      param.name,
      param.unit || '',
      param.reference || ''
    ];

    // Values for each report
    param.values.forEach(valObj => {
      if (!valObj || valObj.result === undefined || valObj.result === null) {
        row.push('—');
      } else {
        row.push(`${valObj.result}${valObj.unit ? ' ' + valObj.unit : ''}`);
      }
    });

    // Delta & Pct
    const diffText = param.diffResult?.error
      ? `(${param.diffResult.error})`
      : (param.diffResult?.message || '—');
    const pctText = param.pctResult?.error
      ? `(${param.pctResult.error})`
      : (param.pctResult?.message || '—');

    row.push(diffText);
    row.push(pctText);

    rows.push(row.map(escapeCsvCell).join(','));
  });

  return rows.join('\r\n');
}

/**
 * Triggers a browser download of a CSV file.
 */
export function downloadCsvFile(csvContent, filename = 'LabReportHub_Export.csv') {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }

  // Prepend UTF-8 BOM so Excel opens special characters correctly
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export comparison matrix directly to CSV download.
 */
export function exportComparisonToCsv(selectedReports, alignedParameters, filenamePrefix = 'LabReportHub_Comparison') {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `${filenamePrefix}_${dateStamp}.csv`;
  const csvString = generateComparisonCsvString(selectedReports, alignedParameters);
  downloadCsvFile(csvString, filename);
  return filename;
}

