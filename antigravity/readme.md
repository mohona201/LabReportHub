# Antigravity Continuation Guide — LabReportHub

Use this file to resume this conversation cleanly on another device. It summarizes the exact completed implementation, verified security and test posture, live Supabase production state, and the remaining manual/deployment steps without exposing any secrets or patient PII.

> [!NOTE]
> The repository's main project README remains untouched at [`README.md`](../README.md). This file (`antigravity/readme.md`) is the Antigravity session-handoff brief.

---

## 1. Quick Prompt to Resume in Antigravity on a New Device

Copy and paste the prompt below when opening this workspace in Antigravity on your other device:

```text
Read @antigravity/readme.md, @docs/PRE_MIGRATION_INTEGRITY_REVIEW.md, and @docs/LIVE_SUPABASE_DATABASE_AUDIT.md first.

Context:
- Repository is `mohona201/LabReportHub` (`main` at commit `bb3b557d3cb2c14cf911aab1fcc018313644936e`).
- Target Supabase project is `qqbmenzwhbdzliuzdbqk` (`https://qqbmenzwhbdzliuzdbqk.supabase.co`).
- All Doctor-Patient code, security fixes, missing-profile recovery, and 94/94 local tests are already completed and pushed.

Strict rules:
- Use GitHub account `mohona201` ONLY if committing/pushing (never `sabbir-404`).
- Never expose credentials, tokens, DB passwords, or patient PII.
- Do NOT execute production DDL or deploy to Vercel until a verified database backup and separate private Storage file backup exist.

Help me complete the remaining production rollout checklist from Section 5 of `antigravity/readme.md` onward.
```

---

## 2. Repository & Environment Baseline

- **GitHub Repository:** `https://github.com/mohona201/LabReportHub.git` (`mohona201/LabReportHub`)
- **Published Branch & Commit:** `main` -> `bb3b557d3cb2c14cf911aab1fcc018313644936e` (`feat: implement doctor-patient workflow, RLS hardening, and profile recovery`, `61 files changed`, authored by `Mohona <madhumohona247@gmail.com>`)
- **Mandatory GitHub Auth Policy:** Always authenticate and push using GitHub account **`mohona201`**:
  ```powershell
  gh auth login          # Sign in as mohona201 on the new device
  gh auth switch --user mohona201
  gh auth setup-git
  gh api user --jq .login   # Must output: mohona201
  ```
- **Target Supabase Production Project:** `qqbmenzwhbdzliuzdbqk` (`https://qqbmenzwhbdzliuzdbqk.supabase.co`)
  - **PostgreSQL Engine:** `PostgreSQL 17.11` (`aarch64-unknown-linux-gnu`), ~`11.57 MB` (`12,129,971` bytes)
  - **Direct DB Endpoint (`db.qqbmenzwhbdzliuzdbqk.supabase.co:5432`):** IPv6-only (`AAAA` record; fails on IPv4-only networks)
  - **Verified IPv4 Pooler Endpoint:** **`aws-0-eu-north-1.pooler.supabase.com`**
    - Session Mode (for `pg_dump` / CLI migrations): port **`5432`**, user **`postgres.qqbmenzwhbdzliuzdbqk`**
    - Transaction Mode (for serverless runtime if needed): port **`6543`**, user **`postgres.qqbmenzwhbdzliuzdbqk`**

---

## 3. What Is Already Completed & Verified (Do Not Redo)

All application features, security hardening, and automated regression verification have already been completed and pushed to `main`:

1. **Doctor-Patient Workflow & APIs:**
   - Practitioner registration (`POST /api/doctor`, initial `pending_verification`), operator/admin review (`POST /api/admin/doctors`, `scripts/verify-doctor.js`), Method A anti-enumeration patient invites by email & Method B patient requests via `DR-XXXXXXXX` code (`/api/connections`), immutable prescriptions (`/api/prescriptions`), single/grouped test referrals & attachments (`/api/referrals`), 180s private signed URLs (`/api/files/signed-url`), and cascade account deletion (`/api/user/delete-account`).
   - Full frontend routes across Patient, Doctor (`/doctor/*`), and Admin (`/admin/doctors`) portals audited for mobile-first responsiveness (`320px`–`1920px`).
