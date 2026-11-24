# LabReportHub — Staging Environment, Migration Baseline & Production Plan

This document governs safe environment isolation, Supabase migration baseline alignment, staging end-to-end verification, and production rollout for the Doctor-Patient workflow extension.

> [!CAUTION]
> Never apply unverified migrations or run synthetic/test traffic against production project `qqbmenzwhbdzliuzdbqk`.
> Never copy real patient health records (`profiles`, `medical_reports`, `vaccine_records`, or private storage objects) into any staging or development environment.

---

## 1. Environment & Branching Investigation (`qqbmenzwhbdzliuzdbqk`)

Supabase MCP read-only inspection on `https://qqbmenzwhbdzliuzdbqk.supabase.co` confirmed:

1. **Live Production State:**
   - Contains active user data (`auth.users`: 6 rows, `public.profiles`: 4 rows, `public.vaccine_records`: 2 rows, `public.test_parameters`: 18 rows, private bucket `medical-reports`: 1 file).
   - `list_migrations` and `supabase_migrations.schema_migrations` return `[]` because the initial baseline SQL (`20261030000000_create_labreporthub_schema.sql`) was originally applied directly via database query API (`scripts/apply-migration.js`), outside tracked migrations.
   - Schema parity check via `list_tables`, `pg_constraint`, `pg_indexes`, `pg_policies`, `pg_proc`, and `list_storage_buckets` confirms live `qqbmenzwhbdzliuzdbqk` matches [`supabase/migrations/20261030000000_create_labreporthub_schema.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261030000000_create_labreporthub_schema.sql) 1:1.
2. **Why Supabase Branching Was Not Used:**
   - `list_branches` returned `[]` (no branches exist).
   - Supabase Branching requires a paid Pro Plan + interactive billing confirmation (`create_branch` was cancelled automatically at cost-confirmation), and branching replays `supabase_migrations.schema_migrations`, which is currently empty `[]` on `qqbmenzwhbdzliuzdbqk`.
   - The connected Supabase MCP session is scoped solely to `qqbmenzwhbdzliuzdbqk` (organization project creation is not available through project-scoped MCP), and Docker Desktop is not running locally for `supabase start`.
   - Therefore, a **separate dedicated Supabase Staging project** is the safe, zero-risk staging path.

---

## 2. Manual Steps to Provision the Isolated Staging Project

1. **Create a Separate Supabase Staging Project:**
   - Open [Supabase Dashboard](https://supabase.com/dashboard) -> **New project**.
   - Name: `labreporthub-staging` (same organization / region as production, dedicated database password).
   - Copy its new **Project Ref**, **Project URL**, **Publishable / Anon Key**, and **Service Role Secret**.
2. **Apply Migrations Sequentially on Staging Only:**
   - **Step A (Baseline):** Execute [`supabase/migrations/20261030000000_create_labreporthub_schema.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261030000000_create_labreporthub_schema.sql) in Staging SQL Editor (or run `SUPABASE_PROJECT_REF=<staging-ref> SUPABASE_ACCESS_TOKEN=<pat> node scripts/apply-migration.js --file supabase/migrations/20261030000000_create_labreporthub_schema.sql`).
   - **Step B (Doctor-Patient Extension):** Execute [`supabase/migrations/20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql) in Staging SQL Editor (or via `scripts/apply-migration.js --file supabase/migrations/20261122000000_doctor_patient_workflow.sql`).
   - *(Note: [scripts/apply-migration.js](file:///f:/Code/LabReportHub/scripts/apply-migration.js) now refuses to run without explicit `SUPABASE_PROJECT_REF` and blocks `qqbmenzwhbdzliuzdbqk` unless `--allow-production` is passed.)*
3. **Configure Staging Auth Settings:**
   - Under Staging **Authentication -> Providers / Password Security**, enable **Leaked Password Protection**.
   - Under **Authentication -> URL Configuration**, add your local dev URL (`http://localhost:5188`) and Vercel Preview wildcard (`https://*-*.vercel.app` or your exact preview branch URL).
4. **Configure Staging Env Files (Local & Vercel Preview):**
   - **Local Staging File:** Copy [`.env.staging.example`](file:///f:/Code/LabReportHub/.env.staging.example) to `.env.staging` (gitignored) and populate ONLY staging values. Keep `.env` / `.env.local` / `.env.vercel` untouched if reserving them for production, or temporarily test UI against staging via `npx vite --mode staging`.
   - **Vercel Preview:** In **Vercel -> Project Settings -> Environment Variables**, add the staging keys strictly to **Preview** scope ONLY (uncheck Production):
     - `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_ANON_KEY`
     - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
     - `ADMIN_VERIFICATION_SECRET`, `CRON_SECRET`, `APP_URL`
5. **Run Full Live Staging E2E Verification (`node scripts/verify-staging-e2e.js`):**
   - Executes real Supabase Auth, trigger/RLS enforcement, doctor registration (`pending_verification`), admin approval, Method A anti-enumeration invite & Method B `DR-` code lookup, consent activation, private Storage uploads & 180s signed URLs, prescription isolation, grouped referral lifecycle, and immediate revocation using synthetic accounts/files only (cleaning up afterward).
6. **Point MCP at Staging & Audit Before Any Production Rollout:**
   - Update your MCP connection temporarily to `project_ref=<staging-ref>`, then re-verify `list_tables` (all 17 `public` tables), `list_migrations`, `list_storage_buckets` (`medical-reports` private), `pg_policies`, `get_advisors` (`security`, `performance`, `health`), and `role_table_grants`.

---

## 3. Production Baseline Reconciliation, Rollout & Rollback Plan

Execute the following **only after staging E2E and MCP advisor checks pass cleanly**:

### A. Pre-Flight Backup & Baseline Reconciliation (`qqbmenzwhbdzliuzdbqk`)
1. Download a logical backup / snapshot via Supabase Dashboard **Database -> Backups** or `pg_dump` before any DDL change.
2. Reconcile the untracked baseline in `supabase_migrations.schema_migrations` **without** re-executing `20261030000000_create_labreporthub_schema.sql`:
   ```sql
   INSERT INTO supabase_migrations.schema_migrations (version, name)
   VALUES ('20261030000000', 'create_labreporthub_schema')
   ON CONFLICT (version) DO NOTHING;
   ```
   *(Or via CLI: `supabase migration repair --status applied 20261030000000`)*

### B. Additive Production Migration
1. Apply [`supabase/migrations/20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql) during a low-traffic window (`apply_migration` or CLI `supabase db push` after baseline repair).
2. Confirm existing patient records stay intact (`profiles.role` defaults cleanly to `'patient'`; existing storage paths remain readable under updated `storage.objects` policies).
3. Run Supabase MCP `list_tables`, `list_migrations`, `get_advisors` (`security`, `performance`, `health`), and verify `public.handle_new_user()` security warnings (`0011`, `0028`, `0029`) clear cleanly.
4. Set `SUPABASE_ANON_KEY` and `ADMIN_VERIFICATION_SECRET` in Vercel **Production** Environment Variables and redeploy Vercel.

### C. Non-Destructive Rollback Considerations
Because `20261122000000_doctor_patient_workflow.sql` is strictly additive:
- **Safe Application Rollback (Zero Data Loss):** Revert the Vercel deployment to the prior commit so `/doctor/*`, `/doctors`, `/prescriptions`, `/referrals`, and `/admin/doctors` routes are immediately disabled in the UI/API while leaving all existing `profiles`, `medical_reports`, `test_results`, `vaccine_records`, `reminders`, `share_links`, and `notifications` untouched.
- **Database Policy Lockout (Without Dropping Tables):** To suspend doctor-patient clinical access cleanly at the DB layer without losing audit trails, execute a compensating SQL patch updating active `doctor_patient_connections` or dropping doctor read policies (`DROP POLICY "Approved connected doctors can view ..."`) while retaining `audit_logs`, `prescriptions`, and existing patient data intact.
- **Never run `DROP TABLE` or `supabase db reset` on production** unless explicitly performing a full point-in-time recovery restore.
