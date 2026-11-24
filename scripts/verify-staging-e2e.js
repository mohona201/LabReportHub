import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

import doctorHandler from '../api/doctor/index.js';
import adminDoctorsHandler from '../api/admin/doctors.js';
import connectionsHandler from '../api/connections/index.js';
import prescriptionsHandler from '../api/prescriptions/index.js';
import referralsHandler from '../api/referrals/index.js';
import signedUrlHandler from '../api/files/signed-url.js';

const PRODUCTION_REF = 'qqbmenzwhbdzliuzdbqk';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function getEnvArg(argv) {
  const idx = argv.indexOf('--env-file');
  if (idx !== -1 && argv[idx + 1]) {
    return path.resolve(process.cwd(), argv[idx + 1]);
  }
  return path.resolve(process.cwd(), '.env.staging');
}

function createMockReqRes({ method = 'GET', token = null, headers = {}, body = null, query = {} } = {}) {
  const mergedHeaders = { ...headers };
  if (token) {
    mergedHeaders.authorization = `Bearer ${token}`;
  }
  const req = { method, headers: mergedHeaders, body, query };
  const res = {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.payload = data;
      return this;
    }
  };
  return { req, res };
}

async function callHandler(handler, opts) {
  const { req, res } = createMockReqRes(opts);
  await handler(req, res);
  return { status: res.statusCode, data: res.payload };
}

