import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ApiError,
  generateDiagnosticCenterCode,
  generateDoctorCode,
  getBearerToken,
  isValidUuid,
  requireActiveAdmin,
  sanitizeDiagnosticCenterPublicInfo,
  sanitizeDoctorPublicInfo,
  timingSafeCompare
} from '../api/_lib/authHelpers.js';
import doctorHandler from '../api/doctor/index.js';
import diagnosticCenterHandler from '../api/diagnostic-center/index.js';
import diagnosticOrdersHandler from '../api/diagnostic-orders/index.js';
import connectionsHandler from '../api/connections/index.js';
import prescriptionsHandler from '../api/prescriptions/index.js';
import referralsHandler from '../api/referrals/index.js';
import signedUrlHandler from '../api/files/signed-url.js';
import adminDoctorsHandler from '../api/_lib/adminDoctorsHandler.js';
import adminPlatformHandler from '../api/admin/platform.js';
import cronRemindersHandler, {
  addDaysIso,
  getLocalDateInTimezone,
  isReminderDueForEvaluation
} from '../api/cron/reminders.js';
import { detectSignature, validateDocumentFile } from '../src/services/ocr/imagePreprocessor.js';
import deleteAccountHandler from '../api/user/delete-account.js';
import { profileService } from '../src/services/profileService.js';

