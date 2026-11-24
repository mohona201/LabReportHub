import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';

const MIGRATION_1 = path.resolve(
  process.cwd(),
  'supabase/migrations/20261030000000_create_labreporthub_schema.sql'
);
const MIGRATION_2 = path.resolve(
  process.cwd(),
  'supabase/migrations/20261122000000_doctor_patient_workflow.sql'
);

const IDS = {
  patientA: '11111111-1111-4111-8111-111111111111',
  patientB: '22222222-2222-4222-8222-222222222222',
  doctorA: '33333333-3333-4333-8333-333333333333',
  doctorB: '44444444-4444-4444-8444-444444444444',
  doctorPending: '55555555-5555-4555-8555-555555555555',
  doctorSuspended: '66666666-6666-4666-8666-666666666666',
  admin: '77777777-7777-4777-8777-777777777777'
};

async function createSupabaseTestDb() {
  const db = new PGlite();

  // Bootstrap minimal Supabase auth, storage, and roles matching Supabase Postgres
  await db.exec(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        CREATE ROLE service_role NOLOGIN BYPASSRLS;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'supabase_auth_admin') THEN
        CREATE ROLE supabase_auth_admin NOLOGIN BYPASSRLS;
      END IF;
    END $$;

    GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

    CREATE SCHEMA IF NOT EXISTS auth;
    GRANT USAGE ON SCHEMA auth TO anon, authenticated, service_role;

    CREATE TABLE IF NOT EXISTS auth.users (
      id UUID PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      raw_user_meta_data JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    CREATE OR REPLACE FUNCTION auth.uid()
    RETURNS UUID
    LANGUAGE sql
    STABLE
    AS $$
      SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::UUID;
    $$;

    CREATE OR REPLACE FUNCTION auth.role()
    RETURNS TEXT
    LANGUAGE sql
    STABLE
    AS $$
      SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), current_user);
    $$;

    GRANT EXECUTE ON FUNCTION auth.uid() TO anon, authenticated, service_role;
    GRANT EXECUTE ON FUNCTION auth.role() TO anon, authenticated, service_role;

    CREATE SCHEMA IF NOT EXISTS storage;
    GRANT USAGE ON SCHEMA storage TO anon, authenticated, service_role;

    CREATE TABLE IF NOT EXISTS storage.buckets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      public BOOLEAN DEFAULT false,
      file_size_limit BIGINT,
      allowed_mime_types TEXT[]
    );

    CREATE TABLE IF NOT EXISTS storage.objects (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      bucket_id TEXT NOT NULL REFERENCES storage.buckets(id),
      name TEXT NOT NULL,
      owner UUID,
      created_at TIMESTAMPTZ DEFAULT now()
    );

    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated, service_role;

    CREATE OR REPLACE FUNCTION storage.foldername(name TEXT)
    RETURNS TEXT[]
    LANGUAGE sql
    IMMUTABLE
    AS $$
      SELECT string_to_array(regexp_replace(name, '/[^/]+$', ''), '/');
    $$;
  `);

  // Set default grants similar to legacy Supabase before running migration 1
  await db.exec(`
    ALTER DEFAULT PRIVILEGES IN SCHEMA public
      GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated, service_role;
  `);

  const sql1 = fs.readFileSync(MIGRATION_1, 'utf8');
  // Strip uuid-ossp extension if not bundled in PGlite (gen_random_uuid is built-in in PG15+)
  const safeSql1 = sql1.replace(/CREATE EXTENSION IF NOT EXISTS "uuid-ossp";/gi, '');
  await db.exec(safeSql1);

  const sql2 = fs.readFileSync(MIGRATION_2, 'utf8');
  await db.exec(sql2);
  // Run migration 2 a second time to verify idempotency
  await db.exec(sql2);

  // Seed test accounts (auth.users triggers handle_new_user -> creates profiles with role='patient')
  const users = [
    [IDS.patientA, 'patient.a@example.com', 'Patient Alice'],
    [IDS.patientB, 'patient.b@example.com', 'Patient Bob'],
    [IDS.doctorA, 'doctor.a@example.com', 'Dr. Clara Adams'],
    [IDS.doctorB, 'doctor.b@example.com', 'Dr. David Brown'],
    [IDS.doctorPending, 'doctor.pending@example.com', 'Dr. Pending'],
    [IDS.doctorSuspended, 'doctor.suspended@example.com', 'Dr. Suspended'],
    [IDS.admin, 'admin@example.com', 'System Admin']
  ];

  for (const [id, email, fullName] of users) {
    await db.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3::jsonb)`,
      [id, email, JSON.stringify({ full_name: fullName })]
    );
  }

  // Simulate server-side admin/service setup for doctor & admin roles
  await db.query(`UPDATE public.profiles SET role = 'doctor' WHERE id IN ($1, $2, $3, $4)`, [
    IDS.doctorA,
    IDS.doctorB,
    IDS.doctorPending,
    IDS.doctorSuspended
  ]);
  await db.query(`UPDATE public.profiles SET role = 'admin' WHERE id = $1`, [IDS.admin]);

  await db.query(
    `INSERT INTO public.doctor_profiles (
       user_id, doctor_code, full_name, professional_title, specialization,
       license_number, country_of_practice, institution, professional_contact,
       verification_status, verified_at
     ) VALUES
     ($1, 'DR-ALICE001', 'Dr. Clara Adams', 'MD', 'Internal Medicine', 'LIC-A-1001', 'US', 'Metro Clinic', '+1-555-1001', 'approved', now()),
     ($2, 'DR-BROWN002', 'Dr. David Brown', 'MD', 'Cardiology', 'LIC-B-2002', 'US', 'Heart Center', '+1-555-2002', 'approved', now()),
     ($3, 'DR-PEND0003', 'Dr. Pending', 'MBBS', 'General Practice', 'LIC-P-3003', 'US', 'City Clinic', '+1-555-3003', 'pending_verification', NULL),
     ($4, 'DR-SUSP0004', 'Dr. Suspended', 'MD', 'Dermatology', 'LIC-S-4004', 'US', 'Skin Clinic', '+1-555-4004', 'suspended', NULL)`,
    [IDS.doctorA, IDS.doctorB, IDS.doctorPending, IDS.doctorSuspended]
  );

  // Seed existing patient medical reports, test results, vaccines, and storage objects
  const repAId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const repBId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  await db.query(
    `INSERT INTO public.medical_reports (id, user_id, test_name, category, test_date, diagnostic_center, ocr_status, file_path)
     VALUES
     ($1, $2, 'Complete Blood Count', 'Hematology', CURRENT_DATE - 5, 'City Lab', 'verified', $3),
     ($4, $5, 'Lipid Profile', 'Lipid', CURRENT_DATE - 3, 'Metro Lab', 'verified', $6)`,
    [
      repAId,
      IDS.patientA,
      `${IDS.patientA}/rep_1/cbc.pdf`,
      repBId,
      IDS.patientB,
      `${IDS.patientB}/rep_2/lipid.pdf`
    ]
  );

  await db.query(
    `INSERT INTO public.test_results (user_id, report_id, parameter_name, result_value, numeric_value, unit, status)
     VALUES
     ($1, $2, 'Hemoglobin', '13.8', 13.8, 'g/dL', 'Normal'),
     ($3, $4, 'Total Cholesterol', '210', 210, 'mg/dL', 'High')`,
    [IDS.patientA, repAId, IDS.patientB, repBId]
  );

  await db.query(
    `INSERT INTO public.vaccine_records (user_id, vaccine_name, dose_label, date_given, status)
     VALUES
     ($1, 'Influenza', 'Annual', CURRENT_DATE - 30, 'Completed'),
     ($2, 'Hepatitis B', 'Dose 1', CURRENT_DATE - 60, 'Completed')`,
    [IDS.patientA, IDS.patientB]
  );

  await db.query(
    `INSERT INTO storage.objects (bucket_id, name, owner)
     VALUES
     ('medical-reports', $1, $2),
     ('medical-reports', $3, $4)`,
    [`${IDS.patientA}/rep_1/cbc.pdf`, IDS.patientA, `${IDS.patientB}/rep_2/lipid.pdf`, IDS.patientB]
  );

  return { db, repAId, repBId };
}