async function run() {
  const envFile = getEnvArg(process.argv.slice(2));
  loadEnvFile(envFile);

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const adminSecret = process.env.ADMIN_VERIFICATION_SECRET;

  if (supabaseUrl && supabaseUrl.includes(PRODUCTION_REF)) {
    console.error(
      `ABORTING: SUPABASE_URL points to production project (${PRODUCTION_REF}). Refusing to run synthetic E2E staging tests against production.`
    );
    process.exit(1);
  }

  if (!supabaseUrl || !anonKey || !serviceKey) {
    console.error(
      `Missing staging Supabase credentials. Provide SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY in "${path.basename(envFile)}" or environment.`
    );
    process.exit(1);
  }

  const serviceClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const makeUserClient = (jwt = null) =>
    createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: jwt ? { headers: { Authorization: `Bearer ${jwt}` } } : undefined
    });

  const runId = Date.now().toString(36);
  const password = `StgPass!${runId}99`;
  const createdUserIds = [];
  const createdStoragePaths = [];

  const emails = {
    patientA: `stg.patient.a.${runId}@example.com`,
    patientB: `stg.patient.b.${runId}@example.com`,
    doctorA: `stg.doctor.a.${runId}@example.com`,
    doctorPending: `stg.doctor.pend.${runId}@example.com`,
    admin: `stg.admin.${runId}@example.com`
  };

  async function createVerifiedUser(email, fullName) {
    const { data, error } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName }
    });
    if (error) throw new Error(`Auth admin createUser failed (${email}): ${error.message}`);
    createdUserIds.push(data.user.id);

    const signInClient = makeUserClient();
    const { data: sessionData, error: signErr } = await signInClient.auth.signInWithPassword({
      email,
      password
    });
    if (signErr) throw new Error(`Auth signIn failed (${email}): ${signErr.message}`);
    return { id: data.user.id, token: sessionData.session.access_token };
  }

  try {
    console.log(`\n=== Running Live Staging E2E Verification (${supabaseUrl}) ===`);

    // 1. Create synthetic Patient A, Patient B, and Admin users via Supabase Auth
    const patientA = await createVerifiedUser(emails.patientA, 'Staging Patient Alpha');
    const patientB = await createVerifiedUser(emails.patientB, 'Staging Patient Beta');
    const adminUser = await createVerifiedUser(emails.admin, 'Staging Verifier Admin');

    await serviceClient.from('profiles').update({ blood_group: 'O+', height_cm: 170, weight_kg: 68 }).eq('id', patientA.id);
    await serviceClient.from('profiles').update({ role: 'admin' }).eq('id', adminUser.id);
    console.log('✓ 1. Synthetic patients and admin authenticated via Supabase Auth.');

    // Verify self-escalation fails at PostgreSQL trigger level
    const clientA = makeUserClient(patientA.token);
    const { error: escErr } = await clientA.from('profiles').update({ role: 'admin' }).eq('id', patientA.id);
    assert.ok(escErr, 'Patient must not be able to self-escalate profile role');
    console.log('✓ 2. Role self-escalation rejected by Supabase RLS/trigger.');

    // 2. Register Doctor A & Pending Doctor via API (with unique fake test credentials)
    const regA = await callHandler(doctorHandler, {
      method: 'POST',
      body: {
        action: 'register',
        email: emails.doctorA,
        password,
        fullName: 'Clara Staging MD',
        professionalTitle: 'Dr.',
        specialization: 'Internal Medicine',
        licenseNumber: `STG-LIC-${runId}-A`,
        countryOfPractice: 'Testland',
        institution: 'Staging Clinic',
        professionalContact: '+1-555-0100',
        bio: 'Synthetic staging practitioner A'
      }
    });
    assert.equal(regA.status, 201, `Doctor A registration expected 201, got ${JSON.stringify(regA)}`);
    const doctorAId = regA.data.user.id;
    createdUserIds.push(doctorAId);
    assert.equal(regA.data.doctorProfile.verificationStatus, 'pending_verification');

    // Confirm Doctor A email so sign-in succeeds cleanly on staging without SMTP dependency
    await serviceClient.auth.admin.updateUserById(doctorAId, { email_confirm: true });
    const docALogin = await makeUserClient().auth.signInWithPassword({ email: emails.doctorA, password });
    assert.ok(docALogin.data?.session?.access_token, 'Doctor A should sign in cleanly');
    const doctorAToken = docALogin.data.session.access_token;

    const regPend = await callHandler(doctorHandler, {
      method: 'POST',
      body: {
        action: 'register',
        email: emails.doctorPending,
        password,
        fullName: 'Pending Staging MD',
        professionalTitle: 'Dr.',
        specialization: 'Radiology',
        licenseNumber: `STG-LIC-${runId}-P`,
        countryOfPractice: 'Testland',
        professionalContact: '+1-555-0101'
      }
    });
    assert.equal(regPend.status, 201);
    const doctorPendingId = regPend.data.user.id;
    createdUserIds.push(doctorPendingId);
    await serviceClient.auth.admin.updateUserById(doctorPendingId, { email_confirm: true });
    const docPendLogin = await makeUserClient().auth.signInWithPassword({ email: emails.doctorPending, password });
    const doctorPendingToken = docPendLogin.data.session.access_token;
    console.log('✓ 3. Doctor registration created pending_verification profiles via /api/doctor.');

    // Pending doctor cannot initiate patient connections
    const pendConnAttempt = await callHandler(connectionsHandler, {
      method: 'POST',
      token: doctorPendingToken,
      body: { action: 'request_by_email', patientEmail: emails.patientA }
    });
    assert.equal(pendConnAttempt.status, 403);

    // 3. Admin approves Doctor A via /api/admin/doctors
    const approveRes = await callHandler(adminDoctorsHandler, {
      method: 'POST',
      token: adminSecret ? null : adminUser.token,
      headers: adminSecret ? { 'x-admin-secret': adminSecret } : {},
      body: {
        doctorUserId: doctorAId,
        action: 'approve',
        notes: 'Staging E2E verification passed'
      }
    });
    assert.equal(approveRes.status, 200, `Admin approval expected 200, got ${JSON.stringify(approveRes)}`);
    assert.equal(approveRes.data.doctor.verification_status, 'approved');
    const doctorACode = approveRes.data.doctor.doctor_code;
    console.log(`✓ 4. Admin verified and approved Doctor A (${doctorACode}).`);

    // 4. Lookup Doctor A by code -> verifies license_number is stripped
    const lookupRes = await callHandler(connectionsHandler, {
      method: 'GET',
      token: patientA.token,
      query: { lookupCode: doctorACode }
    });
    assert.equal(lookupRes.status, 200);
    assert.equal('license_number' in lookupRes.data.doctor, false);
    assert.equal('licenseNumber' in lookupRes.data.doctor, false);

    // Method A: Doctor A sends invite to non-existent vs existing email -> identical anti-enumeration message
    const fakeEmailRes = await callHandler(connectionsHandler, {
      method: 'POST',
      token: doctorAToken,
      body: { action: 'request_by_email', patientEmail: `nonexistent.${runId}@example.com` }
    });
    const realEmailRes = await callHandler(connectionsHandler, {
      method: 'POST',
      token: doctorAToken,
      body: { action: 'request_by_email', patientEmail: emails.patientA, requestNote: 'Staging review invite' }
    });
    assert.equal(fakeEmailRes.status, 200);
    assert.equal(realEmailRes.status, 200);
    assert.equal(fakeEmailRes.data.message, realEmailRes.data.message);
    console.log('✓ 5. Doctor lookup & anti-enumeration email invite verified.');

    // Unconnected Doctor A cannot read Patient A chart
    const preConnChart = await callHandler(doctorHandler, {
      method: 'GET',
      token: doctorAToken,
      query: { patientId: patientA.id }
    });
    assert.equal(preConnChart.status, 403);

    // 5. Patient A lists pending invites & explicitly consents/accepts
    const patConns = await callHandler(connectionsHandler, { method: 'GET', token: patientA.token });
    assert.equal(patConns.status, 200);
    const pendingConn = patConns.data.connections.find(c => c.status === 'pending' && c.doctorId === doctorAId);
    assert.ok(pendingConn, 'Pending connection invite must appear for Patient A');

    const acceptRes = await callHandler(connectionsHandler, {
      method: 'POST',
      token: patientA.token,
      body: { action: 'respond', connectionId: pendingConn.id, decision: 'accept', consentAccepted: true }
    });
    assert.equal(acceptRes.status, 200);
    assert.equal(acceptRes.data.connection.status, 'active');
    console.log('✓ 6. Patient A explicitly authorized doctor-patient connection.');

    // Patient A uploads synthetic PDF medical report + parameter to Supabase Private Storage & DB
    const pdfMagic = Buffer.from('%PDF-1.4\n% Synthetic staging medical lab report\n%%EOF\n');
    const reportPath = `${patientA.id}/rep_staging_${runId}/synthetic_cbc.pdf`;
    createdStoragePaths.push(reportPath);

    const { error: repUploadErr } = await clientA.storage
      .from('medical-reports')
      .upload(reportPath, pdfMagic, { contentType: 'application/pdf', upsert: false });
    assert.equal(repUploadErr, null, `Patient report storage upload failed: ${repUploadErr?.message}`);

    const { data: repRow, error: repInsertErr } = await clientA
      .from('medical_reports')
      .insert({
        user_id: patientA.id,
        test_name: 'Synthetic Complete Blood Count',
        category: 'Hematology',
        test_date: new Date().toISOString().slice(0, 10),
        diagnostic_center: 'Staging Automated Lab',
        ocr_status: 'verified',
        file_path: reportPath,
        file_type: 'PDF',
        file_size: '0.01 MB'
      })
      .select()
      .single();
    assert.equal(repInsertErr, null, `Report DB insert failed: ${repInsertErr?.message}`);

    // Cross-patient isolation check directly through Patient B client & Storage
    const clientB = makeUserClient(patientB.token);
    const { data: patientBReports } = await clientB.from('medical_reports').select('id').eq('user_id', patientA.id);
    assert.equal((patientBReports || []).length, 0, 'Patient B must see 0 Patient A reports');
    const { data: patientBDownload } = await clientB.storage.from('medical-reports').download(reportPath);
    assert.equal(patientBDownload, null, 'Patient B must not download Patient A private storage file');

    // Doctor A reads scoped Patient A medical profile
    const chartRes = await callHandler(doctorHandler, {
      method: 'GET',
      token: doctorAToken,
      query: { patientId: patientA.id }
    });
    assert.equal(chartRes.status, 200);
    assert.equal(chartRes.data.reports.length, 1);

    // 6. Doctor A uploads immutable prescription to private bucket + /api/prescriptions
    const clientDocA = makeUserClient(doctorAToken);
    const rxPath = `${patientA.id}/prescriptions/${doctorAId}/rx_${runId}/prescription.pdf`;
    createdStoragePaths.push(rxPath);

    const { error: rxUploadErr } = await clientDocA.storage
      .from('medical-reports')
      .upload(rxPath, pdfMagic, { contentType: 'application/pdf', upsert: false });
    assert.equal(rxUploadErr, null, `Doctor prescription storage upload failed: ${rxUploadErr?.message}`);

    const rxApiRes = await callHandler(prescriptionsHandler, {
      method: 'POST',
      token: doctorAToken,
      body: {
        patientId: patientA.id,
        title: 'Synthetic Staging Rx',
        prescriptionDate: new Date().toISOString().slice(0, 10),
        notes: 'Staging synthetic prescription test',
        storagePath: rxPath,
        fileName: 'prescription.pdf',
        fileType: 'PDF',
        fileSize: '0.01 MB',
        mimeType: 'application/pdf'
      }
    });
    assert.equal(rxApiRes.status, 201);

    // Patient A & Doctor A can obtain 180s signed URLs and fetch bytes; Patient B gets 403
    const patSigned = await callHandler(signedUrlHandler, {
      method: 'POST',
      token: patientA.token,
      body: { filePath: rxPath, kind: 'prescription' }
    });
    assert.equal(patSigned.status, 200);
    const rxDownload = await fetch(patSigned.data.signedUrl);
    assert.equal(rxDownload.status, 200, 'Patient A should download signed prescription URL cleanly');

    const patBSigned = await callHandler(signedUrlHandler, {
      method: 'POST',
      token: patientB.token,
      body: { filePath: rxPath, kind: 'prescription' }
    });
    assert.equal(patBSigned.status, 403);
    console.log('✓ 7. Prescriptions storage isolation and signed URL authorization verified.');

    // 7. Doctor A creates referral -> Patient A attaches report -> Doctor A reviews & completes
    const createRefRes = await callHandler(referralsHandler, {
      method: 'POST',
      token: doctorAToken,
      body: {
        action: 'create',
        patientId: patientA.id,
        tests: [{ testName: 'Synthetic Fasting Glucose', testCategory: 'Diabetes', instructions: '8h fast' }]
      }
    });
    assert.equal(createRefRes.status, 201);
    const refId = createRefRes.data.referrals[0].id;

    const attachRes = await callHandler(referralsHandler, {
      method: 'POST',
      token: patientA.token,
      body: { action: 'attach_report', referralId: refId, medicalReportId: repRow.id, patientNote: 'Uploaded CBC panel' }
    });
    assert.equal(attachRes.status, 200);
    assert.equal(attachRes.data.referral.status, 'result_uploaded');

    const reviewRes = await callHandler(referralsHandler, {
      method: 'POST',
      token: doctorAToken,
      body: { action: 'review_complete', referralId: refId, reviewNote: 'Staging review completed.', markCompleted: true }
    });
    assert.equal(reviewRes.status, 200);
    assert.equal(reviewRes.data.referral.status, 'completed');
    console.log('✓ 8. Test referral lifecycle (create -> attach_report -> review_complete) verified.');

    // 8. Patient A revokes Doctor A -> Immediate access denial everywhere
    const revokeRes = await callHandler(connectionsHandler, {
      method: 'POST',
      token: patientA.token,
      body: { action: 'revoke', connectionId: pendingConn.id, reason: 'Staging verification complete' }
    });
    assert.equal(revokeRes.status, 200);
    assert.equal(revokeRes.data.connection.status, 'revoked');

    const postRevokeChart = await callHandler(doctorHandler, {
      method: 'GET',
      token: doctorAToken,
      query: { patientId: patientA.id }
    });
    assert.equal(postRevokeChart.status, 403);

    const postRevokeSigned = await callHandler(signedUrlHandler, {
      method: 'POST',
      token: doctorAToken,
      body: { filePath: reportPath, kind: 'report' }
    });
    assert.equal(postRevokeSigned.status, 403);

    const { data: docAAfterRevokeRows } = await clientDocA.from('medical_reports').select('id').eq('user_id', patientA.id);
    assert.equal((docAAfterRevokeRows || []).length, 0, 'Doctor A must see 0 DB rows after revocation');
    const { data: docAAfterRevokeFile } = await clientDocA.storage.from('medical-reports').download(reportPath);
    assert.equal(docAAfterRevokeFile, null, 'Doctor A must fail private storage download after revocation');

    console.log('✓ 9. Immediate revocation verified across API, PostgreSQL RLS, and Private Storage.');
    console.log('\nALL LIVE STAGING E2E VERIFICATIONS PASSED CLEANLY!\n');
  } finally {
    if (createdStoragePaths.length > 0) {
      await serviceClient.storage.from('medical-reports').remove(createdStoragePaths).catch(() => {});
    }
    for (const uid of createdUserIds) {
      await serviceClient.auth.admin.deleteUser(uid).catch(() => {});
    }
  }
}

run().catch((err) => {
  console.error('\nSTAGING VERIFICATION FAILED:', err);
  process.exit(1);
});