function createMockReqRes({ method = 'GET', headers = {}, body = null, query = {} } = {}) {
  const req = { method, headers, body, query };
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

test('Doctor-Patient Auth Helpers & Security Boundary Checks', async (t) => {
  await t.test('1. generateDoctorCode creates non-ambiguous DR- codes', () => {
    const seen = new Set();
    for (let i = 0; i < 50; i++) {
      const code = generateDoctorCode();
      assert.match(code, /^DR-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
      assert.ok(!/[01IO]/.test(code.slice(3)), `Code should not contain ambiguous chars: ${code}`);
      seen.add(code);
    }
    assert.equal(seen.size, 50);
  });

  await t.test('2. sanitizeDoctorPublicInfo strips sensitive credential & audit columns', () => {
    const raw = {
      user_id: '11111111-1111-4111-8111-111111111111',
      doctor_code: 'DR-TEST2345',
      full_name: 'Clara Adams',
      professional_title: 'MD',
      specialization: 'Internal Medicine',
      license_number: 'SENSITIVE-LIC-999999',
      verified_by: '22222222-2222-4222-8222-222222222222',
      verification_notes: 'Internal admin verification memo',
      country_of_practice: 'United States',
      institution: 'City Medical Center',
      professional_contact: '+1-555-0199',
      bio: 'Preventive diagnostics specialist',
      verification_status: 'approved'
    };

    const sanitized = sanitizeDoctorPublicInfo(raw, 'https://signed.example/avatar.jpg');
    assert.equal(sanitized.doctorCode, 'DR-TEST2345');
    assert.equal(sanitized.fullName, 'Clara Adams');
    assert.equal(sanitized.avatarUrl, 'https://signed.example/avatar.jpg');
    assert.equal('license_number' in sanitized, false);
    assert.equal('licenseNumber' in sanitized, false);
    assert.equal('verified_by' in sanitized, false);
    assert.equal('verification_notes' in sanitized, false);
  });

  await t.test('3. timingSafeCompare, getBearerToken, and isValidUuid validate inputs safely', () => {
    assert.equal(timingSafeCompare('secret-token-123', 'secret-token-123'), true);
    assert.equal(timingSafeCompare('secret-token-123', 'secret-token-124'), false);
    assert.equal(timingSafeCompare('short', 'longer-secret'), false);
    assert.equal(timingSafeCompare('', 'nonempty'), false);

    assert.equal(getBearerToken({ headers: { authorization: 'Bearer abc.def.ghi' } }), 'abc.def.ghi');
    assert.equal(getBearerToken({ headers: { Authorization: 'Bearer xyz' } }), 'xyz');
    assert.equal(getBearerToken({ headers: { authorization: 'Basic 12345' } }), null);
    assert.equal(getBearerToken({ headers: {} }), null);

    assert.equal(isValidUuid('11111111-1111-4111-8111-111111111111'), true);
    assert.equal(isValidUuid('not-a-uuid'), false);
    assert.equal(isValidUuid('../etc/passwd'), false);
  });

  await t.test('4. Prescription & document upload validator enforces size, extension, MIME, and magic bytes', async () => {
    // Valid PDF header & magic bytes
    const validPdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]); // %PDF-1.4
    assert.equal(detectSignature(validPdfBytes), 'pdf');
    assert.equal(detectSignature(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), 'image');
    assert.equal(detectSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), 'image');
    assert.equal(detectSignature(new Uint8Array([0x4d, 0x5a, 0x90, 0x00])), null); // PE/EXE spoof rejected

    const validPdf = new File([validPdfBytes], 'prescription.pdf', { type: 'application/pdf' });
    const pdfCheck = await validateDocumentFile(validPdf);
    assert.equal(pdfCheck.fileType, 'pdf');

    // Invalid extension
    const exeFile = new File([new Uint8Array([0x4d, 0x5a])], 'script.exe', { type: 'application/octet-stream' });
    await assert.rejects(validateDocumentFile(exeFile), /Unsupported file extension/);

    // Invalid MIME type disguised with .pdf extension
    const badMimePdf = new File([new Uint8Array([0x4d, 0x5a, 0x90, 0x00])], 'evil.pdf', { type: 'application/x-msdownload' });
    await assert.rejects(validateDocumentFile(badMimePdf), /Unsupported MIME type/);

    // Exceeds 10 MB limit
    const bigBuf = new Uint8Array(10 * 1024 * 1024 + 64);
    bigBuf[0] = 0x25; bigBuf[1] = 0x50; bigBuf[2] = 0x44; bigBuf[3] = 0x46;
    const hugePdf = new File([bigBuf], 'huge.pdf', { type: 'application/pdf' });
    await assert.rejects(validateDocumentFile(hugePdf), /10 MB/);
  });

  await t.test('5. API endpoint method, credential & auth boundaries fail closed cleanly', async () => {
    // Doctor register rejects incomplete payload with 400
    {
      const { req, res } = createMockReqRes({
        method: 'POST',
        body: { action: 'register', email: 'doc@example.com', password: '123' }
      });
      await doctorHandler(req, res);
      assert.equal(res.statusCode, 400);
      assert.match(res.payload.error, /required professional registration/i);
    }

    // Unsupported HTTP methods return 405
    for (const [handler, method] of [
      [doctorHandler, 'DELETE'],
      [connectionsHandler, 'PUT'],
      [prescriptionsHandler, 'DELETE'],
      [referralsHandler, 'PATCH'],
      [signedUrlHandler, 'GET']
    ]) {
      const { req, res } = createMockReqRes({ method });
      await handler(req, res);
      assert.equal(res.statusCode, 405);
    }

    // Unauthenticated access to protected endpoints always fails with 401
    for (const [handler, method] of [
      [doctorHandler, 'GET'],
      [connectionsHandler, 'GET'],
      [prescriptionsHandler, 'GET'],
      [referralsHandler, 'GET'],
      [signedUrlHandler, 'POST']
    ]) {
      const { req, res } = createMockReqRes({ method, body: { filePath: 'a/b.pdf' } });
      await handler(req, res);
      assert.equal(res.statusCode, 401);
      assert.match(res.payload.error, /Authentication required/);
    }

    // Admin endpoint rejects invalid/missing credentials without exposing privileged data
    const prevSecret = process.env.ADMIN_VERIFICATION_SECRET;
    process.env.ADMIN_VERIFICATION_SECRET = 'configured-test-admin-secret';
    try {
      const { req, res } = createMockReqRes({
        method: 'GET',
        headers: { 'x-admin-secret': 'wrong-secret' }
      });
      await adminDoctorsHandler(req, res);
      assert.equal(res.statusCode, 401);
    } finally {
      if (prevSecret === undefined) {
        delete process.env.ADMIN_VERIFICATION_SECRET;
      } else {
        process.env.ADMIN_VERIFICATION_SECRET = prevSecret;
      }
    }
  });

  await t.test('6. ApiError preserves HTTP status codes and delete-account endpoint enforces authentication', async () => {
    const err = new ApiError(403, 'Connection revoked.');
    assert.equal(err.status, 403);
    assert.equal(err.message, 'Connection revoked.');

    const { req, res } = createMockReqRes({ method: 'POST', body: {} });
    await deleteAccountHandler(req, res);
    assert.equal(res.statusCode, 401);
  });
});

