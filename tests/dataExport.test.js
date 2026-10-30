import test from 'node:test';
import assert from 'node:assert/strict';
import { serializeUserData, generateUserReportsCsvString } from '../src/utils/dataExport.js';

test('serializeUserData produces clean, structured export bundle', () => {
  const dummyUser = {
    id: 'user-xyz',
    name: 'Sarah Connor',
    email: 'sarah@example.com',
    bloodGroup: 'O+',
    phone: '+1-555-0199',
    address: 'Los Angeles, CA',
    // Sensitive keys that must NEVER be leaked
    password: 'super-secret-password-123',
    access_token: 'jwt.token.string',
    session_id: 'sess-898'
  };

  const dummyReports = [
    {
      id: 'rep-01',
      testName: 'Lipid Panel',
      category: 'Blood Chemistry',
      date: '2026-02-10',
      diagnosticCenter: 'Mayo Clinic',
      doctor: 'Dr. Silberman',
      notes: 'Fasting 12 hours',
      parameters: [
        { name: 'Total Cholesterol', result: '195', unit: 'mg/dL', reference: '< 200', status: 'Normal' },
        { name: 'Triglycerides', result: '160', unit: 'mg/dL', reference: '< 150', status: 'Elevated' }
      ]
    }
  ];

  const dummyVaccines = [
    {
      id: 'vac-01',
      vaccine: 'Tetanus Toxoid Booster',
      dose: 'Booster Dose',
      dateGiven: '2025-06-15',
      nextDueDate: '2035-06-15',
      diagnosticCenter: 'City Health Clinic',
      status: 'Completed',
      notes: 'No adverse reaction'
    }
  ];

  const dummyReminders = [
    {
      id: 'rem-01',
      title: 'Annual Blood Chemistry',
      type: 'Routine',
      category: 'Diagnostic Test',
      dueDate: '2027-02-10',
      reminderBefore: '14 days',
      status: 'Scheduled'
    }
  ];

  const bundle = serializeUserData({
    user: dummyUser,
    reports: dummyReports,
    vaccines: dummyVaccines,
    reminders: dummyReminders
  });

  assert.equal(bundle.system, 'LabReportHub');
  assert.equal(bundle.version, '1.0.0');
  assert.equal(typeof bundle.exportedAt, 'string');
  assert.equal(typeof bundle.disclaimer, 'string');

  // Verify patient profile excludes sensitive fields
  assert.equal(bundle.patientProfile.name, 'Sarah Connor');
  assert.equal(bundle.patientProfile.email, 'sarah@example.com');
  assert.equal(bundle.patientProfile.bloodGroup, 'O+');
  assert.equal(bundle.patientProfile.password, undefined);
  assert.equal(bundle.patientProfile.access_token, undefined);
  assert.equal(bundle.patientProfile.session_id, undefined);

  // Verify reports, vaccines, reminders
  assert.equal(bundle.medicalReports.length, 1);
  assert.equal(bundle.medicalReports[0].testName, 'Lipid Panel');
  assert.equal(bundle.medicalReports[0].parameters.length, 2);

  assert.equal(bundle.vaccineRecords.length, 1);
  assert.equal(bundle.vaccineRecords[0].vaccine, 'Tetanus Toxoid Booster');

  assert.equal(bundle.healthReminders.length, 1);
  assert.equal(bundle.healthReminders[0].title, 'Annual Blood Chemistry');
});

test('serializeUserData handles empty state and missing user safely', () => {
  const bundle = serializeUserData({ user: null });
  assert.equal(bundle.patientProfile, null);
  assert.deepEqual(bundle.medicalReports, []);
  assert.deepEqual(bundle.vaccineRecords, []);
  assert.deepEqual(bundle.healthReminders, []);
});

test('generateUserReportsCsvString produces formatted spreadsheet rows', () => {
  const reports = [
    {
      isoDate: '2026-03-01',
      testName: 'Complete Blood Count',
      category: 'Hematology',
      diagnosticCenter: 'General Hospital',
      doctor: 'Dr. House',
      parameters: [
        { name: 'WBC', result: '7.5', unit: '10^3/uL', reference: '4.5 - 11.0', status: 'Normal' },
        { name: 'RBC', result: '4.8', unit: '10^6/uL', reference: '4.3 - 5.9', status: 'Normal' }
      ]
    },
    {
      isoDate: '2026-03-10',
      testName: 'Chest X-Ray',
      category: 'Radiology',
      diagnosticCenter: 'Imaging Center',
      doctor: 'Dr. Cuddy',
      parameters: []
    }
  ];

  const csv = generateUserReportsCsvString(reports);
  const lines = csv.split('\r\n');

  // Header + 2 parameters for CBC + 1 row for Chest X-Ray
  assert.equal(lines.length, 4);

  // Check header
  assert.match(lines[0], /"Report Date","Test Name","Category"/);

  // Check CBC lines
  assert.match(lines[1], /Complete Blood Count.*Hematology.*General Hospital.*WBC.*7.5.*10\^3\/uL/);
  assert.match(lines[2], /Complete Blood Count.*Hematology.*General Hospital.*RBC.*4.8.*10\^6\/uL/);

  // Check parameterless radiology test
  assert.match(lines[3], /Chest X-Ray.*Radiology.*Imaging Center.*—.*—/);
});
