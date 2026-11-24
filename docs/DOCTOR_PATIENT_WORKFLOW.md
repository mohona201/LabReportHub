# Doctor-Patient Workflow, Verification & Security Architecture

LabReportHub extends its privacy-focused Personal Health Record platform with a multi-role clinical collaboration workflow built directly on top of `profiles`, `medical_reports`, `test_results`, `vaccine_records`, `notifications`, and the private `medical-reports` storage bucket.

---

## 1. Account Roles & Access Boundaries

| Role | Default Assignment | Capabilities | Strict Boundaries |
| :--- | :--- | :--- | :--- |
| `patient` | Default on signup (`handle_new_user`) | Full personal health record management, OCR uploads, vaccine tracking, reminders, temporary share links, approving/revoking doctors, viewing prescriptions, and submitting referral results. | Cannot modify doctor records, admin status, or prescriptions uploaded by doctors. |
| `doctor` | Provisioned server-side via `POST /api/doctor` (`pending_verification` initially) | Once `approved`: manage connections, read authorized connected patients' reports/test results/vaccines, issue immutable prescriptions, create medical test referrals, review submitted results, and record clinical review notes. | Zero access until `verification_status = 'approved'`; zero access to non-connected patients; strictly read-only on patient reports/vaccines; `license_number` never exposed publicly. |
| `admin` | Assigned manually via DB/operator CLI (`scripts/verify-doctor.js --make-admin`) | Review doctor applications, approve/reject/suspend practitioner accounts, inspect audit logs. | Cannot self-escalate via API/frontend; cannot inspect unshared patient medical records casually outside audit policies. |

### Anti-Escalation Safeguards

- Database triggers `private.protect_profile_role_columns()` and `private.protect_doctor_verification_columns()` reject client-side attempts by `authenticated` or `anon` sessions to alter `profiles.role`, `doctor_profiles.doctor_code`, or `doctor_profiles.verification_status`.
- `private.is_privileged_db_context()` enforces fail-closed role verification across `current_user`, `role`, `request.jwt.claim.role`, and `request.jwt.claims` JSON—rejecting malformed JSON, contradictory claims, and GUC spoofing by `authenticated` or `anon` sessions.
- All role transitions and verification updates run exclusively through server-verified handlers (`api/doctor/index.js`, `api/admin/doctors.js`) or operator CLI scripts (`scripts/verify-doctor.js`).

### Missing-Profile Recovery Integrity

