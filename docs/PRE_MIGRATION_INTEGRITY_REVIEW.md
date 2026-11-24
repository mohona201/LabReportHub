# LabReportHub — Pre-Migration Integrity & Security Investigation

**Target Production Project:** `qqbmenzwhbdzliuzdbqk` (`https://qqbmenzwhbdzliuzdbqk.supabase.co`)  
**PostgreSQL Engine:** `PostgreSQL 17.11` (`aarch64-unknown-linux-gnu`)  
**Investigation Date:** 2026-11-24 (`2026-11-24T16:40:00Z`)  
**Execution Mode:** Strict read-only inspection via authenticated Supabase MCP. Zero production records, schemas, policies, functions, triggers, Auth settings, or Storage objects were modified, and zero account PII (emails, names, phones, UUIDs, or secrets) is included.

---

## 1. Task 1 — Orphaned Auth Account Investigation (`6` `auth.users` vs `4` `public.profiles`)

### 1.1 Empirical Evidence Gathered (Anonymized Metadata & Timestamps)

Read-only queries across `auth.users`, `auth.identities`, `auth.audit_log_entries`, `auth.schema_migrations`, `public.profiles`, `public.vaccine_records`, `storage.objects`, `pg_trigger`, `pg_proc`, and Supabase `query_logs` (`auth` / `postgres_logs` within 24h retention) observed:

| Seq | Has `profiles` Row | `auth_created_at` (UTC) | `auth_updated_at` (UTC) | `email_confirmed_at` (UTC) | `last_sign_in_at` (UTC) | `profile_created_at` (UTC) | `vaccine_records` | `storage.objects` | Auth Provider |
| :-: | :-: | :--- | :--- | :--- | :--- | :--- | :-: | :-: | :--- |
| **User #1** | Yes | `2026-10-30 15:44:03.94` | `2026-11-09 09:45:52.82` | `2026-11-09 09:45:52.71` (`confirmation_sent_at` `15:44:04`) | `2026-11-09 09:45:52.76` | `2026-10-30 15:44:03.93` | `0` | `0` | `email` |
| **User #2** | Yes | `2026-11-01 19:56:59.87` | `2026-11-11 09:17:17.90` | `2026-11-01 19:56:59.94` | `2026-11-11 09:17:17.87` | `2026-11-01 19:56:59.86` | `0` | `0` | `email` |
| **User #3** | **No** | `2026-11-02 05:43:58.37` | `2026-11-16 08:41:59.86` | `2026-11-02 05:43:58.42` | `2026-11-02 05:43:58.43` | *NULL* | `0` | `0` | `email` |
| **User #4** | **No** | `2026-11-11 09:19:51.18` | `2026-11-11 14:19:18.56` | `2026-11-11 09:19:51.24` | `2026-11-11 10:10:57.68` | *NULL* | **`1`** (`14:26:24`) | **`1`** (`14:26:23`) | `email` |
| **User #5** | Yes | `2026-11-16 08:45:55.93` | `2026-11-16 08:45:56.01` | `2026-11-16 08:45:55.99` | `2026-11-16 08:45:55.99` | `2026-11-16 08:45:55.93` | `0` | `0` | `email` |
| **User #6** | Yes | `2026-11-16 08:47:56.47` | `2026-11-16 11:03:20.62` | `2026-11-16 08:47:56.53` | `2026-11-16 11:03:20.61` | `2026-11-16 08:47:56.47` | `1` (`08:57:26`) | `0` | `email` |