2. **Pre-Migration Security Remediation in [`supabase/migrations/20261122000000_doctor_patient_workflow.sql`](../supabase/migrations/20261122000000_doctor_patient_workflow.sql) (`1,122` lines, `47,889` bytes):**
   - Fixed critical cross-patient column-shadowing bug in `"Approved connected doctors can add review notes to their referrals"` on `public.referral_review_notes` (explicitly qualified `referral_review_notes.referral_id`, `referral_review_notes.doctor_id`, `referral_review_notes.patient_id`), and qualified `public.referral_reports` policies.
   - Rebuilt `private.is_privileged_db_context()` in PL/pgSQL to parse `request.jwt.claims` JSON + `request.jwt.claim.role` + `current_user`/`role` GUC and fail closed on `'authenticated'`, `'anon'`, malformed JSON, non-object JSON, contradictory claims, and GUC `set_config` spoofing.
   - Hardened `private.enforce_referral_state_machine()` to block non-referring callers from mutating doctor-ordered/review columns, and revoked helper `EXECUTE` grants from `PUBLIC` and `anon`.
   - Added explicit `WITH CHECK` matching `USING` on `storage.objects` policy `"Patients can update their own medical report files"` so patients cannot rename/move files into `{patient_id}/prescriptions/*` while keeping 3-level medical report paths intact.
   - Hardened `public.handle_new_user()` (`SET search_path = ''`, explicit `'patient'` role, `REVOKE ALL ... FROM PUBLIC, anon, authenticated`).
3. **Safe, Idempotent Missing-Profile Recovery:**
   - Added `profileService.getProfile` and `profileService.ensureProfileExists` in [`src/services/profileService.js`](../src/services/profileService.js), wired into `loadUserData` and `updateUserProfile` in [`src/context/AppContext.jsx`](../src/context/AppContext.jsx).
   - Verifies session ownership via `supabase.auth.getUser()`, exits immediately if a row already exists without overwriting `patient`/`doctor`/`admin` profiles, and uses `upsert(..., { onConflict: 'id', ignoreDuplicates: true })` without transmitting a `role` field (relying on database `DEFAULT 'patient'`).
4. **Automated Test & Build Verification (Passed at `bb3b557`):**
   - `npm test` (with `vite --port 5188 --strictPort` running): **`94/94` passing** (`0` failures, `0` skipped), including **13** real PostgreSQL (`@electric-sql/pglite`) security/RLS/shadowing tests (`tests/rlsSecurity.test.js`), doctor workflow + `ensureProfileExists` unit tests (`tests/doctorWorkflow.test.js`), WebAssembly OCR browser E2E (`tests/ocrBrowser.e2e.test.js`), and 25-route viewport E2E across `320px–1920px` (`tests/responsiveViewports.e2e.test.js`).
   - `npm run build` passed (`2150` modules transformed), with `0` secret matches in `dist/assets/*.js`.

---

## 4. Current Live Production State (`qqbmenzwhbdzliuzdbqk` — UNMODIFIED)

Production has **not** been modified yet:

- **Migrations Ledger (`list_migrations` / `supabase_migrations.schema_migrations`):** **`[]` (`0` rows)**. The live schema matches [`20261030000000_create_labreporthub_schema.sql`](../supabase/migrations/20261030000000_create_labreporthub_schema.sql) 1:1, so **`20261030000000` must be marked applied via migration repair — NEVER re-executed blindly**.
- **Remote Table Counts (Zero PII):** `auth.users = 6`, `public.profiles = 4` (2 confirmed `auth.users` from `2026-11-02`/`2026-11-11` lack `profiles` rows and safely coexist via lazy recovery), `test_parameters = 18`, `vaccine_records = 2`, `medical_reports = 0`.
- **Private Storage (`medical-reports`, `public = false`, `10 MB` limit):** **`1` file** (`2,218,157` bytes / ~`2.12 MB`, `image/jpeg`, `path_depth = 3`). Note SQL dumps do **not** contain binary S3 object payloads.
- **Open Security Advisors on Production:** `0011`, `0028`, `0029` on `public.handle_new_user()` (automatically resolved by `20261122000000`) and `auth_leaked_password_protection` (Dashboard Auth toggle).

---

## 5. Remaining Work to Execute on the New Device (In Exact Order)

### Step 1 — Bootstrap Workspace & Local Env Files (Gitignored)
1. Clone or pull `mohona201/LabReportHub` (`main`) and run `npm install`.
2. Recreate `.env` and `.env.local` from [`.env.example`](../.env.example) (note `.env`, `.env.local`, `.env.vercel`, `.env.staging` are gitignored and intentionally absent from Git):
   - Populate real `qqbmenzwhbdzliuzdbqk` URL, Publishable/Anon key, Service Role secret, `CRON_SECRET`, a newly generated high-entropy `ADMIN_VERIFICATION_SECRET`, and the real Postgres password in `DATABASE_URL` using the **IPv4 Session Pooler**:
     `postgresql://postgres.qqbmenzwhbdzliuzdbqk:<URL_ENCODED_PASSWORD>@aws-0-eu-north-1.pooler.supabase.com:5432/postgres`
3. Connect Supabase MCP on the new device to project ref `qqbmenzwhbdzliuzdbqk`.