- If an authenticated `auth.users` account lacks a corresponding `public.profiles` row (for example, legacy or recovered auth entries), [`profileService.ensureProfileExists`](file:///f:/Code/LabReportHub/src/services/profileService.js) recovers it lazily on authenticated sign-in (`AppContext.jsx`) or profile update.
- Recovery validates `supabase.auth.getUser()` ownership (`auth.user.id === userId`), exits immediately without modifying anything if a row already exists, uses `upsert(..., { onConflict: 'id', ignoreDuplicates: true })` so existing `patient`/`doctor`/`admin` profiles are never overwritten, and never transmits elevated `role` values (relying on database `DEFAULT 'patient'` and `trg_protect_profile_role`).
- Operators needing an explicit SQL backfill for orphaned accounts can run an idempotent `INSERT INTO public.profiles ... ON CONFLICT (id) DO NOTHING` referencing `auth.users` during an authorized maintenance window.

---

## 2. Doctor Registration & Verification

1. **Registration (`/signup` -> Practitioner tab -> `POST /api/doctor`)**:
   - Collects full name, professional title, specialization, medical license/registration number, country of practice, optional institution, professional contact, optional bio, and optional JPG/PNG avatar (<= 2 MB).
   - Creates `auth.users` identity, sets `profiles.role = 'doctor'`, assigns a non-sensitive identification code (`DR-XXXXXXXX`), and inserts `doctor_profiles` with `verification_status = 'pending_verification'`.
2. **Operator Verification CLI (`scripts/verify-doctor.js`)**:
   ```bash
   node scripts/verify-doctor.js --list pending_verification
   node scripts/verify-doctor.js --approve <doctor-user-uuid> --notes "License verified"
   node scripts/verify-doctor.js --reject <doctor-user-uuid> --reason "License expired"
   node scripts/verify-doctor.js --suspend <doctor-user-uuid> --reason "Administrative review"
   node scripts/verify-doctor.js --make-admin <user-uuid>
   ```
3. **Admin Console (`/admin/doctors` -> `/api/admin/doctors`)**:
   - Accessible to authenticated `admin` accounts or requests presenting `ADMIN_VERIFICATION_SECRET` (`x-admin-secret` / Bearer header compared with `crypto.timingSafeEqual`).
   - Updates timestamps (`verified_at`, `rejected_at`, `suspended_at`), appends immutable records to `audit_logs`, and dispatches non-sensitive practitioner notifications.

---

## 3. Explicit Patient-Authorized Connections & Revocation

Connections follow the state machine `pending` -> `active` | `rejected` | `revoked` | `expired`, with unique active/pending index `uq_dpc_active_or_pending`.

- **Method A — Doctor Invites Patient by Email**:
  - Doctor submits patient email on `/doctor/connections` (`POST /api/connections`, `action: 'request_by_email'`).
  - Rate-limited persistently via `audit_logs` (`connection_email_lookup`, SHA-256 hashed email).
  - Resolves target patient strictly server-side using `public.find_patient_id_by_email` (granted only to `service_role`).
  - Returns an identical confirmation response whether or not the email exists, preventing account enumeration.
  - Patient sees full consent breakdown on `/doctors` and explicitly consents before activation.
- **Method B — Patient Initiates via Doctor Code**:
  - Verified doctors receive a unique `DR-XXXXXXXX` code.
  - Patient looks up sanitized doctor info (`GET /api/connections?lookupCode=DR-...`) which strips `license_number`, reviews consent scope, and submits `request_by_code`.
  - Doctor reviews and accepts/declines on `/doctor/connections`.
- **Immediate Revocation (`/doctors` or `/doctor/connections`)**:
  - Revoking updates `status = 'revoked'`, `revoked_at`, `revoked_by`, and `revocation_reason`.
  - Database RLS (`private.has_active_doctor_connection`), Storage policies, and `POST /api/files/signed-url` (180s short-lived TTL) immediately deny subsequent reads, downloads, prescription uploads, and new referrals while retaining historical audit logs.

---

## 4. Prescriptions & Medical Test Referrals

- **Immutable Prescriptions (`public.prescriptions`)**:
  - Storage path: `{patient_id}/prescriptions/{doctor_id}/{prescription_folder}/{timestamp}_{filename}`.
  - Doctors can upload PDF/JPG/PNG files (<= 10 MB, MIME + magic-byte validated) only for actively connected patients (`POST /api/prescriptions`).
  - Patients can view and download prescriptions from `/prescriptions`; files are protected from tampering/deletion by patients or other doctors via storage RLS.
- **Structured Test Referrals (`public.test_referrals`, `referral_reports`, `referral_review_notes`)**:
  - Doctors can request single or multi-test grouped referrals (`referral_group_id`) for active patients (`/doctor/patients/:patientId`, `/doctor/referrals`).
  - Patients view requested tests on `/referrals` (`pending`, `result_uploaded`, `completed`, `cancelled`) and can either:
    1. Click **Upload & Verify New Report** (`/upload?referralId=<uuid>`), running client-side Tesseract.js / PDF.js OCR + human verification and automatically linking the saved `medical_reports` row to the referral (`POST /api/referrals`, `action: 'attach_report'`).
    2. Attach an existing medical report directly without creating duplicate records.
  - Doctors review attached documents, inspect extracted `test_results`, add attributable notes in `referral_review_notes`, mark referrals `completed`, issue follow-up prescriptions, or cancel open referrals.

---

## 5. Automated Security & Integration Verification

- `tests/rlsSecurity.test.js`: Boots an isolated in-memory real PostgreSQL engine (`@electric-sql/pglite`) with both migrations and verifies anti-escalation triggers, anonymous isolation, patient isolation, pending/suspended/rejected doctor denial, anti-enumeration RPC restrictions, connection workflow, cross-patient `referral_review_notes` column-shadowing regression protection, `private.is_privileged_db_context()` fail-closed JWT/GUC spoofing defenses, storage object `UPDATE`/rename path restrictions, orphaned auth account missing-profile recovery in SQL, duplicate attachment constraints, and immediate revocation.
- `tests/doctorWorkflow.test.js`: Tests doctor code generation, public doctor sanitization (zero license exposure), secret timing-safe compare, PDF/Image magic-byte upload validation, API fail-closed HTTP guards, and `profileService.ensureProfileExists` missing-profile recovery idempotency & non-overwrite safety.
- `tests/responsiveViewports.e2e.test.js`: Audits all 25 patient, doctor-care, doctor workspace, and admin routes across 320px–1920px viewports in headless Chromium for zero horizontal overflow and clean rendering.
