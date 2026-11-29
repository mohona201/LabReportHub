import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import puppeteer from 'puppeteer';

function resolveBaseUrl() {
  const idx = process.argv.indexOf('--base-url');
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1].replace(/\/+$/, '');
  }
  return (process.env.VERIFY_BASE_URL || 'http://localhost:5188').replace(/\/+$/, '');
}

const BASE_URL = resolveBaseUrl();
const EXPECTED_REF = 'qqbmenzwhbdzliuzdbqk';

function loadEnvFiles() {
  for (const name of ['.env.local', '.env']) {
    const p = path.resolve(process.cwd(), name);
    if (!fs.existsSync(p)) continue;
    const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/);
    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq === -1) continue;
      const k = line.slice(0, eq).trim();
      let v = line.slice(eq + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

async function apiJson(pathname, { method = 'GET', token = null, body = null } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }
  return { status: res.status, data };
}

function makePdfBuffer(label = 'LabReportHub Live Verification Report') {
  const safeText = String(label).replace(/[()\\]/g, '');
  const stream = `BT /F1 12 Tf 72 720 Td (${safeText}) Tj ET`;
  const pdf = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >> endobj\n4 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj\nxref\n0 5\n0000000000 65535 f \n0000000009 00000 n \n0000000058 00000 n \n0000000115 00000 n \n0000000190 00000 n \ntrailer << /Size 5 /Root 1 0 R >>\nstartxref\n${240 + stream.length}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

async function main() {
  loadEnvFiles();

  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey =
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  assert.ok(supabaseUrl && supabaseUrl.includes(EXPECTED_REF), 'Must point to configured Supabase URL.');
  assert.ok(anonKey, 'Anon/publishable key missing.');
  assert.ok(serviceKey, 'Service role key missing.');

  // Verify local Vite server responds
  const healthRes = await fetch(`${BASE_URL}/`);
  assert.equal(healthRes.status, 200, `Expected Vite dev server at ${BASE_URL} to return 200.`);

  const serviceClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const makeAnonClient = (jwt = null) =>
    createClient(supabaseUrl, anonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
      global: jwt ? { headers: { Authorization: `Bearer ${jwt}` } } : undefined
    });

  const getCounts = async () => {
    const tables = [
      'profiles',
      'doctor_profiles',
      'diagnostic_centers',
      'medical_reports',
      'diagnostic_test_orders',
      'diagnostic_payment_transactions',
      'test_referrals',
      'audit_logs'
    ];
    const counts = {};
    for (const t of tables) {
      const { count, error } = await serviceClient.from(t).select('*', { count: 'exact', head: true });
      if (error) throw new Error(`Count query failed on ${t}: ${error.message}`);
      counts[t] = count || 0;
    }
    return counts;
  };

  const baselineCounts = await getCounts();
  console.log('\n=== Live Integration Verification Started ===');
  console.log('Baseline remote table counts:', JSON.stringify(baselineCounts));

  const runId = `${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;
  const createdUserIds = [];
  const createdStoragePaths = [];
  const createdOrderIds = [];
  const createdReferralIds = [];
  const createdReportIds = [];

  try {
    // 1. Optional non-destructive check of owner's initial admin pre-rotation lockout
    if (process.env.VERIFY_INITIAL_ADMIN_EMAIL && process.env.VERIFY_INITIAL_ADMIN_PASSWORD) {
      console.log('1. Verifying owner initial admin pre-rotation login & API lockout...');
      const ownerClient = makeAnonClient();
      const { data: ownerSignIn, error: ownerErr } = await ownerClient.auth.signInWithPassword({
        email: process.env.VERIFY_INITIAL_ADMIN_EMAIL.trim().toLowerCase(),
        password: process.env.VERIFY_INITIAL_ADMIN_PASSWORD
      });
      assert.equal(ownerErr, null, `Owner initial admin sign-in failed: ${ownerErr?.message}`);
      const ownerJwt = ownerSignIn?.session?.access_token;
      assert.ok(ownerJwt, 'Owner initial admin must receive valid JWT.');

      const lockedRes = await apiJson('/api/admin/platform?resource=dashboard', { token: ownerJwt });
      assert.equal(lockedRes.status, 403, 'Initial admin with temp password must receive 403 on /api/admin/platform.');
      assert.match(lockedRes.data?.error || '', /password change required/i);

      const lockedVerifyRes = await apiJson('/api/admin/doctors', { token: ownerJwt });
      assert.equal(lockedVerifyRes.status, 403, 'Initial admin with temp password must receive 403 on /api/admin/doctors.');

      const initBrowser = await puppeteer.launch({
        headless: true,
        args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
      });
      try {
        const initCtx = await initBrowser.createBrowserContext();
        const initPage = await initCtx.newPage();
        const initErrors = [];
        initPage.on('pageerror', err => initErrors.push(err.message));
        initPage.on('console', msg => {
          if (msg.type() === 'error') initErrors.push(msg.text());
        });

        await initPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
        await initPage.type('input[type="email"]', process.env.VERIFY_INITIAL_ADMIN_EMAIL.trim().toLowerCase());
        await initPage.type('input[type="password"]', process.env.VERIFY_INITIAL_ADMIN_PASSWORD);
        await Promise.all([
          initPage.waitForNavigation({ waitUntil: 'networkidle0', timeout: 20000 }).catch(() => {}),
          initPage.click('button[type="submit"]')
        ]);
        await initPage.waitForFunction(() => window.location.pathname === '/admin/change-password', { timeout: 20000 });
        await initPage.goto(`${BASE_URL}/admin/dashboard`, { waitUntil: 'networkidle0' });
        await initPage.waitForFunction(() => window.location.pathname === '/admin/change-password', { timeout: 10000 });
        const navLabels = await initPage.evaluate(() =>
          Array.from(document.querySelectorAll('.app-sidebar nav a')).map(a => a.textContent.trim())
        );
        assert.deepEqual(navLabels, ['Set Permanent Password']);
        assert.equal(initErrors.length, 0, `Initial admin browser errors: ${initErrors.join(' | ')}`);
        await initCtx.close();
      } finally {
        await initBrowser.close();
      }

      console.log('   OK: Initial admin signs in and is strictly locked (API 403 + Chromium /admin/change-password) until first password change.');
      if (process.argv.includes('--initial-admin-only')) {
        console.log('\n=== INITIAL ADMIN READ-ONLY LOCKOUT CHECK PASSED ===');
        return;
      }
    } else {
      console.log('1. Skipping owner initial admin credential check (VERIFY_INITIAL_ADMIN_* not supplied).');
    }

    // 2. Full forced-password-change workflow using a disposable test admin account
    console.log('2. Testing Admin forced-password-change lifecycle & lockout on synthetic admin...');
    const adminEmail = `verify.admin.${runId}@example.com`;
    const tempAdminPw = `TmpAdm${runId.slice(0, 6)}`;
    const strongAdminPw = `StrAdm!${runId}99`;

    const { data: synAdminAuth, error: synAdminErr } = await serviceClient.auth.admin.createUser({
      email: adminEmail,
      password: tempAdminPw,
      email_confirm: true,
      user_metadata: { full_name: 'Verification Admin' },
      app_metadata: { must_change_password: true }
    });
    assert.equal(synAdminErr, null, `Synthetic admin creation failed: ${synAdminErr?.message}`);
    const adminId = synAdminAuth.user.id;
    createdUserIds.push(adminId);

    const { error: adminProfErr } = await serviceClient
      .from('profiles')
      .upsert(
        {
          id: adminId,
          full_name: 'Verification Admin',
          username: `vadmin_${runId}`,
          role: 'admin',
          account_status: 'active',
          must_change_password: true,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );
    assert.equal(adminProfErr, null, `Synthetic admin profile upsert failed: ${adminProfErr?.message}`);

    const adminAuthClient = makeAnonClient();
    const { data: tmpLogin, error: tmpLoginErr } = await adminAuthClient.auth.signInWithPassword({
      email: adminEmail,
      password: tempAdminPw
    });
    assert.equal(tmpLoginErr, null, 'Synthetic admin temp password login should succeed.');
    let adminJwt = tmpLogin.session.access_token;

    // Blocked while must_change_password = true
    const preDash = await apiJson('/api/admin/platform?resource=dashboard', { token: adminJwt });
    assert.equal(preDash.status, 403, 'Temp-password admin must get 403 on dashboard.');

    // Reject weak password (400)
    const weakPwRes = await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: { action: 'complete_first_password_change', currentPassword: tempAdminPw, newPassword: 'weak' }
    });
    assert.equal(weakPwRes.status, 400, 'Weak password must be rejected with 400.');

    // Reject wrong current password (401)
    const wrongPwRes = await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: { action: 'complete_first_password_change', currentPassword: 'wrong-temp-password', newPassword: strongAdminPw }
    });
    assert.equal(wrongPwRes.status, 401, 'Wrong current temporary password must return 401.');

    // Complete password rotation (200)
    const rotateRes = await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: { action: 'complete_first_password_change', currentPassword: tempAdminPw, newPassword: strongAdminPw }
    });
    assert.equal(rotateRes.status, 200, `Password change failed: ${JSON.stringify(rotateRes.data)}`);
    assert.equal(rotateRes.data?.mustChangePassword, false);
    assert.ok(rotateRes.data?.session?.access_token, 'Fresh session token should be issued after rotation.');
    adminJwt = rotateRes.data.session.access_token;

    // Old temp password fails; unlocked dashboard returns 200
    const { error: oldPwErr } = await makeAnonClient().auth.signInWithPassword({
      email: adminEmail,
      password: tempAdminPw
    });
    assert.ok(oldPwErr, 'Old temporary password must stop working after rotation.');

    const unlockedDash = await apiJson('/api/admin/platform?resource=dashboard', { token: adminJwt });
    assert.equal(unlockedDash.status, 200, 'Unlocked admin must get 200 on dashboard.');
    assert.ok(unlockedDash.data?.summary?.totalUsers >= 1, 'Dashboard summary should report live users.');
    console.log('   OK: Forced first-login password change verified end-to-end.');

    // 3. Register Patient A, Doctor A, Diagnostic Center A, and Center B via real endpoints
    console.log('3. Registering Patient, Doctor, and two Diagnostic Centers via real registration flows...');
    const commonPw = `FlowPass!${runId}88`;
    const patientEmail = `verify.pat.${runId}@example.com`;
    const doctorEmail = `verify.doc.${runId}@example.com`;
    const centerAEmail = `verify.dca.${runId}@example.com`;
    const centerBEmail = `verify.dcb.${runId}@example.com`;

    const patAnon = makeAnonClient();
    const { data: patSignUp, error: patSignErr } = await patAnon.auth.signUp({
      email: patientEmail,
      password: commonPw,
      options: { data: { full_name: `Verify Patient ${runId}` } }
    });
    assert.equal(patSignErr, null, `Patient signUp failed: ${patSignErr?.message}`);
    const patientId = patSignUp.user.id;
    createdUserIds.push(patientId);
    const patientJwt = patSignUp.session?.access_token;
    assert.ok(patientJwt, 'Patient signup session JWT missing.');

    const { data: patProf } = await serviceClient.from('profiles').select('role, account_status').eq('id', patientId).single();
    assert.equal(patProf.role, 'patient');
    assert.equal(patProf.account_status, 'active');

    const docRegRes = await apiJson('/api/doctor', {
      method: 'POST',
      body: {
        action: 'register',
        email: doctorEmail,
        password: commonPw,
        fullName: `Dr. Verify ${runId}`,
        professionalTitle: 'MD',
        specialization: 'Internal Medicine',
        licenseNumber: `BMDC-${runId.toUpperCase()}`,
        countryOfPractice: 'Bangladesh',
        institution: 'Verification Clinic',
        professionalContact: '+8801700000001',
        bio: 'Live E2E Verification Doctor'
      }
    });
    assert.equal(docRegRes.status, 201, `Doctor registration failed: ${JSON.stringify(docRegRes.data)}`);
    const doctorId = docRegRes.data.user.id;
    createdUserIds.push(doctorId);
    const doctorJwt = docRegRes.data.session?.access_token;
    assert.ok(doctorJwt, 'Doctor signup session JWT missing.');
    assert.equal(docRegRes.data.doctorProfile.verificationStatus, 'pending_verification');

    const dcARegRes = await apiJson('/api/diagnostic-center', {
      method: 'POST',
      body: {
        action: 'register',
        email: centerAEmail,
        password: commonPw,
        centerName: `Apex Verify Diagnostics ${runId}`,
        registrationNumber: `DGH-${runId.toUpperCase()}-A`,
        address: 'House 12, Road 4, Dhanmondi',
        city: 'Dhaka',
        country: 'Bangladesh',
        phone: '+8801800000001',
        contactEmail: centerAEmail,
        operatingHours: '8:00 AM - 10:00 PM',
        accreditation: 'ISO 15189',
        description: 'Primary E2E Verification Diagnostic Center'
      }
    });
    assert.equal(dcARegRes.status, 201, `Center A registration failed: ${JSON.stringify(dcARegRes.data)}`);
    const centerAId = dcARegRes.data.user.id;
    createdUserIds.push(centerAId);
    const centerAJwt = dcARegRes.data.session?.access_token;
    assert.ok(centerAJwt, 'Center A signup session JWT missing.');

    const dcBRegRes = await apiJson('/api/diagnostic-center', {
      method: 'POST',
      body: {
        action: 'register',
        email: centerBEmail,
        password: commonPw,
        centerName: `Isolated Verify Lab ${runId}`,
        registrationNumber: `DGH-${runId.toUpperCase()}-B`,
        address: 'Banani Block C',
        city: 'Dhaka',
        country: 'Bangladesh',
        phone: '+8801800000002',
        countryOfPractice: 'Bangladesh'
      }
    });
    assert.equal(dcBRegRes.status, 201, `Center B registration failed: ${JSON.stringify(dcBRegRes.data)}`);
    const centerBId = dcBRegRes.data.user.id;
    createdUserIds.push(centerBId);
    const centerBJwt = dcBRegRes.data.session?.access_token;

    const { data: dcProf } = await serviceClient.from('profiles').select('role').eq('id', centerAId).single();
    assert.equal(dcProf.role, 'diagnostic_center', 'Center A profile must have role diagnostic_center.');
    console.log('   OK: Registration across Patient, Doctor, and Diagnostic Center succeeded (zero schema cache errors).');

    // 4. Pre-approval & cross-role isolation checks
    console.log('4. Verifying pre-approval boundaries, non-admin lockouts, and anti-escalation RLS...');
    for (const [label, jwt] of [['patient', patientJwt], ['doctor', doctorJwt], ['diagnostic_center', centerAJwt]]) {
      const admTry = await apiJson('/api/admin/platform?resource=dashboard', { token: jwt });
      assert.equal(admTry.status, 403, `Non-admin (${label}) must be blocked (403) from /api/admin/platform.`);
    }

    const patDb = makeAnonClient(patientJwt);
    const { error: escErr } = await patDb.from('profiles').update({ role: 'admin' }).eq('id', patientId);
    assert.ok(escErr, 'Direct RLS attempt by patient to escalate role to admin MUST be rejected.');

    const { data: leakedAudit } = await patDb.from('audit_logs').select('id').limit(5);
    assert.equal((leakedAudit || []).length, 0, 'Patient must not be able to read audit_logs via RLS.');

    const pendDocConn = await apiJson('/api/connections', {
      method: 'POST',
      token: doctorJwt,
      body: { action: 'request_by_email', patientEmail }
    });
    assert.equal(pendDocConn.status, 403, 'Unapproved doctor must be blocked (403) from creating connections.');

    const pendDcOrder = await apiJson('/api/diagnostic-orders', {
      method: 'POST',
      token: centerAJwt,
      body: { action: 'create_order', patientId, testName: 'CBC', totalPrice: 500 }
    });
    assert.equal(pendDcOrder.status, 403, 'Unapproved diagnostic center must be blocked (403) from creating orders.');
    console.log('   OK: All pre-approval and anti-escalation checks blocked as expected.');

    // 5. Admin approves Doctor A, Center A, and Center B
    console.log('5. Admin verifying pending Doctor and Diagnostic Centers...');
    const pendQueue = await apiJson('/api/admin/doctors?status=pending_verification', { token: adminJwt });
    assert.equal(pendQueue.status, 200);
    assert.ok(pendQueue.data.doctors.some(d => d.user_id === doctorId));
    assert.ok(pendQueue.data.diagnosticCenters.some(c => c.user_id === centerAId));

    for (const [entityType, targetUserId] of [
      ['doctor', doctorId],
      ['diagnostic_center', centerAId],
      ['diagnostic_center', centerBId]
    ]) {
      const appRes = await apiJson('/api/admin/doctors', {
        method: 'POST',
        token: adminJwt,
        body: { entityType, targetUserId, action: 'approve', notes: 'Live E2E verification approval' }
      });
      assert.equal(appRes.status, 200, `Admin approval failed for ${entityType}: ${JSON.stringify(appRes.data)}`);
    }
    console.log('   OK: Doctor A, Center A, and Center B approved by Admin.');

    // 6. Doctor connects with Patient A and sends Scenario A Referral to Center A
    console.log('6. Running Doctor-Patient consent connection & Referral Scenario A...');
    const connReq = await apiJson('/api/connections', {
      method: 'POST',
      token: doctorJwt,
      body: { action: 'request_by_email', patientEmail, requestNote: 'Annual metabolic review' }
    });
    assert.equal(connReq.status, 200);

    const patConns = await apiJson('/api/connections', { token: patientJwt });
    assert.equal(patConns.status, 200);
    const pendingConn = (patConns.data.connections || []).find(c => (c.doctorId || c.doctor_id) === doctorId && c.status === 'pending');
    assert.ok(pendingConn, 'Patient should see pending connection request.');

    const acceptConn = await apiJson('/api/connections', {
      method: 'POST',
      token: patientJwt,
      body: { action: 'respond', connectionId: pendingConn.id, decision: 'accept', consentAccepted: true }
    });
    assert.equal(acceptConn.status, 200);
    assert.equal(acceptConn.data.connection.status, 'active');

    const refRes = await apiJson('/api/referrals', {
      method: 'POST',
      token: doctorJwt,
      body: {
        action: 'create',
        patientId,
        testName: 'Complete Blood Count (CBC)',
        testCategory: 'Hematology',
        diagnosticCenterId: centerAId,
        instructions: 'Fasting sample preferred',
        referralDate: new Date().toISOString().slice(0, 10)
      }
    });
    assert.equal(refRes.status, 201, `Referral creation failed: ${JSON.stringify(refRes.data)}`);
    const referralId = refRes.data.referrals[0].id;
    createdReferralIds.push(referralId);
    console.log('   OK: Active care connection established and doctor referral sent to Center A.');

    // 7. Diagnostic Center operations: search patient, create walk-in patient, create order, enforce FULL PAYMENT hard lock
    console.log('7. Testing Diagnostic Center patient onboarding, partial payment lock, full settlement & upload...');
    const searchPatRes = await apiJson(`/api/diagnostic-center?action=patients&q=${encodeURIComponent(runId)}`, {
      token: centerAJwt
    });
    assert.equal(searchPatRes.status, 200);
    assert.ok((searchPatRes.data.patients || []).some(p => p.id === patientId), 'Center A should find linked Patient A in search.');

    const walkInEmail = `verify.walkin.${runId}@example.com`;
    const walkInRes = await apiJson('/api/diagnostic-center', {
      method: 'POST',
      token: centerAJwt,
      body: {
        action: 'create_patient',
        fullName: `WalkIn Verify ${runId}`,
        email: walkInEmail,
        phone: '+8801900000003',
        bloodGroup: 'O+'
      }
    });
    assert.equal(walkInRes.status, 201, `Center walk-in patient creation failed: ${JSON.stringify(walkInRes.data)}`);
    createdUserIds.push(walkInRes.data.patient.id);

    const catRes = await apiJson('/api/diagnostic-center', {
      method: 'POST',
      token: centerAJwt,
      body: {
        action: 'save_catalog_test',
        testName: 'Complete Blood Count (CBC)',
        testCategory: 'Hematology',
        basePrice: 1200,
        turnaroundHours: 12
      }
    });
    assert.equal(catRes.status, 201);

    const accRefRes = await apiJson('/api/diagnostic-orders', {
      method: 'POST',
      token: centerAJwt,
      body: { action: 'accept_referral', referralId, status: 'accepted' }
    });
    assert.equal(accRefRes.status, 200);

    const createOrdRes = await apiJson('/api/diagnostic-orders', {
      method: 'POST',
      token: centerAJwt,
      body: {
        action: 'create_order',
        referralId,
        catalogTestId: catRes.data.item.id,
        testName: 'Complete Blood Count (CBC)',
        testCategory: 'Hematology',
        totalPrice: 1200,
        initialPaidAmount: 500,
        paymentMethod: 'card',
        transactionReference: `TX-${runId}`
      }
    });
    assert.equal(createOrdRes.status, 201, `Order creation failed: ${JSON.stringify(createOrdRes.data)}`);
    const orderId = createOrdRes.data.order.id;
    createdOrderIds.push(orderId);
    assert.equal(createOrdRes.data.order.payment_status, 'partially_paid');
    assert.equal(Number(createOrdRes.data.order.paid_amount), 500);
    assert.equal(Number(createOrdRes.data.order.due_amount), 700);

    // Verify HARD LOCK BEFORE FULL PAYMENT on BOTH Storage RLS and API
    const dcClient = makeAnonClient(centerAJwt);
    const pdfBuf = makePdfBuffer(`Verification CBC Report ${runId}`);
    const lockedStoragePath = `${patientId}/diagnostic/${centerAId}/${orderId}/locked_${runId}.pdf`;
    const { error: lockedStorageErr } = await dcClient.storage
      .from('medical-reports')
      .upload(lockedStoragePath, pdfBuf, { contentType: 'application/pdf' });
    assert.ok(lockedStorageErr, 'Storage RLS MUST block Center A upload while order is partially paid!');

    const lockedApiUpload = await apiJson('/api/diagnostic-orders', {
      method: 'POST',
      token: centerAJwt,
      body: {
        action: 'upload_report',
        orderId,
        testDate: new Date().toISOString().slice(0, 10),
        storagePath: lockedStoragePath
      }
    });
    assert.equal(lockedApiUpload.status, 403, 'API upload_report MUST return 403 while due_amount > 0.');

    // Settle remaining 700
    const paySettleRes = await apiJson('/api/diagnostic-orders', {
      method: 'POST',
      token: centerAJwt,
      body: {
        action: 'record_payment',
        orderId,
        amount: 700,
        paymentMethod: 'cash',
        notes: 'Balance settled at counter'
      }
    });
    assert.equal(paySettleRes.status, 200, `Final settlement failed: ${JSON.stringify(paySettleRes.data)}`);
    assert.equal(paySettleRes.data.order.payment_status, 'fully_paid');
    assert.equal(Number(paySettleRes.data.order.due_amount), 0);

    // Now upload real PDF to Supabase private storage & publish report
    const finalStoragePath = `${patientId}/diagnostic/${centerAId}/${orderId}/cbc_${runId}.pdf`;
    const { error: okStorageErr } = await dcClient.storage
      .from('medical-reports')
      .upload(finalStoragePath, pdfBuf, { contentType: 'application/pdf' });
    assert.equal(okStorageErr, null, `Storage upload after full payment failed: ${okStorageErr?.message}`);
    createdStoragePaths.push(finalStoragePath);

    const publishRes = await apiJson('/api/diagnostic-orders', {
      method: 'POST',
      token: centerAJwt,
      body: {
        action: 'upload_report',
        orderId,
        testName: 'Complete Blood Count (CBC)',
        category: 'Hematology',
        testDate: new Date().toISOString().slice(0, 10),
        storagePath: finalStoragePath,
        fileType: 'PDF',
        fileSize: '0.1 MB',
        parameters: [{ name: 'Hemoglobin', key: 'hemoglobin', result: '14.2', unit: 'g/dL', reference: '13.0-17.0', status: 'Normal' }]
      }
    });
    assert.equal(publishRes.status, 201, `Report publication failed: ${JSON.stringify(publishRes.data)}`);
    const reportId = publishRes.data.report.id;
    createdReportIds.push(reportId);
    assert.equal(publishRes.data.order.order_status, 'report_uploaded');
    console.log('   OK: Full-payment hard lock enforced, balance settled, PDF stored in private bucket, report published.');

    // 8. Cross-role Signed URL & Center B Isolation Checks
    console.log('8. Verifying authorized signed URLs (Patient, Doctor, Admin) and Center B isolation...');
    for (const [who, jwt] of [['patient', patientJwt], ['doctor', doctorJwt], ['admin', adminJwt]]) {
      const signRes = await apiJson('/api/files/signed-url', {
        method: 'POST',
        token: jwt,
        body: { filePath: finalStoragePath, kind: 'diagnostic' }
      });
      assert.equal(signRes.status, 200, `${who} must receive 200 signedUrl for diagnostic report.`);
      assert.ok(signRes.data.signedUrl?.startsWith('https://'), `${who} signedUrl must be HTTPS.`);
    }

    const unauthCenterSign = await apiJson('/api/files/signed-url', {
      method: 'POST',
      token: centerBJwt,
      body: { filePath: finalStoragePath, kind: 'diagnostic' }
    });
    assert.equal(unauthCenterSign.status, 403, 'Unrelated Center B MUST get 403 on signed URL for Center A report.');

    const centerBClient = makeAnonClient(centerBJwt);
    const { data: crossOrders } = await centerBClient.from('diagnostic_test_orders').select('id').eq('patient_id', patientId);
    assert.equal((crossOrders || []).length, 0, 'Center B must see 0 orders belonging to Center A / Patient A via RLS.');
    console.log('   OK: Cross-role signed URL & strict center isolation verified.');

    // 9. Admin governance, financial adjustment RPC, suspension lockout, and permanent ledger deletion guard
    console.log('9. Testing Admin user CRUD, suspension/reactivation, financial adjustment RPC & ledger guard...');
    const admDash = await apiJson('/api/admin/platform?resource=dashboard', { token: adminJwt });
    assert.equal(admDash.status, 200);
    assert.ok(Number(admDash.data.summary.collectedAmount) >= 1200);

    const tempPatEmail = `verify.admcreate.${runId}@example.com`;
    const createUserRes = await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: {
        action: 'create_user',
        email: tempPatEmail,
        password: commonPw,
        fullName: 'Admin Created Temporary Patient',
        role: 'patient',
        phone: '+8801711111111'
      }
    });
    assert.equal(createUserRes.status, 201);
    const adminCreatedUid = createUserRes.data.user.id;
    createdUserIds.push(adminCreatedUid);

    const suspendTempRes = await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: { action: 'set_account_status', userId: adminCreatedUid, accountStatus: 'suspended', reason: 'E2E suspension check' }
    });
    assert.equal(suspendTempRes.status, 200);

    const delTempRes = await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: { action: 'delete_user', userId: adminCreatedUid, mode: 'permanent', confirmText: 'PERMANENTLY DELETE' }
    });
    assert.equal(delTempRes.status, 200);

    // Ledger permanent delete block (409) when patient has payment history
    const blockDelPatRes = await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: { action: 'delete_user', userId: patientId, mode: 'permanent', confirmText: 'PERMANENTLY DELETE' }
    });
    assert.equal(blockDelPatRes.status, 409, 'Permanent user deletion MUST be blocked (409) when immutable ledger rows exist.');

    // Create a second walk-in order (pre-upload) to test admin payment adjustment RPC & reversal
    const walkInId = walkInRes.data.patient.id;
    const ord2Res = await apiJson('/api/diagnostic-orders', {
      method: 'POST',
      token: centerAJwt,
      body: {
        action: 'create_order',
        patientId: walkInId,
        testName: 'Lipid Profile',
        testCategory: 'Biochemistry',
        totalPrice: 800,
        initialPaidAmount: 800,
        paymentMethod: 'cash'
      }
    });
    assert.equal(ord2Res.status, 201, `Walk-in order creation failed: ${JSON.stringify(ord2Res.data)}`);
    const order2Id = ord2Res.data.order.id;
    createdOrderIds.push(order2Id);

    // Financial adjustment RPC (-100 adjustment)
    const adjRes = await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: {
        action: 'record_payment_adjustment',
        orderId: order2Id,
        amount: -100,
        transactionType: 'adjustment',
        paymentMethod: 'other',
        notes: 'E2E administrative discount adjustment'
      }
    });
    assert.equal(adjRes.status, 200, `Payment adjustment failed: ${JSON.stringify(adjRes.data)}`);
    assert.equal(Number(adjRes.data.order.paid_amount), 700);
    assert.equal(Number(adjRes.data.order.due_amount), 100);
    assert.equal(adjRes.data.order.payment_status, 'partially_paid');

    // Suspend Center A and confirm immediate API rejection (401 auth ban or 403 profile lockout) & blocked login
    const suspCenter = await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: { action: 'set_account_status', userId: centerAId, accountStatus: 'suspended', reason: 'E2E suspend' }
    });
    assert.equal(suspCenter.status, 200);

    const blockedCenterCall = await apiJson('/api/diagnostic-center', { token: centerAJwt });
    assert.ok([401, 403].includes(blockedCenterCall.status), `Suspended center must receive immediate 401/403 lockout, got ${blockedCenterCall.status}`);

    const { error: suspLoginErr } = await makeAnonClient().auth.signInWithPassword({ email: centerAEmail, password: commonPw });
    assert.ok(suspLoginErr, 'Suspended center login MUST fail while suspended.');

    await apiJson('/api/admin/platform', {
      method: 'POST',
      token: adminJwt,
      body: { action: 'set_account_status', userId: centerAId, accountStatus: 'active', reason: 'Restore after E2E' }
    });
    console.log('   OK: Admin CRUD, immutable ledger guard (409), adjustment RPC & immediate suspension lockout verified.');

    // 10. Real Chromium UI Verification against connected remote Supabase (no e2e_auth bypass!)
    console.log('10. Launching real headless Chromium to verify Admin & Patient live portals against Supabase...');
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
    });
    try {
      // Context A: Unlocked Test Admin real login -> /admin/dashboard, /admin/users, /admin/doctors, /admin/data
      const adminCtx = await browser.createBrowserContext();
      const adminPage = await adminCtx.newPage();
      const adminErrors = [];
      adminPage.on('pageerror', err => adminErrors.push(err.message));
      adminPage.on('console', msg => {
        if (msg.type() === 'error') adminErrors.push(msg.text());
      });

      await adminPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
      await adminPage.type('input[type="email"]', adminEmail);
      await adminPage.type('input[type="password"]', strongAdminPw);
      await Promise.all([
        adminPage.waitForNavigation({ waitUntil: 'networkidle0', timeout: 20000 }).catch(() => {}),
        adminPage.click('button[type="submit"]')
      ]);
      await adminPage.waitForFunction(() => window.location.pathname.startsWith('/admin/dashboard'), { timeout: 20000 });
      await adminPage.waitForFunction(() => document.body.innerText.includes('Platform Administration Dashboard'), { timeout: 15000 });

      for (const route of ['/admin/users', '/admin/doctors', '/admin/data']) {
        await adminPage.goto(`${BASE_URL}${route}`, { waitUntil: 'networkidle0' });
        await new Promise(r => setTimeout(r, 400));
        const hasText = await adminPage.evaluate(() => document.getElementById('root')?.innerText?.trim()?.length > 40);
        assert.equal(hasText, true, `Admin route ${route} rendered blank under real Supabase session.`);
      }
      assert.equal(adminErrors.length, 0, `Admin live UI console/page errors: ${adminErrors.join(' | ')}`);
      await adminCtx.close();

      // Context B: Patient A real login -> /dashboard, /referrals, /reports
      const patCtx = await browser.createBrowserContext();
      const patPage = await patCtx.newPage();
      const patErrors = [];
      patPage.on('pageerror', err => patErrors.push(err.message));
      patPage.on('console', msg => {
        if (msg.type() === 'error') patErrors.push(msg.text());
      });

      await patPage.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle0' });
      await patPage.type('input[type="email"]', patientEmail);
      await patPage.type('input[type="password"]', commonPw);
      await Promise.all([
        patPage.waitForNavigation({ waitUntil: 'networkidle0', timeout: 20000 }).catch(() => {}),
        patPage.click('button[type="submit"]')
      ]);
      await patPage.waitForFunction(() => window.location.pathname === '/dashboard', { timeout: 20000 });
      await patPage.goto(`${BASE_URL}/reports`, { waitUntil: 'networkidle0' });
      await patPage.waitForFunction(() => document.body.innerText.includes('Complete Blood Count'), { timeout: 15000 });
      assert.equal(patErrors.length, 0, `Patient live UI console/page errors: ${patErrors.join(' | ')}`);
      await patCtx.close();

      console.log('   OK: Live Chromium verification passed with 0 console errors & 0 page errors across Admin & Patient UIs.');
    } finally {
      await browser.close();
    }

    console.log('\n=== ALL LIVE SUPABASE INTEGRATION ASSERTIONS PASSED ===');
  } catch (innerErr) {
    console.error('\nASSERTION / STEP ERROR:', innerErr?.stack || innerErr?.message || innerErr);
    throw innerErr;
  } finally {
    console.log('\nCleaning up synthetic test storage objects, clinical rows, and auth accounts...');
    const safeRun = async (fn) => {
      try {
        await fn();
      } catch {}
    };

    if (createdStoragePaths.length > 0) {
      await safeRun(() => serviceClient.storage.from('medical-reports').remove(createdStoragePaths));
    }

    if (createdReportIds.length > 0) {
      await safeRun(() => serviceClient.from('referral_reports').delete().in('medical_report_id', createdReportIds));
      await safeRun(() => serviceClient.from('test_results').delete().in('report_id', createdReportIds));
      await safeRun(() => serviceClient.from('medical_reports').delete().in('id', createdReportIds));
    }

    if (createdReferralIds.length > 0) {
      await safeRun(() => serviceClient.from('test_referrals').delete().in('id', createdReferralIds));
    }

    if (createdUserIds.length > 0) {
      await safeRun(() => serviceClient.from('audit_logs').delete().in('actor_id', createdUserIds));
      await safeRun(() => serviceClient.from('audit_logs').delete().in('patient_id', createdUserIds));
      await safeRun(() => serviceClient.from('notifications').delete().in('user_id', createdUserIds));
      await safeRun(() => serviceClient.from('doctor_patient_connections').delete().in('patient_id', createdUserIds));
      await safeRun(() => serviceClient.from('doctor_patient_connections').delete().in('doctor_id', createdUserIds));
      await safeRun(() => serviceClient.from('diagnostic_center_patients').delete().in('center_user_id', createdUserIds));
      await safeRun(() => serviceClient.from('diagnostic_test_catalog').delete().in('center_user_id', createdUserIds));
    }

    const blockedByLedgerUserIds = [];
    for (const uid of createdUserIds) {
      const { error } = await serviceClient.auth.admin.deleteUser(uid);
      if (error) {
        blockedByLedgerUserIds.push(uid);
      }
    }

    if (blockedByLedgerUserIds.length > 0) {
      const reason = 'Suspended synthetic integration test account awaiting SQL Editor purge';
      const now = new Date().toISOString();
      for (const uid of blockedByLedgerUserIds) {
        await safeRun(() => serviceClient.auth.admin.updateUserById(uid, { ban_duration: '876000h' }));
      }
      await safeRun(() =>
        serviceClient
          .from('profiles')
          .update({ account_status: 'suspended', suspended_at: now, suspended_reason: reason, updated_at: now })
          .in('id', blockedByLedgerUserIds)
      );
      await safeRun(() =>
        serviceClient
          .from('doctor_profiles')
          .update({ verification_status: 'suspended', suspended_at: now, verification_notes: reason, updated_at: now })
          .in('user_id', blockedByLedgerUserIds)
      );
      await safeRun(() =>
        serviceClient
          .from('diagnostic_centers')
          .update({ verification_status: 'suspended', suspended_at: now, verification_notes: reason, updated_at: now })
          .in('user_id', blockedByLedgerUserIds)
      );
    }

    const postCleanupSummary = {
      baselineCounts,
      currentCounts: await getCounts(),
      syntheticOrderIdsWithImmutableLedger: createdOrderIds,
      remainingSyntheticUserIds: blockedByLedgerUserIds
    };
    console.log('Post-run cleanup summary (UUIDs only):', JSON.stringify(postCleanupSummary, null, 2));
  }
}

main().catch((err) => {
  console.error('\nLIVE VERIFICATION FAILED:', err);
  process.exit(1);
});