### Step 2 — Take Verified Database Backup & Preserve Private Storage *(Mandatory Gate)*
1. Check **Supabase Dashboard -> Project `qqbmenzwhbdzliuzdbqk` -> Database -> Backups** for an active Pro/Team snapshot/PITR.
2. Regardless of plan visibility, export a complete local logical backup outside the repository (`backups/` outside Git) using either **Docker Desktop + `npx supabase db dump`** (note CLI `v3.4.0` uses `--remote="<SESSION_POOLER_URL>"` rather than `--db-url`) **or** official **PostgreSQL 17 client tools** (`pg_dump`, `pg_dumpall`, `psql`):
   - `roles.sql` (`--role-only` / `pg_dumpall --roles-only`)
   - `schema.sql` (`npx supabase db dump --remote="<SESSION_POOLER_URL>" -f backups/schema.sql`)
   - `data_public.sql` (`--data-only --use-copy`)
   - Full PG17 custom archive (`pg_dump --dbname="<SESSION_POOLER_URL>" --format=custom --schema=public --schema=auth --schema=storage -f <off-repo-path>/qqbmenzwhbdzliuzdbqk_full.dump`) — required because default `supabase db dump` excludes `auth` and `storage`.
   - Verify non-empty dumps and clean `pg_restore --list`.
3. **Separately back up Storage:** Download the `1` private file (`2,218,157` bytes, `image/jpeg`) in **Storage -> `medical-reports`** to an encrypted local location outside the git repo.

### Step 3 — Reconcile Baseline & Apply Production Migration (`qqbmenzwhbdzliuzdbqk`)
Run only **after** Step 2 backup verification succeeds:
1. **Register Baseline (`20261030000000`) Without Re-Running DDL:**
   - Via CLI (`v3.4.0`): `npx supabase login`, `npx supabase link --project-ref qqbmenzwhbdzliuzdbqk`, then `npx supabase migration repair --remote --status applied 20261030000000`
   - Or via SQL:
     ```sql
     INSERT INTO supabase_migrations.schema_migrations (version, name)
     VALUES ('20261030000000', 'create_labreporthub_schema')
     ON CONFLICT (version) DO NOTHING;
     ```
2. Verify via MCP `list_migrations` that only `20261030000000` is listed.
3. **Apply [`20261122000000_doctor_patient_workflow.sql`](../supabase/migrations/20261122000000_doctor_patient_workflow.sql) once** (`npx supabase db push --remote` or Supabase MCP `apply_migration`).
4. **Post-Migration Verification via Supabase MCP:**
   - Verify `list_migrations`, `list_tables` (`17` `public` tables + `private` schema), preserved counts (`auth.users = 6`, `profiles = 4`, `vaccine_records = 2`, `test_parameters = 18`, `storage.objects = 1`), and `get_advisors` (`0011`, `0028`, `0029` cleared).
   - Enable **Leaked Password Protection** in **Supabase Dashboard -> Authentication -> Password Security**.

### Step 4 — Configure Vercel Environment Variables & Deploy
1. Run `npx vercel login` and `npx vercel link` against the existing Vercel project linked to `mohona201/LabReportHub`.
2. Verify **all** required **Production** Environment Variables in Vercel:
   - Missing on previous local `.env.vercel` and **must be configured**:
     - `ADMIN_VERIFICATION_SECRET`
     - `SUPABASE_ANON_KEY`
     - `APP_URL` (`https://<your-production-domain>`)
   - Existing required keys (verify present in Vercel Production):
     - `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`
3. Deploy production (`npx vercel --prod` or push-triggered Vercel build) and run controlled synthetic smoke verification (doctor application, approval, patient consent, referral upload/review, signed URL access, and revocation) without altering existing patient records.

---

## 6. Key Reference Files in This Repository

- [`docs/PRE_MIGRATION_INTEGRITY_REVIEW.md`](../docs/PRE_MIGRATION_INTEGRITY_REVIEW.md) — Orphaned Auth user forensics, security findings, and post-audit remediation status.
- [`docs/LIVE_SUPABASE_DATABASE_AUDIT.md`](../docs/LIVE_SUPABASE_DATABASE_AUDIT.md) — Read-only snapshot of live `qqbmenzwhbdzliuzdbqk` tables, policies, functions, storage, and advisors.
- [`docs/DOCTOR_PATIENT_WORKFLOW.md`](../docs/DOCTOR_PATIENT_WORKFLOW.md) — Architecture for roles, connections, prescriptions, referrals, profile recovery, and verification suites.
- [`docs/STAGING_AND_PRODUCTION_DEPLOYMENT.md`](../docs/STAGING_AND_PRODUCTION_DEPLOYMENT.md) — Rollout and non-destructive rollback guidelines.
- [`supabase/migrations/20261122000000_doctor_patient_workflow.sql`](../supabase/migrations/20261122000000_doctor_patient_workflow.sql) — Hardened Doctor-Patient migration ready for production apply once backed up.
- [`vercel.json`](../vercel.json) — Build settings, WASM/OCR headers, API rewrites, and daily `/api/cron/reminders` schedule.