async function runAs(db, role, userId, fn) {
  await db.exec('BEGIN');
  try {
    await db.query(`SELECT set_config('request.jwt.claim.role', $1, true)`, [role]);
    await db.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [userId || '']);
    await db.exec(`SET LOCAL ROLE ${role}`);
    const result = await fn(db);
    await db.exec('COMMIT');
    return result;
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }
}

async function runWithContext(db, { sqlRole = null, claimRole = '', claimsJson = '', userId = '' } = {}, fn) {
  await db.exec('BEGIN');
  try {
    await db.query(`SELECT set_config('request.jwt.claim.role', $1, true)`, [claimRole]);
    await db.query(`SELECT set_config('request.jwt.claims', $1, true)`, [claimsJson]);
    await db.query(`SELECT set_config('request.jwt.claim.sub', $1, true)`, [userId || '']);
    if (sqlRole) {
      await db.exec(`SET LOCAL ROLE ${sqlRole}`);
    }
    const result = await fn(db);
    await db.exec('COMMIT');
    return result;
  } catch (err) {
    await db.exec('ROLLBACK');
    throw err;
  }
}

test('PostgreSQL Migration & Real RLS Security Verification', async (t) => {
  const { db, repAId, repBId } = await createSupabaseTestDb();

  await t.test('1. Existing patients keep patient role and cannot self-escalate to doctor or admin', async () => {
    const profileRes = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`SELECT id, role FROM public.profiles WHERE id = $1`, [IDS.patientA])
    );
    assert.equal(profileRes.rows[0].role, 'patient');

    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(`UPDATE public.profiles SET role = 'doctor' WHERE id = $1`, [IDS.patientA])
      ),
      /Insufficient privileges/
    );

    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(`UPDATE public.profiles SET role = 'admin' WHERE id = $1`, [IDS.patientA])
      ),
      /Insufficient privileges/
    );

    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(`UPDATE public.profiles SET role = 'admin' WHERE id = $1`, [IDS.doctorA])
      ),
      /Insufficient privileges/
    );
  });

  await t.test('2. Doctors cannot self-approve or alter verification status', async () => {
    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorPending, (tx) =>
        tx.query(`UPDATE public.doctor_profiles SET verification_status = 'approved' WHERE user_id = $1`, [IDS.doctorPending])
      ),
      /only be changed by an authorized administrator/
    );
  });

  await t.test('3. Anonymous users cannot read any private patient or doctor tables', async () => {
    for (const table of [
      'profiles',
      'medical_reports',
      'test_results',
      'vaccine_records',
      'doctor_profiles',
      'doctor_patient_connections',
      'prescriptions',
      'test_referrals',
      'referral_reports',
      'referral_review_notes',
      'audit_logs'
    ]) {
      // Either permission denied (no anon grant) or 0 rows
      try {
        const res = await runAs(db, 'anon', null, (tx) => tx.query(`SELECT * FROM public.${table}`));
        assert.equal(res.rows.length, 0, `anon must read 0 rows from ${table}`);
      } catch (err) {
        assert.match(err.message, /permission denied/);
      }
    }
  });

  await t.test('4. Patient A and Patient B are strictly isolated', async () => {
    const reportsVisibleToA = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`SELECT id, user_id FROM public.medical_reports`)
    );
    assert.equal(reportsVisibleToA.rows.length, 1);
    assert.equal(reportsVisibleToA.rows[0].user_id, IDS.patientA);

    const filesVisibleToA = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`SELECT name FROM storage.objects WHERE bucket_id = 'medical-reports'`)
    );
    assert.equal(filesVisibleToA.rows.length, 1);
    assert.ok(filesVisibleToA.rows[0].name.startsWith(IDS.patientA));
  });

  await t.test('5. Unconnected, pending, and suspended doctors cannot access Patient A records', async () => {
    for (const docId of [IDS.doctorA, IDS.doctorPending, IDS.doctorSuspended]) {
      const repRes = await runAs(db, 'authenticated', docId, (tx) =>
        tx.query(`SELECT * FROM public.medical_reports WHERE user_id = $1`, [IDS.patientA])
      );
      assert.equal(repRes.rows.length, 0);

      const profRes = await runAs(db, 'authenticated', docId, (tx) =>
        tx.query(`SELECT * FROM public.profiles WHERE id = $1`, [IDS.patientA])
      );
      assert.equal(profRes.rows.length, 0);

      const objRes = await runAs(db, 'authenticated', docId, (tx) =>
        tx.query(`SELECT * FROM storage.objects WHERE name LIKE $1`, [`${IDS.patientA}/%`])
      );
      assert.equal(objRes.rows.length, 0);
    }

    // Pending doctor cannot initiate a connection request
    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorPending, (tx) =>
        tx.query(
          `INSERT INTO public.doctor_patient_connections (doctor_id, patient_id, requested_by, initiated_by_user_id)
           VALUES ($1, $2, 'doctor', $1)`,
          [IDS.doctorPending, IDS.patientA]
        )
      ),
      /row-level security/
    );

    // Anti-enumeration RPC is strictly executable by service_role only (never anon or authenticated)
    await assert.rejects(
      runAs(db, 'anon', null, (tx) =>
        tx.query(`SELECT public.find_patient_id_by_email('patient.a@example.com')`)
      ),
      /permission denied/
    );
    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(`SELECT public.find_patient_id_by_email('patient.a@example.com')`)
      ),
      /permission denied/
    );

    const lookupRes = await runAs(db, 'service_role', null, (tx) =>
      tx.query(`SELECT public.find_patient_id_by_email('Patient.A@Example.com') AS pid`)
    );
    assert.equal(lookupRes.rows[0].pid, IDS.patientA);

    const missingLookup = await runAs(db, 'service_role', null, (tx) =>
      tx.query(`SELECT public.find_patient_id_by_email('nobody@test.com') AS pid`)
    );
    assert.equal(missingLookup.rows[0].pid, null);
  });

  await t.test('6. Connection workflow, consent, duplicate prevention, and doctor read-only access', async () => {
    // Doctor A initiates connection to Patient A
    const insertConn = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.doctor_patient_connections (doctor_id, patient_id, requested_by, initiated_by_user_id)
         VALUES ($1, $2, 'doctor', $1) RETURNING id, status`,
        [IDS.doctorA, IDS.patientA]
      )
    );
    const connId = insertConn.rows[0].id;
    assert.equal(insertConn.rows[0].status, 'pending');

    // Duplicate pending connection is blocked
    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(
          `INSERT INTO public.doctor_patient_connections (doctor_id, patient_id, requested_by, initiated_by_user_id)
           VALUES ($1, $2, 'doctor', $1)`,
          [IDS.doctorA, IDS.patientA]
        )
      ),
      /unique constraint|duplicate key/
    );

    // Doctor A cannot activate their own doctor-initiated request!
    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(
          `UPDATE public.doctor_patient_connections SET status = 'active' WHERE id = $1`,
          [connId]
        )
      ),
      /Unauthorized connection activation/
    );

    // Still pending -> Doctor A cannot read Patient A reports
    const pendingRead = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`SELECT * FROM public.medical_reports WHERE user_id = $1`, [IDS.patientA])
    );
    assert.equal(pendingRead.rows.length, 0);

    // Patient A accepts with explicit patient_consent_at
    await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(
        `UPDATE public.doctor_patient_connections
         SET status = 'active', patient_consent_at = now()
         WHERE id = $1`,
        [connId]
      )
    );

    // Active connection grants Doctor A read access to Patient A reports, results, vaccines, storage
    const activeRead = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`SELECT id FROM public.medical_reports WHERE user_id = $1`, [IDS.patientA])
    );
    assert.equal(activeRead.rows.length, 1);

    const activeObj = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`SELECT name FROM storage.objects WHERE name LIKE $1`, [`${IDS.patientA}/%`])
    );
    assert.equal(activeObj.rows.length, 1);

    // Doctor A still CANNOT access Patient B
    const patBRead = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`SELECT id FROM public.medical_reports WHERE user_id = $1`, [IDS.patientB])
    );
    assert.equal(patBRead.rows.length, 0);

    // Doctor A CANNOT mutate or delete Patient A's existing medical reports
    const updateRep = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`UPDATE public.medical_reports SET test_name = 'Tampered' WHERE id = $1 RETURNING id`, [repAId])
    );
    assert.equal(updateRep.rows.length, 0);
  });

  await t.test('7. Prescriptions, Storage Isolation & Cross-Doctor Isolation', async () => {
    const rxId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
    const rxPath = `${IDS.patientA}/prescriptions/${IDS.doctorA}/${rxId}/rx.pdf`;

    // Doctor A uploads prescription file & row for connected Patient A
    await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('medical-reports', $1, $2)`,
        [rxPath, IDS.doctorA]
      )
    );

    await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.prescriptions (id, patient_id, doctor_id, title, prescription_date, storage_path, file_name, file_type)
         VALUES ($1, $2, $3, 'CBC Follow-up Rx', CURRENT_DATE, $4, 'rx.pdf', 'PDF')`,
        [rxId, IDS.patientA, IDS.doctorA, rxPath]
      )
    );

    // Patient A can see prescription row & storage file
    const patRx = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`SELECT id, title FROM public.prescriptions WHERE id = $1`, [rxId])
    );
    assert.equal(patRx.rows.length, 1);

    // Connect Doctor B to Patient A too, then verify Doctor B STILL cannot read Doctor A's prescription!
    const connB = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(
        `INSERT INTO public.doctor_patient_connections (doctor_id, patient_id, requested_by, initiated_by_user_id, patient_consent_at)
         VALUES ($1, $2, 'patient', $2, now()) RETURNING id`,
        [IDS.doctorB, IDS.patientA]
      )
    );
    await runAs(db, 'authenticated', IDS.doctorB, (tx) =>
      tx.query(`UPDATE public.doctor_patient_connections SET status = 'active' WHERE id = $1`, [connB.rows[0].id])
    );

    const docBReadDocARx = await runAs(db, 'authenticated', IDS.doctorB, (tx) =>
      tx.query(`SELECT * FROM public.prescriptions WHERE id = $1`, [rxId])
    );
    assert.equal(docBReadDocARx.rows.length, 0);

    const docBReadDocAFile = await runAs(db, 'authenticated', IDS.doctorB, (tx) =>
      tx.query(`SELECT * FROM storage.objects WHERE name = $1`, [rxPath])
    );
    assert.equal(docBReadDocAFile.rows.length, 0);

    // Patient A cannot upload a fake prescription into prescriptions/ folder or delete Doctor A's prescription file
    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(
          `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('medical-reports', $1, $2)`,
          [`${IDS.patientA}/prescriptions/${IDS.doctorA}/fake/fake.pdf`, IDS.patientA]
        )
      ),
      /row-level security/
    );

    const delRxFile = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`DELETE FROM storage.objects WHERE name = $1 RETURNING name`, [rxPath])
    );
    assert.equal(delRxFile.rows.length, 0);
  });

  await t.test('8. Test Referrals State Machine, Attachment Ownership & Duplicate Protection', async () => {
    const refRes = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.test_referrals (patient_id, doctor_id, test_name, test_category)
         VALUES ($1, $2, 'HbA1c', 'Diabetes') RETURNING id, status`,
        [IDS.patientA, IDS.doctorA]
      )
    );
    const refId = refRes.rows[0].id;
    assert.equal(refRes.rows[0].status, 'pending');

    // Patient A CANNOT mark referral completed directly
    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(`UPDATE public.test_referrals SET status = 'completed' WHERE id = $1`, [refId])
      ),
      /Invalid referral status transition/
    );

    // Patient A CANNOT mark result_uploaded without attaching a report
    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(`UPDATE public.test_referrals SET status = 'result_uploaded' WHERE id = $1`, [refId])
      ),
      /At least one medical report must be attached/
    );

    // Patient A CANNOT attach Patient B's medical report
    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(
          `INSERT INTO public.referral_reports (referral_id, medical_report_id, patient_id, uploaded_by)
           VALUES ($1, $2, $3, $3)`,
          [refId, repBId, IDS.patientA]
        )
      ),
      /must belong to the same patient/
    );

    // Patient A attaches their own report repAId
    await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(
        `INSERT INTO public.referral_reports (referral_id, medical_report_id, patient_id, uploaded_by, patient_note)
         VALUES ($1, $2, $3, $3, 'Attached fasting test')`,
        [refId, repAId, IDS.patientA]
      )
    );

    // Duplicate attachment of same report to same referral is rejected
    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(
          `INSERT INTO public.referral_reports (referral_id, medical_report_id, patient_id, uploaded_by)
           VALUES ($1, $2, $3, $3)`,
          [refId, repAId, IDS.patientA]
        )
      ),
      /unique constraint|duplicate key/
    );

    // Patient A marks referral as result_uploaded
    await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`UPDATE public.test_referrals SET status = 'result_uploaded' WHERE id = $1`, [refId])
    );

    // Doctor B (not the referring doctor) CANNOT review or complete Doctor A's referral
    const docBNoteAttempt = assert.rejects(
      runAs(db, 'authenticated', IDS.doctorB, (tx) =>
        tx.query(
          `INSERT INTO public.referral_review_notes (referral_id, doctor_id, patient_id, note)
           VALUES ($1, $2, $3, 'Unauthorized note')`,
          [refId, IDS.doctorB, IDS.patientA]
        )
      ),
      /row-level security/
    );
    await docBNoteAttempt;

    // Doctor A adds review note and marks referral completed
    await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.referral_review_notes (referral_id, doctor_id, patient_id, note)
         VALUES ($1, $2, $3, 'Reviewed HbA1c values.')`,
        [refId, IDS.doctorA, IDS.patientA]
      )
    );
    await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`UPDATE public.test_referrals SET status = 'completed' WHERE id = $1`, [refId])
    );

    const completedRef = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`SELECT status, completed_at FROM public.test_referrals WHERE id = $1`, [refId])
    );
    assert.equal(completedRef.rows[0].status, 'completed');
    assert.ok(completedRef.rows[0].completed_at);
  });

  await t.test('9. Immediate Access Termination Upon Patient Revocation', async () => {
    // Patient A revokes Doctor A
    await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(
        `UPDATE public.doctor_patient_connections
         SET status = 'revoked'
         WHERE doctor_id = $1 AND patient_id = $2 AND status = 'active'`,
        [IDS.doctorA, IDS.patientA]
      )
    );

    // Doctor A immediately loses ALL access
    const repAfter = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`SELECT * FROM public.medical_reports WHERE user_id = $1`, [IDS.patientA])
    );
    assert.equal(repAfter.rows.length, 0);

    const rxAfter = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`SELECT * FROM public.prescriptions WHERE patient_id = $1`, [IDS.patientA])
    );
    assert.equal(rxAfter.rows.length, 0);

    const refAfter = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`SELECT * FROM public.test_referrals WHERE patient_id = $1`, [IDS.patientA])
    );
    assert.equal(refAfter.rows.length, 0);

    const objAfter = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`SELECT * FROM storage.objects WHERE name LIKE $1`, [`${IDS.patientA}/%`])
    );
    assert.equal(objAfter.rows.length, 0);

    // Doctor A cannot upload prescriptions or create referrals after revocation
    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(
          `INSERT INTO public.prescriptions (patient_id, doctor_id, title, prescription_date, storage_path, file_name, file_type)
           VALUES ($1, $2, 'After Revocation', CURRENT_DATE, 'x/y/z.pdf', 'z.pdf', 'PDF')`,
          [IDS.patientA, IDS.doctorA]
        )
      ),
      /row-level security/
    );

    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(
          `INSERT INTO public.test_referrals (patient_id, doctor_id, test_name)
           VALUES ($1, $2, 'After Revocation Test')`,
          [IDS.patientA, IDS.doctorA]
        )
      ),
      /row-level security/
    );
  });

  await t.test('10. Cross-Patient Column-Shadowing Regression, Clinical Isolation & Rejected Connection Boundaries', async () => {
    // 10a. Negative baseline control: prove the prior unqualified EXISTS predicate permitted cross-patient spoofing
    const controlDb = await createSupabaseTestDb();
    try {
      await controlDb.db.query(
        `INSERT INTO public.doctor_patient_connections (doctor_id, patient_id, requested_by, status, initiated_by_user_id, patient_consent_at)
         VALUES
         ($1, $2, 'doctor', 'active', $1, now()),
         ($1, $3, 'doctor', 'active', $1, now())`,
        [IDS.doctorA, IDS.patientA, IDS.patientB]
      );
      const controlRef = await runAs(controlDb.db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(
          `INSERT INTO public.test_referrals (patient_id, doctor_id, test_name)
           VALUES ($1, $2, 'Baseline Shadowing Proof') RETURNING id`,
          [IDS.patientA, IDS.doctorA]
        )
      );
      const controlRefId = controlRef.rows[0].id;

      // Temporarily recreate the exact historical buggy policy in controlDb only
      await controlDb.db.exec(`
        DROP POLICY "Approved connected doctors can add review notes to their referrals" ON public.referral_review_notes;
        CREATE POLICY "Approved connected doctors can add review notes to their referrals"
          ON public.referral_review_notes FOR INSERT
          TO authenticated
          WITH CHECK (
            (SELECT auth.uid()) = doctor_id
            AND (SELECT private.has_active_doctor_connection(patient_id))
            AND EXISTS (
              SELECT 1 FROM public.test_referrals tr
              WHERE tr.id = referral_id
                AND tr.doctor_id = (SELECT auth.uid())
                AND tr.patient_id = patient_id
            )
          );
      `);

      const leakedInsert = await runAs(controlDb.db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(
          `INSERT INTO public.referral_review_notes (referral_id, doctor_id, patient_id, note)
           VALUES ($1, $2, $3, 'Buggy policy leak') RETURNING id`,
          [controlRefId, IDS.doctorA, IDS.patientB]
        )
      );
      assert.equal(leakedInsert.rows.length, 1, 'Expected unhardened SQL to allow cross-patient leak as baseline proof');
    } finally {
      await controlDb.db.close();
    }

    // 10b. On the actual hardened migration: connect Doctor A actively to BOTH Patient A and Patient B
    const connA2 = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.doctor_patient_connections (doctor_id, patient_id, requested_by, initiated_by_user_id)
         VALUES ($1, $2, 'doctor', $1) RETURNING id`,
        [IDS.doctorA, IDS.patientA]
      )
    );
    await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(
        `UPDATE public.doctor_patient_connections
         SET status = 'active', patient_consent_at = now()
         WHERE id = $1`,
        [connA2.rows[0].id]
      )
    );

    const connB = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.doctor_patient_connections (doctor_id, patient_id, requested_by, initiated_by_user_id)
         VALUES ($1, $2, 'doctor', $1) RETURNING id`,
        [IDS.doctorA, IDS.patientB]
      )
    );
    await runAs(db, 'authenticated', IDS.patientB, (tx) =>
      tx.query(
        `UPDATE public.doctor_patient_connections
         SET status = 'active', patient_consent_at = now()
         WHERE id = $1`,
        [connB.rows[0].id]
      )
    );

    // Doctor A creates separate referrals for Patient A and Patient B
    const refARes = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.test_referrals (patient_id, doctor_id, test_name, doctor_notes)
         VALUES ($1, $2, 'Thyroid Panel', 'Check TSH') RETURNING id`,
        [IDS.patientA, IDS.doctorA]
      )
    );
    const refAId = refARes.rows[0].id;

    const refBRes = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.test_referrals (patient_id, doctor_id, test_name, doctor_notes)
         VALUES ($1, $2, 'Renal Function', 'Check creatinine') RETURNING id`,
        [IDS.patientB, IDS.doctorA]
      )
    );
    const refBId = refBRes.rows[0].id;

    // Cross-patient spoofing MUST fail in both directions even though Doctor A holds active connections to both
    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(
          `INSERT INTO public.referral_review_notes (referral_id, doctor_id, patient_id, note)
           VALUES ($1, $2, $3, 'Cross-patient leak A to B')`,
          [refAId, IDS.doctorA, IDS.patientB]
        )
      ),
      /row-level security/
    );

    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorA, (tx) =>
        tx.query(
          `INSERT INTO public.referral_review_notes (referral_id, doctor_id, patient_id, note)
           VALUES ($1, $2, $3, 'Cross-patient leak B to A')`,
          [refBId, IDS.doctorA, IDS.patientA]
        )
      ),
      /row-level security/
    );

    // Legitimate matched referral notes succeed and stay strictly isolated by patient
    await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.referral_review_notes (referral_id, doctor_id, patient_id, note)
         VALUES ($1, $2, $3, 'Patient A legitimate clinical note')`,
        [refAId, IDS.doctorA, IDS.patientA]
      )
    );
    await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.referral_review_notes (referral_id, doctor_id, patient_id, note)
         VALUES ($1, $2, $3, 'Patient B legitimate clinical note')`,
        [refBId, IDS.doctorA, IDS.patientB]
      )
    );

    const patANotes = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`SELECT referral_id, patient_id, note FROM public.referral_review_notes`)
    );
    assert.ok(patANotes.rows.length >= 1);
    assert.ok(patANotes.rows.every((r) => r.patient_id === IDS.patientA && r.referral_id !== refBId));

    const patBNotes = await runAs(db, 'authenticated', IDS.patientB, (tx) =>
      tx.query(`SELECT referral_id, patient_id, note FROM public.referral_review_notes`)
    );
    assert.equal(patBNotes.rows.length, 1);
    assert.equal(patBNotes.rows[0].patient_id, IDS.patientB);
    assert.equal(patBNotes.rows[0].referral_id, refBId);

    // Patient A & B prescriptions and referrals remain isolated; Patient B cannot modify doctor order fields
    await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO public.prescriptions (patient_id, doctor_id, title, prescription_date, storage_path, file_name, file_type)
         VALUES ($1, $2, 'Patient B Rx', CURRENT_DATE, $3, 'rxB.pdf', 'PDF')`,
        [IDS.patientB, IDS.doctorA, `${IDS.patientB}/prescriptions/${IDS.doctorA}/rx1/rxB.pdf`]
      )
    );
    const patASeesPatBRx = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`SELECT * FROM public.prescriptions WHERE patient_id = $1`, [IDS.patientB])
    );
    assert.equal(patASeesPatBRx.rows.length, 0);

    const patASeesPatBRefs = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(`SELECT * FROM public.test_referrals WHERE patient_id = $1`, [IDS.patientB])
    );
    assert.equal(patASeesPatBRefs.rows.length, 0);

    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientB, (tx) =>
        tx.query(`UPDATE public.test_referrals SET test_name = 'Tampered', doctor_notes = 'Injected' WHERE id = $1`, [refBId])
      ),
      /Only the referring doctor can modify referral order or clinical review fields/
    );

    // Rejected connection grants Doctor B zero access to Patient B
    const connRejected = await runAs(db, 'authenticated', IDS.doctorB, (tx) =>
      tx.query(
        `INSERT INTO public.doctor_patient_connections (doctor_id, patient_id, requested_by, initiated_by_user_id)
         VALUES ($1, $2, 'doctor', $1) RETURNING id`,
        [IDS.doctorB, IDS.patientB]
      )
    );
    await runAs(db, 'authenticated', IDS.patientB, (tx) =>
      tx.query(
        `UPDATE public.doctor_patient_connections SET status = 'rejected' WHERE id = $1`,
        [connRejected.rows[0].id]
      )
    );
    const docBPatBReports = await runAs(db, 'authenticated', IDS.doctorB, (tx) =>
      tx.query(`SELECT * FROM public.medical_reports WHERE user_id = $1`, [IDS.patientB])
    );
    assert.equal(docBPatBReports.rows.length, 0);
    const docBPatBRefs = await runAs(db, 'authenticated', IDS.doctorB, (tx) =>
      tx.query(`SELECT * FROM public.test_referrals WHERE patient_id = $1`, [IDS.patientB])
    );
    assert.equal(docBPatBRefs.rows.length, 0);
    const docBPatBNotes = await runAs(db, 'authenticated', IDS.doctorB, (tx) =>
      tx.query(`SELECT * FROM public.referral_review_notes WHERE patient_id = $1`, [IDS.patientB])
    );
    assert.equal(docBPatBNotes.rows.length, 0);
    const docBPatBFiles = await runAs(db, 'authenticated', IDS.doctorB, (tx) =>
      tx.query(`SELECT * FROM storage.objects WHERE name LIKE $1`, [`${IDS.patientB}/%`])
    );
    assert.equal(docBPatBFiles.rows.length, 0);
    await assert.rejects(
      runAs(db, 'authenticated', IDS.doctorB, (tx) =>
        tx.query(
          `INSERT INTO public.test_referrals (patient_id, doctor_id, test_name) VALUES ($1, $2, 'Rejected Doctor Test')`,
          [IDS.patientB, IDS.doctorB]
        )
      ),
      /row-level security/
    );
  });

  await t.test('11. Privilege Context Hardening (JWT Claim Modes, Malformed JSON, Spoof Blocking)', async () => {
    const checkPriv = async (ctx) =>
      runWithContext(db, ctx, async (tx) => {
        const res = await tx.query(`SELECT private.is_privileged_db_context() AS ok`);
        return res.rows[0].ok;
      });

    assert.equal(await checkPriv({ sqlRole: null, claimRole: '', claimsJson: '' }), true);
    assert.equal(await checkPriv({ sqlRole: 'service_role', claimRole: 'service_role', claimsJson: '' }), true);
    assert.equal(
      await checkPriv({ sqlRole: 'service_role', claimRole: '', claimsJson: '{"role":"service_role","sub":"srv"}' }),
      true
    );
    assert.equal(
      await checkPriv({ sqlRole: 'service_role', claimRole: 'service_role', claimsJson: '{"role":"service_role"}' }),
      true
    );

    assert.equal(await checkPriv({ sqlRole: 'authenticated', claimRole: 'authenticated', userId: IDS.patientA }), false);
    assert.equal(await checkPriv({ sqlRole: 'authenticated', claimRole: 'authenticated', userId: IDS.doctorA }), false);
    assert.equal(await checkPriv({ sqlRole: 'authenticated', claimRole: 'authenticated', userId: IDS.doctorPending }), false);
    assert.equal(await checkPriv({ sqlRole: 'authenticated', claimRole: '', claimsJson: '', userId: IDS.patientA }), false);

    // Anon has zero schema privilege on private
    await assert.rejects(
      checkPriv({ sqlRole: 'anon', claimRole: 'anon' }),
      /permission denied/
    );

    // Malformed / non-object JSON or contradictory JWT claims always fail closed
    assert.equal(await checkPriv({ sqlRole: null, claimRole: '', claimsJson: '{bad-json' }), false);
    assert.equal(await checkPriv({ sqlRole: 'service_role', claimRole: 'service_role', claimsJson: '{bad-json' }), false);
    assert.equal(await checkPriv({ sqlRole: 'service_role', claimRole: 'service_role', claimsJson: '["array"]' }), false);
    assert.equal(
      await checkPriv({ sqlRole: 'service_role', claimRole: 'authenticated', claimsJson: '{"role":"service_role"}' }),
      false
    );
    assert.equal(
      await checkPriv({ sqlRole: 'service_role', claimRole: 'service_role', claimsJson: '{"role":"authenticated"}' }),
      false
    );

    // Authenticated user spoofing BOTH request.jwt.claim.role and request.jwt.claims GUCs cannot escalate role or doctor verification
    const spoofPrivCheck = await runWithContext(
      db,
      { sqlRole: 'authenticated', claimRole: 'authenticated', userId: IDS.patientA },
      async (tx) => {
        await tx.query(`SELECT set_config('request.jwt.claim.role', 'service_role', true)`);
        await tx.query(`SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true)`);
        const res = await tx.query(`SELECT private.is_privileged_db_context() AS ok`);
        return res.rows[0].ok;
      }
    );
    assert.equal(spoofPrivCheck, false);

    await assert.rejects(
      runWithContext(
        db,
        { sqlRole: 'authenticated', claimRole: 'authenticated', userId: IDS.patientA },
        async (tx) => {
          await tx.query(`SELECT set_config('request.jwt.claim.role', 'service_role', true)`);
          await tx.query(`SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true)`);
          return tx.query(`UPDATE public.profiles SET role = 'admin' WHERE id = $1`, [IDS.patientA]);
        }
      ),
      /Insufficient privileges/
    );

    await assert.rejects(
      runWithContext(
        db,
        { sqlRole: 'authenticated', claimRole: 'authenticated', userId: IDS.doctorPending },
        async (tx) => {
          await tx.query(`SELECT set_config('request.jwt.claim.role', 'service_role', true)`);
          await tx.query(`SELECT set_config('request.jwt.claims', '{"role":"service_role"}', true)`);
          return tx.query(`UPDATE public.doctor_profiles SET verification_status = 'approved' WHERE user_id = $1`, [IDS.doctorPending]);
        }
      ),
      /only be changed by an authorized administrator/
    );
  });

  await t.test('12. Storage Object Update/Rename Path Guard & 3-Level Medical Report Compatibility', async () => {
    // Seed a prescription storage object under Patient A from Doctor A for immutable test
    const patARxStoragePath = `${IDS.patientA}/prescriptions/${IDS.doctorA}/rx_lock/rx.pdf`;
    await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(
        `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('medical-reports', $1, $2)`,
        [patARxStoragePath, IDS.doctorA]
      )
    );

    // Existing 3-level medical report path remains accessible & safely updatable within medical-report folders
    const repPath = `${IDS.patientA}/rep_1/cbc.pdf`;
    const movedReportPath = `${IDS.patientA}/rep_1/cbc_updated.pdf`;
    const renameOk = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(
        `UPDATE storage.objects SET name = $1 WHERE bucket_id = 'medical-reports' AND name = $2 RETURNING name`,
        [movedReportPath, repPath]
      )
    );
    assert.equal(renameOk.rows.length, 1);

    // Patient CANNOT rename/move their own medical report into prescriptions/ folder (explicit WITH CHECK)
    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(
          `UPDATE storage.objects SET name = $1 WHERE bucket_id = 'medical-reports' AND name = $2`,
          [`${IDS.patientA}/prescriptions/${IDS.doctorA}/forged.pdf`, movedReportPath]
        )
      ),
      /row-level security/
    );

    // Patient CANNOT rename/move their file into another patient's folder
    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(
          `UPDATE storage.objects SET name = $1 WHERE bucket_id = 'medical-reports' AND name = $2`,
          [`${IDS.patientB}/rep_1/cross.pdf`, movedReportPath]
        )
      ),
      /row-level security/
    );

    // Patient CANNOT update Doctor A's prescription object or Patient B's objects
    const rxUpdateAttempt = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(
        `UPDATE storage.objects SET name = $1 WHERE bucket_id = 'medical-reports' AND name = $2 RETURNING name`,
        [`${IDS.patientA}/rep_1/tampered_rx.pdf`, patARxStoragePath]
      )
    );
    assert.equal(rxUpdateAttempt.rows.length, 0);

    const patBObjUpdateAttempt = await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(
        `UPDATE storage.objects SET name = $1 WHERE bucket_id = 'medical-reports' AND name = $2 RETURNING name`,
        [`${IDS.patientA}/rep_1/hijacked.pdf`, `${IDS.patientB}/rep_2/lipid.pdf`]
      )
    );
    assert.equal(patBObjUpdateAttempt.rows.length, 0);

    // Restore original report filename and confirm connected Doctor A can still read it
    await runAs(db, 'authenticated', IDS.patientA, (tx) =>
      tx.query(
        `UPDATE storage.objects SET name = $1 WHERE bucket_id = 'medical-reports' AND name = $2`,
        [repPath, movedReportPath]
      )
    );
    const docReadsRep = await runAs(db, 'authenticated', IDS.doctorA, (tx) =>
      tx.query(`SELECT name FROM storage.objects WHERE bucket_id = 'medical-reports' AND name = $1`, [repPath])
    );
    assert.equal(docReadsRep.rows.length, 1);
  });

  await t.test('13. Missing-Profile Orphaned Auth User Safe Recovery & Least-Privilege Role Protection', async () => {
    const orphanId = '88888888-8888-4888-8888-888888888888';
    await db.query(
      `INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES ($1, $2, $3::jsonb)`,
      [orphanId, 'orphan.user@example.com', JSON.stringify({ full_name: 'Recovered Orphan' })]
    );
    // Simulate historical missing profile row while auth user holds vaccine + storage records
    await db.query(`DELETE FROM public.profiles WHERE id = $1`, [orphanId]);
    await db.query(
      `INSERT INTO public.vaccine_records (user_id, vaccine_name, dose_label, date_given, status)
       VALUES ($1, 'Tetanus', 'Booster', CURRENT_DATE - 10, 'Completed')`,
      [orphanId]
    );
    await db.query(
      `INSERT INTO storage.objects (bucket_id, name, owner) VALUES ('medical-reports', $1, $2)`,
      [`${orphanId}/vac_1/proof.pdf`, orphanId]
    );

    const beforeProfile = await db.query(`SELECT * FROM public.profiles WHERE id = $1`, [orphanId]);
    assert.equal(beforeProfile.rows.length, 0);

    // Even if authenticated client supplies role='doctor' during insert recovery, trigger forces role='patient'
    const inserted = await runAs(db, 'authenticated', orphanId, (tx) =>
      tx.query(
        `INSERT INTO public.profiles (id, full_name, username, role)
         VALUES ($1, 'Recovered Orphan', 'orphan.user', 'doctor')
         ON CONFLICT (id) DO NOTHING
         RETURNING id, full_name, role`,
        [orphanId]
      )
    );
    assert.equal(inserted.rows.length, 1);
    assert.equal(inserted.rows[0].role, 'patient');

    // Re-running idempotent ON CONFLICT DO NOTHING preserves existing data without overwriting
    const repeat = await runAs(db, 'authenticated', orphanId, (tx) =>
      tx.query(
        `INSERT INTO public.profiles (id, full_name, username)
         VALUES ($1, 'Should Not Overwrite', 'wrong')
         ON CONFLICT (id) DO NOTHING
         RETURNING id`,
        [orphanId]
      )
    );
    assert.equal(repeat.rows.length, 0);

    const afterProfile = await runAs(db, 'authenticated', orphanId, (tx) =>
      tx.query(`SELECT full_name, username, role FROM public.profiles WHERE id = $1`, [orphanId])
    );
    assert.equal(afterProfile.rows[0].full_name, 'Recovered Orphan');
    assert.equal(afterProfile.rows[0].role, 'patient');

    // Patient A cannot insert/recover a profile for another user
    await assert.rejects(
      runAs(db, 'authenticated', IDS.patientA, (tx) =>
        tx.query(
          `INSERT INTO public.profiles (id, full_name) VALUES ($1, 'Impersonated')`,
          [orphanId]
        )
      ),
      /row-level security/
    );
  });

  await db.close();
});