Additional system observations:
- **Trigger & Function Presence:** `auth.users` has active trigger `on_auth_user_created` (`AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user()`). `public.handle_new_user()` is `SECURITY DEFINER`, owned by `postgres`, and matches [`20261030000000_create_labreporthub_schema.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261030000000_create_labreporthub_schema.sql).
- **Profile Metadata Keys:** All `6` `auth.users` entries share identical `raw_user_meta_data` key schemas (`["email", "email_verified", "full_name", "phone_verified", "sub"]`), `identity_count = 1`, `is_anonymous = false`, `is_sso_user = false`, `deleted_at = null`.
- **Log Availability & Uncertainty:** `auth.audit_log_entries` currently contains **`0` rows**, and unified MCP `query_logs` (`pgbouncer_logs`, `postgrest_logs`, `postgres_logs`, `storage_logs`, `edge_logs`) covers only the rolling 24-hour window—so Auth/Postgres logs from `2026-10-30` through `2026-11-16` are no longer present in the log stream.

### 1.2 Root Cause Assessment & Uncertainty

1. **Ruled Out — "Created Before the Trigger Existed":**  
   `User #1` (`2026-10-30 15:44:03`) and `User #2` (`2026-11-01 19:56:59`) both preceded `User #3` (`2026-11-02`) and `User #4` (`2026-11-11`), and both have matching `profile_created_at` timestamps generated at Auth signup time—proving `on_auth_user_created` was already deployed and active on `2026-10-30`.
2. **Most Likely Causes (Exact Historical Mechanism Cannot Be Proven Due to Log Retention):**  
   - **Privileged Profile Deletion (Primary Hypothesis):** `public.profiles` has `SELECT`, `INSERT`, and `UPDATE` RLS policies only—**no client `DELETE` policy** exists. Meanwhile, `public.vaccine_records` and `storage.objects` reference `auth.users(id)`, not `public.profiles(id)`. Deleting rows from `public.profiles` via the Supabase Dashboard Table Editor or SQL Editor (under `postgres` role) removes `profiles` rows while leaving `auth.users` intact—and **notice `User #4` actively uploaded `storage.objects` (`14:26:23`) and inserted `vaccine_records` (`14:26:24`) 7 minutes after an `auth_updated_at` event (`14:19:18`)**. Also `User #3` has an `auth_updated_at` timestamp (`2026-11-16 08:41:59`) just 4 minutes before `User #5` was created.  
   - **Temporary Trigger Absence/Failure Between `2026-11-02` and `2026-11-11` (Secondary Hypothesis):** If `on_auth_user_created` was briefly dropped/disabled before being re-applied (or `handle_new_user` hit a transient schema failure, e.g., before a table re-run), signups on `11-02` and `11-11` could succeed without `profiles`, though `auth_created` failures in `AFTER INSERT` triggers normally abort `auth.users` insertion unless `EXCEPTION` handling or trigger removal occurred.
   - **Ruled Out Client-Side Partial Account Deletion Failure:** `api/user/delete-account.js` calls `supabase.auth.admin.deleteUser(user.id)` which cascades `auth.users -> profiles -> vaccine_records` rather than deleting `profiles` alone.

### 1.3 Coexistence Safety with the Pending Doctor-Patient Migration

The pending migration [`20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql) **safely coexists** with these 2 orphaned `auth.users` accounts:
- `ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'patient'` affects only the `4` existing `profiles` rows and executes zero lookups on `auth.users`.
- User #4's existing `vaccine_records` row (`user_id`) and `storage.objects` file (`owner` / path `{user_id}/{record_id}/...`) continue referencing `auth.users.id` cleanly with zero foreign-key violations or access regressions.
- `public.find_patient_id_by_email` uses `INNER JOIN public.profiles p ON p.id = u.id WHERE ... AND p.role = 'patient'`, so doctors cannot mistakenly invite orphaned accounts lacking profiles via email.
- **Application Recovery Implemented Locally (Post-Investigation):** [profileService.js](file:///f:/Code/LabReportHub/src/services/profileService.js) (`ensureProfileExists`) and [AppContext.jsx](file:///f:/Code/LabReportHub/src/context/AppContext.jsx) now lazily and idempotently recover a missing `profiles` row on authenticated sign-in or profile save (`upsert` with `ignoreDuplicates: true`, owner-checked via `auth.getUser()`, relying strictly on database `DEFAULT 'patient'` and never overwriting existing rows). Zero production records were modified during local remediation.

---

## 2. Task 2 — Migration Compatibility & Security Audit (`20261122000000_doctor_patient_workflow.sql`)

All sections of [`20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql) (`1,050` lines) were cross-checked directly against live PostgreSQL `17.11` system catalogs (`pg_proc`, `pg_class`, `pg_roles`, `pg_auth_members`, `pg_policies`, `pg_constraint`, `storage.buckets`).

### 2.1 Compatibility & Security Verification Matrix

| Component | Compatibility / Security Review Against Live `qqbmenzwhbdzliuzdbqk` | Status |
| :--- | :--- | :--- |
| **`CREATE SCHEMA private` & Data API Exposure** | `private` does not exist remotely yet; `REVOKE ALL ON SCHEMA private FROM PUBLIC; GRANT USAGE ON SCHEMA private TO authenticated, service_role;` hides internal helpers from `anon` and PostgREST `public` API routes. | **Compatible** |
| **`profiles.role` Backfill & Existing Profiles** | `ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'patient'` populates all `4` existing `profiles` with `'patient'` instantaneously in PostgreSQL 17 without table rewrite or locking issues, before attaching `trg_protect_profile_role`. Existing policies on `profiles` remain operational. | **Compatible** |
| **`CREATE OR REPLACE FUNCTION public.handle_new_user()`** | Keeps `auth.users` trigger `on_auth_user_created` attached intact; adds `SET search_path = ''`, qualifies `public.profiles`, hardcodes `'patient'` on insert, and revokes `PUBLIC, anon, authenticated` `EXECUTE`—**resolving Security Advisor warnings `0011`, `0028`, and `0029`**. | **Compatible & Security Fix** |
| **Doctor `auth.users` Signup Interaction with `trg_protect_profile_role`** | When `handle_new_user()` (`SECURITY DEFINER`, owned by `postgres`) inserts `'patient'`, `trg_protect_profile_role` executes `NEW.role := 'patient'` cleanly. When `api/doctor/index.js` (`service_role`) upserts `role: 'doctor'`, `is_privileged_db_context()` permits it. *(See Finding #2 below for PostgREST JWT claim robustness.)* | **Compatible (Fix Recommended)** |
| **Doctor Verification (`doctor_profiles` & `trg_protect_doctor_verification`)** | Prevents authenticated doctors from self-approving or altering `doctor_code`, `verification_status`, `verified_*`, `rejected_at`, or `suspended_at`. Patients have no broad `SELECT` on `doctor_profiles`, protecting private `license_number`. | **Secure** |
| **Connection State Machine (`trg_enforce_connection_state_machine`)** | Enforces valid transitions (`pending -> active | rejected | revoked | expired`, `active -> revoked | expired`), enforces patient consent timestamp on doctor-invited activation, allows safe reconnection after `revoked`/`rejected` via partial unique index `uq_dpc_active_or_pending`, and prevents participant reassignment. | **Secure** |
| **Report & Referral Ownership Validation (`trg_validate_referral_report_ownership`, `trg_enforce_referral_state_machine`)** | `SECURITY DEFINER`, `SET search_path = ''`. Enforces `medical_reports.user_id = test_referrals.patient_id = NEW.patient_id = NEW.uploaded_by`, blocks attachments to `'completed'`/`'cancelled'` referrals, requires `>= 1` attached report before `'result_uploaded'`, and enforces doctor-only review/cancel transitions. | **Secure** |
| **`SECURITY DEFINER` Functions & `search_path`** | All 8 `SECURITY DEFINER` functions (`handle_new_user`, `validate_referral_report_ownership`, `enforce_referral_state_machine`, `is_admin`, `is_approved_doctor`, `is_approved_doctor_user`, `has_active_doctor_connection`, `find_patient_id_by_email`) set `SET search_path = ''`, schema-qualify all identifiers, and revoke `PUBLIC`/`anon` `EXECUTE` (`find_patient_id_by_email` granted strictly to `service_role`). | **Secure** |
| **`medical_reports` Category & OCR Constraints** | Widens `medical_reports_category_check` and `medical_reports_ocr_status_check` strictly as supersets of live constraints; zero conflicts with `0` existing rows or baseline behavior. | **Compatible** |
| **Storage Object Owner & `postgres` DDL Authority** | Live inspection showed `storage.objects` is owned by `supabase_storage_admin`, and `postgres` has `is_storage_admin_member = false` **while belonging to `supabase_privileged_role`** (which allowed `20261030000000` to create the 4 policies originally). Existing `1` storage object (`path_depths = [3]`, `has_prescriptions_prefix = false`) stays fully readable/modifiable by its owner. | **Compatible (See Finding #3)** |
| **Prescription Immutability & Immediate Revocation** | `prescriptions` grants `SELECT, INSERT` only (zero `UPDATE`/`DELETE` policies). Storage policies block patient writes/deletes under `prescriptions/`. Revocation sets `status = 'revoked'`, immediately failing `private.has_active_doctor_connection()` across all 8 patient/clinical tables and Storage. | **Secure** |
| **Baseline Table Grants vs New Table Grants** | Existing 10 baseline tables retain broad `anon`/`authenticated` grants (mitigated by RLS); all 7 new tables explicitly `REVOKE ALL ... FROM anon` and apply least-privilege `GRANT`s. | **Compatible** |

---

## 3. Security Findings & Required Pre-Apply Corrections

Two real issues in [`20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql) and one hardening improvement **must be corrected locally and re-tested in PGlite before running `apply_migration` on production**:

### Finding 1 — [CRITICAL SECURITY BUG] Column Name Shadowing in `referral_review_notes` INSERT Policy (Lines 960–965)
- **Current SQL (`20261122000000_doctor_patient_workflow.sql`, lines 960–965):**
  ```sql
  AND EXISTS (
    SELECT 1 FROM public.test_referrals tr
    WHERE tr.id = referral_id
      AND tr.doctor_id = (SELECT auth.uid())
      AND tr.patient_id = patient_id
  )
  ```
- **Vulnerability:** Because `public.test_referrals` (`tr`) also defines a column named `patient_id`, PostgreSQL resolves unqualified `patient_id` inside the `EXISTS` subquery to `tr.patient_id` rather than `referral_review_notes.patient_id`. Thus `tr.patient_id = patient_id` evaluates `tr.patient_id = tr.patient_id` (`true` for any referral row). A doctor actively connected to **both** Patient A and Patient B could insert a note referencing Patient A's `referral_id` while setting `patient_id = Patient B`, exposing Patient A's clinical note via Patient B's `SELECT` policy (`auth.uid() = patient_id`).
- **Required Correction:** Explicitly table-qualify outer columns inside subqueries:
  ```sql
  AND EXISTS (
    SELECT 1 FROM public.test_referrals tr
    WHERE tr.id = referral_review_notes.referral_id
      AND tr.doctor_id = (SELECT auth.uid())
      AND tr.patient_id = referral_review_notes.patient_id
  )
  ```
  *(Also qualify `referral_reports.referral_id` on line 923 for clarity.)*

### Finding 2 — [IMPORTANT HARDENING] Align `private.is_privileged_db_context()` with Live `auth.role()` JSON Claims (Lines 36–47)
- **Observation from Live `pg_proc`:** On `qqbmenzwhbdzliuzdbqk`, Supabase's `auth.role()` checks both `current_setting('request.jwt.claim.role', true)` **and** `(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')`.
- **Current Risk:** `private.is_privileged_db_context()` currently inspects only `request.jwt.claim.role` and `current_setting('role', true)`. Because trigger functions are `SECURITY INVOKER`, PostgREST `SET LOCAL ROLE authenticated` still blocks spoofing today; however, also parsing `request.jwt.claims::jsonb->>'role'` guarantees fail-closed consistency if PostgREST stops populating legacy `request.jwt.claim.*` GUCs or if ever called inside `SECURITY DEFINER`.
- **Required Correction:** Check `COALESCE(NULLIF(current_setting('request.jwt.claim.role', true), ''), NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '')` inside `private.is_privileged_db_context()`.

### Finding 3 — [MODERATE HARDENING] Add Explicit `WITH CHECK` to `storage.objects` Patient `UPDATE` Policy (Lines 1010–1018)
- **Observation:** Policy `"Patients can update their own medical report files"` specifies `USING (...)` without an explicit `WITH CHECK (...)`. Although PostgreSQL defaults `WITH CHECK` to `USING` when omitted, explicitly writing `WITH CHECK (...)` guarantees a patient cannot `UPDATE`/rename an object's `name` path into `{patient_id}/prescriptions/...`.
- **Also Check DDL Execution Role:** Confirm during execution via MCP `apply_migration` that `postgres` (`supabase_privileged_role`) cleanly executes `DROP POLICY` / `CREATE POLICY` on `storage.objects` (`supabase_storage_admin`-owned). Because Supabase Storage triggers run in transactions, `apply_migration` will either succeed atomically or roll back cleanly with zero partial state if rejected.

### Finding 4 — [MINOR HARDENING] Add Database Integrity Regression Test in `tests/rlsSecurity.test.js`
- Add a negative test verifying Doctor A (actively connected to BOTH Patient A and Patient B) **cannot** insert a `referral_review_notes` row for Patient A's `referral_id` with `patient_id = IDS.patientB`!

---

## 4. Potential Migration Risks Checklist

1. **Destructive Operations Audit:** Inspected all `1,050` lines of `20261122000000_doctor_patient_workflow.sql`.
   - Zero `DROP TABLE`, `TRUNCATE`, `DELETE`, `ALTER COLUMN ... DROP`, or `supabase db reset` statements exist.
   - `DROP CONSTRAINT IF EXISTS` targets only `medical_reports_category_check` and `medical_reports_ocr_status_check` inside a `DO $$` block immediately followed by superset `ADD CONSTRAINT` checks.
   - `DROP POLICY IF EXISTS` on `storage.objects` immediately recreates the patient policies with tightened `<> 'prescriptions'` guards (`path_depths = 3` files stay accessible). — **Safe.**
2. **Baseline Migration Ledger Drift (`0` rows in `supabase_migrations.schema_migrations`):** Running `supabase db push` without first repairing `20261030000000` would attempt to re-run `20261030000000` and fail on duplicate `CREATE POLICY` statements. Baseline must be registered as applied without re-execution.
3. **Production Backup Prerequisite:** No verified backup exists on record from local tooling (Docker daemon offline, broken DaVinci `pg_dump.exe`, IPv6-only DB direct host, no `SUPABASE_ACCESS_TOKEN` / MCP backup endpoint).
4. **Auth & Env Configuration Skew:** `ADMIN_VERIFICATION_SECRET` is missing in `.env`/`.env.vercel`, Vercel CLI is unauthenticated, and Supabase Auth Leaked Password Protection is disabled.

---

## 5. Task 3 — Exact Recommended Execution Sequence (When Authorized)

Do **not** execute any step below until corrections and backup confirmation are complete:

1. **Fix Migration SQL & Add Regression Test Locally:**
   - Apply the 3 SQL corrections from Section 3 (`referral_review_notes.patient_id` qualification, `private.is_privileged_db_context()` JWT `claims` check, explicit `WITH CHECK` on `storage.objects` UPDATE policy) in [`20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql).
   - Add cross-patient `referral_review_notes` spoofing regression test to [`tests/rlsSecurity.test.js`](file:///f:/Code/LabReportHub/tests/rlsSecurity.test.js), then re-run full `npm test` and `npm run build` locally.
2. **Verify Production Database Backup (`qqbmenzwhbdzliuzdbqk`):**
   - Create/verify an off-site dump via Docker + Supabase CLI (`supabase db dump` over Pooler URL) **or** confirm a current Supabase Dashboard backup snapshot before touching production.
3. **Reconcile Baseline Migration History (`20261030000000`) Without Re-Running DDL:**
   - **Preferred (Supabase CLI):**
     ```bash
     supabase link --project-ref qqbmenzwhbdzliuzdbqk
     supabase migration repair --status applied 20261030000000
     ```
   - **Equivalent via MCP `execute_sql` (if CLI unavailable):**
     ```sql
     INSERT INTO supabase_migrations.schema_migrations (version, name)
     VALUES ('20261030000000', 'create_labreporthub_schema')
     ON CONFLICT (version) DO NOTHING;
     ```
   - Verify via `list_migrations` (`qqbmenzwhbdzliuzdbqk` shows `20261030000000` only).
4. **Apply Doctor-Patient Migration (`20261122000000`) Exactly Once:**
   - Via Supabase CLI (`supabase db push`) **or** Supabase MCP `apply_migration` (`name: "20261122000000_doctor_patient_workflow"` / `"doctor_patient_workflow"` — note: verify exact timestamp/name entry in `supabase_migrations.schema_migrations` so CLI & MCP ledgers match cleanly!).
5. **Immediate Post-Migration MCP Verification:**
   - Confirm `auth.users` (`6`), `public.profiles` (`4`, `role = 'patient'`), `vaccine_records` (`2`), `test_parameters` (`18`), and `storage.objects` (`1`) are unchanged.
   - Verify all 7 new tables, `private` schema functions, triggers, RLS policies, and `storage.objects` policies exist via `list_tables` and `execute_sql`.
   - Re-run `get_advisors` (`security`, `performance`, `health`) and verify `0011`, `0028`, `0029` warnings on `public.handle_new_user()` are resolved cleanly.
6. **Configure Secrets, Enable Auth Guard & Deploy Frontend/API:**
   - Enable **Leaked Password Protection** in Supabase Dashboard Auth settings.
   - Configure `ADMIN_VERIFICATION_SECRET` (and `SUPABASE_ANON_KEY`) in Vercel Production Environment Variables and deploy via authenticated Vercel/Git integration, followed by controlled synthetic smoke tests.

---

## 6. Post-Audit Local Remediation & Verification Status

All pre-migration security findings and missing-profile recovery safeguards have been resolved **locally** without modifying production `qqbmenzwhbdzliuzdbqk`:

1. **Migration Hardening Completed (`1,122` lines in [`20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql)):**
   - Qualified `referral_review_notes.referral_id` and `referral_review_notes.patient_id` (plus `referral_reports.*`) inside `INSERT`/`SELECT` policies, closing the cross-patient column-shadowing bug.
   - Rebuilt `private.is_privileged_db_context()` in PL/pgSQL with fail-closed checks on `current_user`, `role`, `request.jwt.claim.role`, and `request.jwt.claims` JSON parsing (rejecting malformed JSON, non-objects, contradictory claims, and authenticated GUC spoofing).
   - Tightened `private.enforce_referral_state_machine()` to block patients from tampering with doctor-ordered or clinical review columns, and restricted trigger helper `EXECUTE` grants from `PUBLIC`/`anon`.
   - Added explicit `WITH CHECK` matching `USING` on `storage.objects` policy `"Patients can update their own medical report files"` while preserving existing 3-level report paths.
2. **Idempotent Missing-Profile Recovery Implemented Locally:**
   - Added [`profileService.ensureProfileExists`](file:///f:/Code/LabReportHub/src/services/profileService.js) + `AppContext.jsx` wiring with owner validation (`auth.getUser()`), non-overwriting `upsert(..., { onConflict: 'id', ignoreDuplicates: true })`, and reliance on database `DEFAULT 'patient'`.
3. **Production Deployment Prerequisites Remain Open:**
   - Verified production database backup (`qqbmenzwhbdzliuzdbqk`), baseline migration ledger repair (`20261030000000`), Supabase Dashboard **Leaked Password Protection**, `ADMIN_VERIFICATION_SECRET`, and live deployment remain pending explicit production authorization.
