import { escapeCsvCell, downloadCsvFile } from './csvExport.js';

/**
 * Serializes user data (profile, reports, vaccines, reminders) to a safe JSON payload.
 * Strictly excludes any private security keys, session tokens, or password hashes.
 */
export function serializeUserData({ user, reports = [], vaccines = [], reminders = [] }) {
  return {
    exportedAt: new Date().toISOString(),
    system: 'LabReportHub',
    version: '1.0.0',
    disclaimer: 'This archive contains personal health records exported by the account owner. LabReportHub is a record management tool and does not provide diagnostic assessments.',
    patientProfile: user ? {
      name: user.name || '',
      email: user.email || '',
      bloodGroup: user.bloodGroup || '',
      phone: user.phone || '',
      address: user.address || '',
      timezone: user.timezone || 'UTC'
    } : null,
    medicalReports: reports.map(r => ({
      id: r.id,
      testName: r.testName,
      category: r.category,
      testDate: r.isoDate || r.date,
      diagnosticCenter: r.diagnosticCenter,
      doctor: r.doctor || null,
      notes: r.notes || '',
      parameters: (r.parameters || []).map(p => ({
        name: p.name,
        result: p.result,
        unit: p.unit || '',
        referenceRange: p.reference || '',
        status: p.status || 'Normal'
      }))
    })),
    vaccineRecords: vaccines.map(v => ({
      id: v.id,
      vaccine: v.vaccine,
      dose: v.dose,
      dateGiven: v.dateGiven,
      nextDueDate: v.nextDueDate || null,
      providerCenter: v.diagnosticCenter || '',
      status: v.status || 'Completed',
      notes: v.notes || ''
    })),
    healthReminders: reminders.map(rem => ({
      id: rem.id,
      title: rem.title,
      type: rem.type,
      category: rem.category,
      dueDate: rem.dueDate,
      reminderBefore: rem.reminderBefore,
      status: rem.status
    }))
  };
}

/**
 * Triggers a browser download of the user account data as formatted JSON.
 */
export function exportUserDataToJson(dataBundle, filenamePrefix = 'LabReportHub_HealthData') {
  if (typeof window === 'undefined') return null;

  const serialized = serializeUserData(dataBundle);
  const jsonString = JSON.stringify(serialized, null, 2);
  const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8;' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `${filenamePrefix}_${dateStamp}.json`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return filename;
}

/**
 * Generates flat CSV string for patient medical reports.
 */
export function generateUserReportsCsvString(reports = []) {
  const headers = [
    'Report Date',
    'Test Name',
    'Category',
    'Diagnostic Center',
    'Doctor',
    'Parameter Name',
    'Measured Value',
    'Unit',
    'Reference Range',
    'Status'
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];

  reports.forEach(r => {
    const reportDate = r.isoDate || r.date || '';
    const testName = r.testName || '';
    const category = r.category || '';
    const center = r.diagnosticCenter || '';
    const doctor = r.doctor || '';

    if (r.parameters && r.parameters.length > 0) {
      r.parameters.forEach(p => {
        rows.push([
          reportDate,
          testName,
          category,
          center,
          doctor,
          p.name,
          p.result,
          p.unit || '',
          p.reference || '',
          p.status || 'Normal'
        ].map(escapeCsvCell).join(','));
      });
    } else {
      rows.push([
        reportDate,
        testName,
        category,
        center,
        doctor,
        '—',
        '—',
        '—',
        '—',
        '—'
      ].map(escapeCsvCell).join(','));
    }
  });

  return rows.join('\r\n');
}

/**
 * Exports user reports to a flat CSV list for spreadsheet analysis.
 */
export function exportUserReportsToCsv(reports = [], filenamePrefix = 'LabReportHub_Reports') {
  const csvContent = generateUserReportsCsvString(reports);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `${filenamePrefix}_${dateStamp}.csv`;
  downloadCsvFile(csvContent, filename);
  return filename;
}
