# LabReportHub — Supabase Architecture & Setup Guide

This guide details the Supabase backend configuration for **LabReportHub**, including database tables, Row Level Security (RLS), private storage buckets, and server-side privileged function integration.

---

## 1. Quick Database Setup Options

### Option A: Using the Supabase CLI (Recommended)
If you have the Supabase CLI installed and linked to your project:
```bash
supabase db push
```

### Option B: Using the Supabase Dashboard SQL Editor
1. Log in to your [Supabase Dashboard](https://app.supabase.com).
2. Select your project and navigate to the **SQL Editor**.
3. Run the migrations in chronological order:
   1. `supabase/migrations/20261030000000_create_labreporthub_schema.sql` (base patient health record tables, RLS, auth signup trigger, storage policies)
   2. `supabase/migrations/20261122000000_doctor_patient_workflow.sql` (roles, doctor profiles, explicit patient-authorized connections, immutable prescriptions, test referrals, review notes, audit logs, and doctor-scoped RLS/storage policies)
4. Verify in **Authentication -> Policies** and **Database -> Tables** that RLS is enabled on all tables.

---

## 2. Table Architecture & Relationships

| Table Name | Owner / Actor Key | Relationships & Constraints |
| :--- | :--- | :--- |
| `profiles` | `id` (`auth.users.id`) | 1:1 with Auth user; stores `role` (`patient`, `doctor`, `admin`), full name, blood group, height (cm), weight (kg), timezone. Protected against self role-escalation via trigger. |
| `doctor_profiles` | `user_id` (`auth.users.id`) | Practitioner credentials, unique non-sensitive `doctor_code` (`DR-XXXXXXXX`), verification workflow (`pending_verification`, `approved`, `rejected`, `suspended`), timestamps, and private `license_number`. |
| `doctor_patient_connections` | `doctor_id`, `patient_id` | Explicit consent-backed relationships (`pending`, `active`, `rejected`, `revoked`, `expired`), consent scope JSONB, revocation tracking, and partial unique index `uq_dpc_active_or_pending`. |
| `medical_reports` | `user_id` | Stores patient report metadata (test name, date, category, center), notes, OCR status, and private storage file pointer. |
| `test_parameters` | N/A (shared) | Curated catalog of standard test parameter names and standard units. Read-only for authenticated users. |
| `test_results` | `user_id` | Granular test metrics (parameter name, value, unit, reference range, verified status). Foreign key to `medical_reports.id` (CASCADE). |
| `vaccine_records` | `user_id` | Immunization history, dose sequence, date given, next due date, status, and attachment path. |
| `reminders` | `user_id` | Test repeat and vaccine booster schedules with SRS lead-times (Same day, 1 day, 3 days, 1 week, 1 month). |
| `notifications` | `user_id` | In-app alerts for reports, reminders, doctor connections, prescriptions, test referrals, and `action_url` deep links. |
| `share_links` | `user_id` | High-entropy SHA-256 token hash, optional hashed PIN, recipient name, and expiration timestamp. |
| `share_link_reports` | via `share_link_id` | Strict M:N mapping ensuring temporary doctor share links expose only explicitly selected reports. |
| `share_access_attempts`| N/A (service role) | Persistent rate-limiting ledger for PIN verification attempts. |
| `prescriptions` | `patient_id`, `doctor_id` | Immutable prescription documents issued by actively connected doctors to patients. |
| `test_referrals` | `patient_id`, `doctor_id` | Single or grouped (`referral_group_id`) diagnostic test orders (`pending`, `result_uploaded`, `completed`, `cancelled`). |
| `referral_reports` | `referral_id`, `medical_report_id` | Multi-report M:N junction linking patient reports (new OCR or existing) to referrals without duplicate report rows. |
| `referral_review_notes` | `referral_id`, `doctor_id` | Attributable doctor review notes that never alter original patient reports. |
| `audit_logs` | `actor_id` | Append-only audit trail for verification, connections, consent, revocations, rate-limited email invites, prescriptions, referrals, and signed URLs. |

---

## 3. Storage Bucket: `medical-reports`

- **Access Level**: Strictly **Private** (`public = false`).
- **Path Conventions**:
  - Patient reports & vaccine attachments: `{patient_id}/{record_id}/{filename}`
  - Doctor prescriptions (immutable): `{patient_id}/prescriptions/{doctor_id}/{rx_id}/{filename}`
  - Doctor profile photos: `{doctor_id}/profile/{filename}`
- **Max File Size**: 10 MB (`10485760` bytes)
- **Allowed MIME Types**: `application/pdf`, `image/jpeg`, `image/png`, `image/jpg`
- **File Retrieval**: Via short-lived signed URLs (180s–300s) verified by `/api/files/signed-url` or `/api/share/verify`. Never exposed as public static URLs.

---

## 4. Row Level Security (RLS) Verification

Every table enforcing patient and practitioner records has strict RLS + trigger guards enabled:
1. Patient A cannot read or mutate Patient B's reports, results, vaccines, reminders, prescriptions, referrals, or notifications.
2. Unconnected, pending, rejected, suspended, or revoked doctors receive zero rows across patient profiles, reports, vaccines, prescriptions, referrals, and `storage.objects`.
3. Users cannot escalate `profiles.role` or `doctor_profiles.verification_status` directly from SQL/Data API clients.
4. `public.find_patient_id_by_email` is restricted exclusively to `service_role` so email-based connection invitations cannot enumerate accounts.
5. Run `node --test tests/rlsSecurity.test.js` to validate both migrations and all RLS/trigger boundaries in an isolated PostgreSQL instance (`@electric-sql/pglite`).