function createStubProfileClient({ authUserId = null, authEmail = 'patient@example.com', initialProfile = null } = {}) {
  let profile = initialProfile ? { ...initialProfile } : null;
  let upsertCalls = 0;
  let lastUpsertPayload = null;

  return {
    get upsertCalls() {
      return upsertCalls;
    },
    get lastUpsertPayload() {
      return lastUpsertPayload;
    },
    get storedProfile() {
      return profile ? { ...profile } : null;
    },
    auth: {
      async getUser() {
        if (!authUserId) {
          return { data: { user: null }, error: { message: 'No session' } };
        }
        return {
          data: {
            user: {
              id: authUserId,
              email: authEmail,
              user_metadata: { full_name: 'Auth Metadata Name' }
            }
          },
          error: null
        };
      }
    },
    from(table) {
      assert.equal(table, 'profiles');
      return {
        select() {
          return {
            eq(col, val) {
              assert.equal(col, 'id');
              return {
                async single() {
                  if (!profile || profile.id !== val) {
                    return { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' } };
                  }
                  return { data: { ...profile }, error: null };
                }
              };
            }
          };
        },
        async upsert(payload, options) {
          upsertCalls += 1;
          lastUpsertPayload = { ...payload };
          assert.equal(options?.onConflict, 'id');
          assert.equal(options?.ignoreDuplicates, true);
          if (!profile) {
            profile = {
              role: 'patient', // Mirrors DB DEFAULT 'patient'
              blood_group: null,
              ...payload
            };
          }
          return { error: null };
        }
      };
    }
  };
}

test('Missing-Profile Recovery (profileService.ensureProfileExists) Security & Idempotency', async (t) => {
  await t.test('1. Creates missing profile once without transmitting elevated role field', async () => {
    const uid = '11111111-1111-4111-8111-111111111111';
    const stub = createStubProfileClient({ authUserId: uid, authEmail: 'alice.recover@example.com' });

    const recovered = await profileService.ensureProfileExists(uid, { full_name: 'Alice Recovered', role: 'admin' }, stub);
    assert.equal(stub.upsertCalls, 1);
    assert.equal('role' in stub.lastUpsertPayload, false, 'Client recovery payload must never specify role');
    assert.equal(recovered.id, uid);
    assert.equal(recovered.full_name, 'Alice Recovered');
    assert.equal(recovered.username, 'alice.recover');
    assert.equal(recovered.role, 'patient');
  });

  await t.test('2. Existing patient/doctor/admin profiles are returned untouched with zero overwrites', async () => {
    for (const role of ['patient', 'doctor', 'admin']) {
      const uid = '22222222-2222-4222-8222-222222222222';
      const initial = { id: uid, full_name: `Existing ${role}`, username: `${role}.user`, blood_group: 'O+', role };
      const stub = createStubProfileClient({ authUserId: uid, initialProfile: initial });

      const result = await profileService.ensureProfileExists(uid, { full_name: 'New Overwrite Attempt' }, stub);
      assert.equal(stub.upsertCalls, 0);
      assert.equal(result.full_name, `Existing ${role}`);
      assert.equal(result.blood_group, 'O+');
      assert.equal(result.role, role);
    }
  });

  await t.test('3. Repeated and concurrent recovery calls remain idempotent without overwriting data', async () => {
    const uid = '33333333-3333-4333-8333-333333333333';
    const stub = createStubProfileClient({ authUserId: uid, authEmail: 'concurrent@example.com' });

    const [first, second, third] = await Promise.all([
      profileService.ensureProfileExists(uid, { full_name: 'Concurrent User' }, stub),
      profileService.ensureProfileExists(uid, { full_name: 'Other Name' }, stub),
      profileService.ensureProfileExists(uid, { full_name: 'Third Name' }, stub)
    ]);

    assert.equal(first.role, 'patient');
    assert.equal(second.full_name, first.full_name);
    assert.equal(third.full_name, first.full_name);
    const repeat = await profileService.ensureProfileExists(uid, { full_name: 'Later Call' }, stub);
    assert.equal(repeat.full_name, first.full_name);
  });

  await t.test('4. Rejects unauthenticated callers and cross-user profile creation attempts', async () => {
    const stubAnon = createStubProfileClient({ authUserId: null });
    await assert.rejects(
      profileService.ensureProfileExists('11111111-1111-4111-8111-111111111111', {}, stubAnon),
      /Authentication session required/
    );
    assert.equal(stubAnon.upsertCalls, 0);

    const stubMismatch = createStubProfileClient({ authUserId: '11111111-1111-4111-8111-111111111111' });
    await assert.rejects(
      profileService.ensureProfileExists('22222222-2222-4222-8222-222222222222', {}, stubMismatch),
      /Unauthorized: cannot create or access another user profile/
    );
    assert.equal(stubMismatch.upsertCalls, 0);
  });
});

test('Diagnostic Center API Helpers, Role Boundaries & Input Validation', async (t) => {
  await t.test('1. generateDiagnosticCenterCode generates unique unambiguous DC- codes', () => {
    const seen = new Set();
    for (let i = 0; i < 50; i++) {
      const code = generateDiagnosticCenterCode();
      assert.match(code, /^DC-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
      assert.ok(!/[01IO]/.test(code.slice(3)), `Code should not contain ambiguous chars: ${code}`);
      seen.add(code);
    }
    assert.equal(seen.size, 50);
  });

  await t.test('2. sanitizeDiagnosticCenterPublicInfo strips private registration & verification audit metadata', () => {
    const raw = {
      user_id: '99999999-9999-4999-8999-999999999999',
      center_code: 'DC-APEX2345',
      center_name: 'Apex Clinical Diagnostics',
      registration_number: 'GOV-SENSITIVE-REG-991',
      address: '12 Lab Road',
      city: 'Dhaka',
      country: 'Bangladesh',
      phone: '+880-1711-000111',
      contact_email: 'frontdesk@apex.example',
      operating_hours: '08:00 - 22:00',
      accreditation: 'ISO 15189',
      description: 'Hematology & Biochemistry',
      verification_status: 'approved',
      verified_by: '77777777-7777-4777-8777-777777777777',
      verification_notes: 'Internal admin memo'
    };

    const sanitized = sanitizeDiagnosticCenterPublicInfo(raw);
    assert.equal(sanitized.centerCode, 'DC-APEX2345');
    assert.equal(sanitized.centerName, 'Apex Clinical Diagnostics');
    assert.equal(sanitized.accreditation, 'ISO 15189');
    assert.equal('registration_number' in sanitized, false);
    assert.equal('registrationNumber' in sanitized, false);
    assert.equal('verified_by' in sanitized, false);
    assert.equal('verification_notes' in sanitized, false);
  });

  await t.test('3. Diagnostic center & orders endpoints enforce HTTP methods (405), auth (401), and registration validation (400)', async () => {
    // Unsupported methods return 405
    for (const [handler, method] of [
      [diagnosticCenterHandler, 'DELETE'],
      [diagnosticOrdersHandler, 'PUT'],
      [diagnosticOrdersHandler, 'DELETE']
    ]) {
      const { req, res } = createMockReqRes({ method });
      await handler(req, res);
      assert.equal(res.statusCode, 405);
    }

    // Protected routes reject unauthenticated callers with 401 fail-closed
    for (const [handler, method, body] of [
      [diagnosticCenterHandler, 'GET', null],
      [diagnosticCenterHandler, 'PATCH', { centerName: 'Hijacked' }],
      [diagnosticCenterHandler, 'POST', { action: 'create_patient', fullName: 'Walkin' }],
      [diagnosticOrdersHandler, 'GET', null],
      [diagnosticOrdersHandler, 'POST', { action: 'record_payment', amount: 100 }]
    ]) {
      const { req, res } = createMockReqRes({ method, body });
      await handler(req, res);
      assert.equal(res.statusCode, 401);
      assert.match(res.payload.error, /Authentication required/);
    }

    // Incomplete facility registration returns 400
    {
      const { req, res } = createMockReqRes({
        method: 'POST',
        body: {
          action: 'register',
          email: 'center@example.com',
          password: 'password123',
          centerName: 'Incomplete Center'
        }
      });
      await diagnosticCenterHandler(req, res);
      assert.equal(res.statusCode, 400);
      assert.match(res.payload.error, /required diagnostic center registration/i);
    }

    // Admin entity verification also rejects unauthenticated / wrong secret requests cleanly
    const prevSecret = process.env.ADMIN_VERIFICATION_SECRET;
    process.env.ADMIN_VERIFICATION_SECRET = 'configured-test-dc-admin-secret';
    try {
      const { req, res } = createMockReqRes({
        method: 'POST',
        headers: { 'x-admin-secret': 'wrong-secret' },
        body: { entityType: 'diagnostic_center', targetUserId: '99999999-9999-4999-8999-999999999999', action: 'approve' }
      });
      await adminDoctorsHandler(req, res);
      assert.equal(res.statusCode, 401);
    } finally {
      if (prevSecret === undefined) {
        delete process.env.ADMIN_VERIFICATION_SECRET;
      } else {
        process.env.ADMIN_VERIFICATION_SECRET = prevSecret;
      }
    }
  });
});

test('Administrator Platform Auth & API Boundary Checks', async (t) => {
  await t.test('1. Admin platform endpoint enforces allowed HTTP methods (405)', async () => {
    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      const { req, res } = createMockReqRes({ method });
      await adminPlatformHandler(req, res);
      assert.equal(res.statusCode, 405);
    }
  });

  await t.test('2. Admin platform GET/POST and requireActiveAdmin reject unauthenticated callers (401)', async () => {
    for (const [method, query, body] of [
      ['GET', { resource: 'dashboard' }, null],
      ['GET', { resource: 'users' }, null],
      ['POST', {}, { action: 'create_user', email: 'rogue@example.com' }],
      ['POST', {}, { action: 'delete_user', userId: '99999999-9999-4999-8999-999999999999' }],
      ['POST', {}, { action: 'complete_first_password_change', currentPassword: 'a', newPassword: 'Password123' }]
    ]) {
      const { req, res } = createMockReqRes({ method, query, body });
      await adminPlatformHandler(req, res);
      assert.equal(res.statusCode, 401);
      assert.match(res.payload.error, /Authentication required/);
    }

    await assert.rejects(
      requireActiveAdmin({ headers: {} }),
      (err) => err instanceof ApiError && err.status === 401
    );
  });

  await t.test('3. Consolidated /api/admin/platform?__scope=doctors preserves doctor verification boundaries', async () => {
    const { req, res } = createMockReqRes({
      method: 'GET',
      query: { __scope: 'doctors' },
      headers: { 'x-admin-secret': 'wrong-secret' }
    });
    await adminPlatformHandler(req, res);
    assert.equal(res.statusCode, 401);
  });
});

test('QA Regression Checks: Cron Auth, Delete-Account Auth & Safe Method Boundaries', async (t) => {
  await t.test('1. /api/cron/reminders enforces GET/POST (405) and constant-time CRON_SECRET verification (401)', async () => {
    const prevSecret = process.env.CRON_SECRET;
    try {
      for (const method of ['PUT', 'DELETE', 'PATCH']) {
        const { req, res } = createMockReqRes({ method });
        await cronRemindersHandler(req, res);
        assert.equal(res.statusCode, 405);
      }

      process.env.CRON_SECRET = 'super-secret-cron-token-123';
      const missingRes = createMockReqRes({ method: 'POST', headers: {} });
      await cronRemindersHandler(missingRes.req, missingRes.res);
      assert.equal(missingRes.res.statusCode, 401);

      const wrongLenRes = createMockReqRes({
        method: 'POST',
        headers: { authorization: 'Bearer wrong' }
      });
      await cronRemindersHandler(wrongLenRes.req, wrongLenRes.res);
      assert.equal(wrongLenRes.res.statusCode, 401);

      const sameLenWrongRes = createMockReqRes({
        method: 'POST',
        headers: { authorization: 'Bearer super-secret-cron-token-999' }
      });
      await cronRemindersHandler(sameLenWrongRes.req, sameLenWrongRes.res);
      assert.equal(sameLenWrongRes.res.statusCode, 401);
    } finally {
      if (prevSecret === undefined) {
        delete process.env.CRON_SECRET;
      } else {
        process.env.CRON_SECRET = prevSecret;
      }
    }
  });

  await t.test('2. /api/user/delete-account rejects non-POST (405) and missing or malformed Bearer tokens (401)', async () => {
    for (const method of ['GET', 'PUT', 'DELETE']) {
      const { req, res } = createMockReqRes({ method });
      await deleteAccountHandler(req, res);
      assert.equal(res.statusCode, 405);
    }

    for (const headers of [{}, { authorization: 'Basic abc' }, { authorization: 'Bearer   ' }]) {
      const { req, res } = createMockReqRes({ method: 'POST', headers });
      await deleteAccountHandler(req, res);
      assert.equal(res.statusCode, 401);
    }
  });

  await t.test('3. cron/reminders advance_notice & user timezone logic computes local trigger window accurately', () => {
    const utcEvening = new Date('2026-12-06T20:00:00.000Z');
    assert.equal(getLocalDateInTimezone(utcEvening, 'UTC'), '2026-12-06');
    assert.equal(getLocalDateInTimezone(utcEvening, 'Asia/Dhaka'), '2026-12-07');
    assert.equal(addDaysIso('2026-12-07', 7), '2026-12-14');

    const weekAheadDhaka = isReminderDueForEvaluation(
      { due_date: '2026-12-14', advance_notice: '1 week' },
      utcEvening,
      'Asia/Dhaka'
    );
    assert.equal(weekAheadDhaka.due, true);
    assert.equal(weekAheadDhaka.localToday, '2026-12-07');

    const weekAheadUtc = isReminderDueForEvaluation(
      { due_date: '2026-12-14', advance_notice: '1 week' },
      utcEvening,
      'UTC'
    );
    assert.equal(weekAheadUtc.due, false);

    const farFuture = isReminderDueForEvaluation(
      { due_date: '2026-12-20', advance_notice: '1 day' },
      utcEvening,
      'UTC'
    );
    assert.equal(farFuture.due, false);
  });

  await t.test('4. /api/files/signed-url rejects non-POST (405) and unauthenticated requests (401)', async () => {
    const getRes = createMockReqRes({ method: 'GET' });
    await signedUrlHandler(getRes.req, getRes.res);
    assert.equal(getRes.res.statusCode, 405);

    const postRes = createMockReqRes({ method: 'POST', body: { filePath: 'a/b', kind: 'avatar' } });
    await signedUrlHandler(postRes.req, postRes.res);
    assert.equal(postRes.res.statusCode, 401);
  });
});
