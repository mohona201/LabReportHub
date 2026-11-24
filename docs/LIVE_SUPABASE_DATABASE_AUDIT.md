# LabReportHub — Live Supabase Database Investigation (Read-Only Audit)

**Audit Timestamp:** 2026-11-24T22:34:00+06:00 (`2026-11-24T16:34:00Z`)  
**Audit Scope:** Strict read-only inspection via authenticated Supabase MCP against `qqbmenzwhbdzliuzdbqk` compared against local workspace `F:\Code\LabReportHub`. Zero schema mutations, data modifications, Auth changes, or Storage changes were performed.

> **Classification Legend**
> - **[Verified]** — Directly confirmed via live Supabase MCP metadata or local inspection with expected posture.
> - **[Warning]** — Operational discrepancy, security hardening opportunity, performance lint, or configuration gap requiring attention.
> - **[Critical]** — Missing production database dependency or deployment blocker that must not be bypassed before go-live.
> - **[Not verified]** — Runtime remote behavior cannot be verified against production yet because the schema/feature has not been deployed remotely or tests were not executed against live production data.

---

## 1. Exact Project Identity

| Attribute | Observed Live Value | Classification |
| :--- | :--- | :--- |
| **Project Reference** | `qqbmenzwhbdzliuzdbqk` | **[Verified]** |
| **Supabase Project URL** | `https://qqbmenzwhbdzliuzdbqk.supabase.co` | **[Verified]** |
| **Database Name** | `postgres` | **[Verified]** |
| **Database Connection Role (`current_user` / `session_user`)** | `postgres` / `postgres` | **[Verified]** |
| **Default Schema (`current_schema()`)** | `public` | **[Verified]** |
| **Server Address & Port** | `2a05:d016:c4a:9700:3d70:5911:abaf:3917/128` : `5432` (IPv6 direct endpoint) | **[Warning]** (IPv4-only local clients cannot resolve direct host `db.qqbmenzwhbdzliuzdbqk.supabase.co` without Pooler) |
| **Active Branches (`list_branches`)** | `[]` (no development/staging branches) | **[Verified]** |
| **Deployed Edge Functions (`list_edge_functions`)** | `[]` | **[Verified]** |

---

## 2. Current PostgreSQL Version & Extensions

- **PostgreSQL Engine (`version()`):** `PostgreSQL 17.11 on aarch64-unknown-linux-gnu, compiled by gcc (GCC) 15.2.0, 64-bit` (`server_version = 17.11`) — **[Verified]**
- **Installed Extensions (`installed_version IS NOT NULL` via `list_extensions`):**
  - `pg_catalog.plpgsql` (`1.0`)
  - `extensions.pgcrypto` (`1.3`)
  - `extensions.pg_stat_statements` (`1.11`)
  - `extensions.uuid-ossp` (`1.1`)
  - `vault.supabase_vault` (`0.3.1`)
  - `extensions.pg_graphql` (`1.6.2` default listed; `installed_version: null` on unused optional extensions) — **[Verified]**

---

## 3. Complete Table & Schema Inventory

### 3.1 Schemas Inspected (`information_schema.schemata`)
- Present: `public`, `auth`, `storage`, `supabase_migrations` — **[Verified]**
- Absent: `private` (does **not** exist remotely yet) — **[Critical]** (Required by pending Doctor-Patient migration)

### 3.2 Doctor-Patient Schema Existence Check
Verified against live `pg_class` & `list_tables`:
- `doctor_profiles`: **Does NOT exist** remotely — **[Critical]**
- `doctor_patient_connections`: **Does NOT exist** remotely — **[Critical]**
- `prescriptions`: **Does NOT exist** remotely — **[Critical]**
- `test_referrals`: **Does NOT exist** remotely — **[Critical]**
- `referral_reports`: **Does NOT exist** remotely — **[Critical]**
- `referral_review_notes`: **Does NOT exist** remotely — **[Critical]**
- `audit_logs`: **Does NOT exist** remotely — **[Critical]**

### 3.3 `public` & `supabase_migrations` Tables, Columns, Nullability, Defaults & RLS

All 10 `public` tables have `relrowsecurity = true` and `relforcerowsecurity = false`. `supabase_migrations.schema_migrations` has `relrowsecurity = false`, `relforcerowsecurity = false`.

| Schema.Table | RLS Enabled / Forced | Columns (`name: udt_name (nullable, default)`) | Classification |
| :--- | :---: | :--- | :---: |
| `public.profiles` | `true` / `false` | `id`: uuid (NO), `full_name`: text (NO), `blood_group`: text (YES), `height_cm`: numeric (YES), `weight_kg`: numeric (YES), `timezone`: text (YES, `'UTC'::text`), `phone`: text (YES), `address`: text (YES), `username`: text (YES), `created_at`: timestamptz (NO, `now()`), `updated_at`: timestamptz (NO, `now()`) — *(No `role` column yet)* | **[Warning]** |
| `public.medical_reports` | `true` / `false` | `id`: uuid (NO, `gen_random_uuid()`), `user_id`: uuid (NO), `test_name`: text (NO), `short_name`: text (YES), `category`: text (NO), `test_date`: date (NO), `diagnostic_center`: text (NO), `doctor`: text (YES), `notes`: text (YES), `file_path`: text (YES), `file_type`: text (YES), `file_size`: text (YES), `ocr_status`: text (YES, `'verified'::text`), `created_at`: timestamptz (NO, `now()`), `updated_at`: timestamptz (NO, `now()`) | **[Verified]** (CHECK narrows legacy category/OCR variants until `20261122000000`) |
| `public.test_parameters` | `true` / `false` | `id`: uuid (NO, `gen_random_uuid()`), `standard_name`: text (NO), `category`: text (NO), `default_unit`: text (YES), `created_at`: timestamptz (NO, `now()`) | **[Verified]** |
| `public.test_results` | `true` / `false` | `id`: uuid (NO, `gen_random_uuid()`), `user_id`: uuid (NO), `report_id`: uuid (NO), `parameter_name`: text (NO), `parameter_key`: text (YES), `result_value`: text (NO), `numeric_value`: numeric (YES), `unit`: text (NO), `reference_range`: text (YES), `reference_min`: numeric (YES), `reference_max`: numeric (YES), `status`: text (YES), `created_at`: timestamptz (NO, `now()`), `updated_at`: timestamptz (NO, `now()`) | **[Verified]** |
| `public.vaccine_records` | `true` / `false` | `id`: uuid (NO, `gen_random_uuid()`), `user_id`: uuid (NO), `vaccine_name`: text (NO), `dose_label`: text (NO), `date_given`: date (NO), `next_due_date`: date (YES), `provider_center`: text (YES), `notes`: text (YES), `attachment_path`: text (YES), `status`: text (NO, `'Completed'::text`), `created_at`: timestamptz (NO, `now()`), `updated_at`: timestamptz (NO, `now()`) | **[Verified]** |
| `public.reminders` | `true` / `false` | `id`: uuid (NO, `gen_random_uuid()`), `user_id`: uuid (NO), `type`: text (NO), `title`: text (NO), `category`: text (NO), `description`: text (YES), `due_date`: date (NO), `reminder_time`: text (YES, `'09:00 AM'::text`), `advance_notice`: text (NO), `linked_report_id`: uuid (YES), `linked_vaccine_id`: uuid (YES), `status`: text (NO, `'upcoming'::text`), `notified_at`: timestamptz (YES), `created_at`: timestamptz (NO, `now()`), `updated_at`: timestamptz (NO, `now()`) | **[Verified]** |
| `public.notifications` | `true` / `false` | `id`: uuid (NO, `gen_random_uuid()`), `user_id`: uuid (NO), `title`: text (NO), `description`: text (NO), `category`: text (NO), `icon`: text (YES, `'bell'::text`), `read`: bool (NO, `false`), `read_at`: timestamptz (YES), `idempotency_key`: text (YES), `created_at`: timestamptz (NO, `now()`) — *(No `action_url` or `metadata` columns yet)* | **[Warning]** |
| `public.share_links` | `true` / `false` | `id`: uuid (NO, `gen_random_uuid()`), `user_id`: uuid (NO), `token_hash`: text (NO), `pin_hash`: text (YES), `recipient_name`: text (YES), `expires_at`: timestamptz (NO), `revoked_at`: timestamptz (YES), `created_at`: timestamptz (NO, `now()`) | **[Verified]** |
| `public.share_link_reports` | `true` / `false` | `id`: uuid (NO, `gen_random_uuid()`), `share_link_id`: uuid (NO), `report_id`: uuid (NO), `created_at`: timestamptz (NO, `now()`) | **[Verified]** |
| `public.share_access_attempts` | `true` / `false` | `id`: uuid (NO, `gen_random_uuid()`), `token_hash`: text (NO), `ip_address`: text (YES), `attempted_at`: timestamptz (NO, `now()`), `was_successful`: bool (NO, `false`) | **[Verified]** |
| `supabase_migrations.schema_migrations` | `false` / `false` | `version`: text (NO), `statements`: _text (YES), `name`: text (YES), `created_by`: text (YES), `idempotency_key`: text (YES), `rollback`: _text (YES) | **[Verified]** |

### 3.4 Constraints & Indexes (`pg_constraint` & `pg_indexes` on `public` & `supabase_migrations`)

- **Primary Keys (`p`):** `profiles_pkey(id)`, `medical_reports_pkey(id)`, `test_parameters_pkey(id)`, `test_results_pkey(id)`, `vaccine_records_pkey(id)`, `reminders_pkey(id)`, `notifications_pkey(id)`, `share_links_pkey(id)`, `share_link_reports_pkey(id)`, `share_access_attempts_pkey(id)`, `schema_migrations_pkey(version)`. — **[Verified]**
- **Unique Constraints (`u`):** `test_parameters_standard_name_key(standard_name)`, `share_links_token_hash_key(token_hash)`, `share_link_reports_share_link_id_report_id_key(share_link_id, report_id)`, `schema_migrations_idempotency_key_key(idempotency_key)`, plus partial unique index `idx_notifications_idempotency ON public.notifications (user_id, idempotency_key) WHERE (idempotency_key IS NOT NULL)`. — **[Verified]**
- **Foreign Keys (`f`):**
  - `profiles_id_fkey`: `id -> auth.users(id) ON DELETE CASCADE`
  - `medical_reports_user_id_fkey`: `user_id -> auth.users(id) ON DELETE CASCADE`
  - `test_results_user_id_fkey`: `user_id -> auth.users(id) ON DELETE CASCADE`; `test_results_report_id_fkey`: `report_id -> medical_reports(id) ON DELETE CASCADE`
  - `vaccine_records_user_id_fkey`: `user_id -> auth.users(id) ON DELETE CASCADE`
  - `reminders_user_id_fkey`: `user_id -> auth.users(id) ON DELETE CASCADE`; `reminders_linked_report_id_fkey` (`ON DELETE SET NULL`); `reminders_linked_vaccine_id_fkey` (`ON DELETE SET NULL`)
  - `notifications_user_id_fkey`: `user_id -> auth.users(id) ON DELETE CASCADE`
  - `share_links_user_id_fkey`: `user_id -> auth.users(id) ON DELETE CASCADE`
  - `share_link_reports_share_link_id_fkey`: `share_link_id -> share_links(id) ON DELETE CASCADE`; `share_link_reports_report_id_fkey`: `report_id -> medical_reports(id) ON DELETE CASCADE` — **[Verified]**
- **Check Constraints (`c`):**
  - `profiles`: `profiles_blood_group_check`, `profiles_height_cm_check` (`30..260`), `profiles_weight_kg_check` (`2..400`)
  - `medical_reports`: `medical_reports_category_check` (`'Hematology' | 'Diabetes' | 'Lipid' | 'Renal' | 'Thyroid' | 'Other'`), `medical_reports_ocr_status_check` (`'pending' | 'extracted' | 'verified' | 'manual'`), `medical_reports_test_date_check` (`test_date <= CURRENT_DATE`)
  - `test_results`: `test_results_status_check` (`'Normal' | 'Low' | 'High' | 'Borderline' | 'Insufficient' | 'Abnormal' | 'Pending' | 'Verified'`)
  - `vaccine_records`: `vaccine_records_check` (`next_due_date IS NULL OR next_due_date > date_given`), `vaccine_records_date_given_check` (`<= CURRENT_DATE`), `vaccine_records_status_check` (`'Completed' | 'Upcoming' | 'Reminder Set'`)
  - `reminders`: `reminders_type_check` (`'test' | 'vaccine'`), `reminders_advance_notice_check` (`'Same day' | '1 day' | '3 days' | '1 week' | '1 month'`), `reminders_status_check` (`'upcoming' | 'completed' | 'cancelled'`) — **[Verified]**
- **Secondary Indexes on `public`:** `idx_medical_reports_category`, `idx_medical_reports_user_date`, `idx_notifications_idempotency` (partial unique), `idx_notifications_user_unread`, `idx_reminders_user_due`, `idx_share_attempts_token_time`, `idx_share_link_reports_link`, `idx_share_links_token`, `idx_share_links_user`, `idx_test_results_report`, `idx_test_results_user_param`, `idx_vaccine_records_user_date` (total `25` indexes in `public`, `2` in `supabase_migrations`). — **[Verified]**

### 3.5 `auth` & `storage` System Tables (RLS / Force RLS)
- **`auth` (27 tables):**
  - RLS `true`, Force RLS `false` (16 tables): `audit_log_entries`, `flow_state`, `identities`, `instances`, `mfa_amr_claims`, `mfa_challenges`, `mfa_factors`, `one_time_tokens`, `refresh_tokens`, `saml_providers`, `saml_relay_states`, `schema_migrations`, `sessions`, `sso_domains`, `sso_providers`, `users`.
  - RLS `false`, Force RLS `false` (11 Supabase GoTrue internal tables): `custom_oauth_providers`, `mfa_recovery_code_sets`, `mfa_recovery_codes`, `oauth_authorizations`, `oauth_client_states`, `oauth_clients`, `oauth_consents`, `scim_tokens`, `scim_users`, `webauthn_challenges`, `webauthn_credentials`. — **[Verified]** (Supabase-managed internal tables)
- **`storage` (10 tables):** All 10 have `rls_enabled = true`, `force_rls = false`: `bucket_lifecycle_states`, `buckets` (`bname`, `buckets_pkey`), `buckets_analytics`, `buckets_vectors`, `lifecycle_abandoned_artifacts`, `migrations`, `objects` (`10` indexes including `idx_objects_bucket_id_name`, `name_prefix_search`, `objects_pkey`), `s3_multipart_uploads`, `s3_multipart_uploads_parts`, `vector_indexes`. — **[Verified]**

---

## 4. Aggregate Record Counts (Zero PII Exposed)

| Schema.Table | Exact Count | Classification | Notes |
| :--- | :---: | :---: | :--- |
| `auth.users` | **6** | **[Verified]** | `0` unconfirmed, `0` soft-deleted, `0` anonymous |
| `public.profiles` | **4** | **[Warning]** | **`2` confirmed `auth.users` accounts (`2026-11-02` to `2026-11-11`) have NO `public.profiles` row** (`4` matching users created `2026-10-30` to `2026-11-16`) |
| `public.medical_reports` | **0** | **[Verified]** | — |
| `public.test_parameters` | **18** | **[Verified]** | Matches 18 seeded clinical parameters verbatim |
| `public.test_results` | **0** | **[Verified]** | — |
| `public.vaccine_records` | **2** | **[Verified]** | Existing patient immunization records |
| `public.reminders` | **0** | **[Verified]** | — |
| `public.notifications` | **0** | **[Verified]** | — |
| `public.share_links` | **0** | **[Verified]** | — |
| `public.share_link_reports` | **0** | **[Verified]** | — |
| `public.share_access_attempts` | **0** | **[Verified]** | — |
| `supabase_migrations.schema_migrations` | **0** | **[Warning]** | Baseline migration never registered in tracking ledger |
| `storage.objects` (`medical-reports`) | **1** | **[Verified]** | Aggregate size `2,218,157` bytes (~`2.12 MB`) |
| `public.doctor_*`, `prescriptions`, `test_referrals`, `referral_*`, `audit_logs` | *N/A* | **[Critical]** | Tables do not exist on remote database yet |

**Auth vs Profile Discrepancy Note:** The 2 `auth.users` entries without a `public.profiles` row are confirmed, non-anonymous, non-deleted accounts created on `2026-11-02` and `2026-11-11` (after `2026-10-30`). Because `public.profiles` grants no client `DELETE` RLS policy, those profile rows were either removed directly via privileged SQL/Dashboard Studio or created during a state prior to the active trigger. Local signup and lookup code (`AppContext.jsx`, pending `find_patient_id_by_email` `JOIN public.profiles`) safely ignores orphaned auth rows without crashing, though operators should audit those 2 accounts when convenient (not altered during this read-only audit).

---

## 5. Schema Comparison & Migration Tracking Status

### 5.1 Migration History (`supabase_migrations.schema_migrations`)
- Tracking table exists: **Yes** (`supabase_migrations.schema_migrations`) — **[Verified]**
- Number of recorded migrations (`list_migrations` & `SELECT count(*)`): **`0`** — **[Warning]**
- Version `20261030000000` recorded: **No** — **[Warning]**
- Version `20261122000000` recorded: **No** — **[Critical]**

### 5.2 Schema Parity vs Local Migrations
1. **Remote DB vs [`20261030000000_create_labreporthub_schema.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261030000000_create_labreporthub_schema.sql):**
   - **1:1 structural match confirmed** across all 10 `public` tables, all columns, defaults, constraints (`CHECK`, `FK`, `PK`, `UNIQUE`), all 12 secondary indexes, all 18 `test_parameters` seed rows, `public.handle_new_user()`, `on_auth_user_created` trigger, `medical-reports` bucket (`public: false`, 10 MB, PDF/JPG/JPEG/PNG), 31 `public` RLS policies, and 4 `storage.objects` policies. — **[Verified]**
   - **Important note:** Baseline SQL contains `CREATE POLICY` statements without `DROP POLICY IF EXISTS`. It must **never** be re-executed blindly on `qqbmenzwhbdzliuzdbqk`; version `'20261030000000'` should be reconciled via `INSERT INTO supabase_migrations.schema_migrations` / `supabase migration repair`.
2. **Remote DB vs [`20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql):**
   - **0% applied remotely.** Missing: `private` schema (`try_parse_uuid`, `is_privileged_db_context`, `protect_profile_role_columns`, `protect_doctor_verification_columns`, `enforce_connection_state_machine`, `validate_referral_report_ownership`, `enforce_referral_state_machine`, `is_admin`, `is_approved_doctor`, `is_approved_doctor_user`, `has_active_doctor_connection`), hardened `public.handle_new_user()`, `public.find_patient_id_by_email(TEXT)`, `profiles.role`, `notifications.action_url`/`metadata`, expanded `medical_reports` category/`ocr_status` CHECKs, all 7 Doctor-Patient tables, all least-privilege table grants, and all doctor RLS & prescription storage policies. — **[Critical]**

---

## 6. RLS Security Audit & Table Grants

### 6.1 Complete Remote `pg_policies` Inventory (`35` Policies Total)

| Schema.Table | Policy Name | Command | Roles | `USING` | `WITH CHECK` | Classification |
| :--- | :--- | :---: | :---: | :--- | :--- | :---: |
| `public.profiles` | `Users can view their own profile` | `SELECT` | `{public}` | `(auth.uid() = id)` | `null` | **[Warning]** (1) |
| `public.profiles` | `Users can insert their own profile` | `INSERT` | `{public}` | `null` | `(auth.uid() = id)` | **[Warning]** (1) |
| `public.profiles` | `Users can update their own profile` | `UPDATE` | `{public}` | `(auth.uid() = id)` | `(auth.uid() = id)` | **[Warning]** (1) |
| `public.medical_reports` | `Users can view their own reports` | `SELECT` | `{public}` | `(auth.uid() = user_id)` | `null` | **[Warning]** (1) |
| `public.medical_reports` | `Users can insert their own reports` | `INSERT` | `{public}` | `null` | `(auth.uid() = user_id)` | **[Warning]** (1) |
| `public.medical_reports` | `Users can update their own reports` | `UPDATE` | `{public}` | `(auth.uid() = user_id)` | `(auth.uid() = user_id)` | **[Warning]** (1) |
| `public.medical_reports` | `Users can delete their own reports` | `DELETE` | `{public}` | `(auth.uid() = user_id)` | `null` | **[Warning]** (1) |
| `public.test_parameters` | `Anyone authenticated can view test parameters` | `SELECT` | `{authenticated}` | `true` | `null` | **[Verified]** |
| `public.test_results` | `Users can view/insert/update/delete their own test results` (4 policies) | `SELECT/INSERT/UPDATE/DELETE` | `{public}` | `(auth.uid() = user_id)` | `(auth.uid() = user_id)` | **[Warning]** (1) |
| `public.vaccine_records` | `Users can view/insert/update/delete their own vaccines` (4 policies) | `SELECT/INSERT/UPDATE/DELETE` | `{public}` | `(auth.uid() = user_id)` | `(auth.uid() = user_id)` | **[Warning]** (1) |
| `public.reminders` | `Users can view/insert/update/delete their own reminders` (4 policies) | `SELECT/INSERT/UPDATE/DELETE` | `{public}` | `(auth.uid() = user_id)` | `(auth.uid() = user_id)` | **[Warning]** (1) |
| `public.notifications` | `Users can view/update/delete their own notifications` (3 policies) | `SELECT/UPDATE/DELETE` | `{public}` | `(auth.uid() = user_id)` | `(auth.uid() = user_id)` | **[Warning]** (1) |
| `public.share_links` | `Users can view/insert/update/delete their own share links` (4 policies) | `SELECT/INSERT/UPDATE/DELETE` | `{public}` | `(auth.uid() = user_id)` | `(auth.uid() = user_id)` | **[Warning]** (1) |
| `public.share_link_reports` | `Users can view/insert/delete their own share link report mappings` (3 policies) | `SELECT/INSERT/DELETE` | `{public}` | `EXISTS (... sl.user_id = auth.uid())` | `EXISTS (... sl.user_id = auth.uid())` | **[Warning]** (1) |
| `public.share_access_attempts` | `Service role can manage share access attempts` | `ALL` | `{service_role}` | `true` | `true` | **[Verified]** |
| `storage.objects` | `Patients can view their own medical report files` | `SELECT` | `{authenticated}` | `((bucket_id = 'medical-reports') AND ((storage.foldername(name))[1] = (auth.uid())::text))` | `null` | **[Verified]** |
| `storage.objects` | `Patients can upload their own medical report files` | `INSERT` | `{authenticated}` | `null` | `((bucket_id = 'medical-reports') AND ((storage.foldername(name))[1] = (auth.uid())::text))` | **[Verified]** (2) |
| `storage.objects` | `Patients can update their own medical report files` | `UPDATE` | `{authenticated}` | `((bucket_id = 'medical-reports') AND ((storage.foldername(name))[1] = (auth.uid())::text))` | `null` | **[Verified]** (2) |
| `storage.objects` | `Patients can delete their own medical report files` | `DELETE` | `{authenticated}` | `((bucket_id = 'medical-reports') AND ((storage.foldername(name))[1] = (auth.uid())::text))` | `null` | **[Verified]** (2) |

*(Notes: (1) Flagged as **[Warning]** for using un-wrapped `auth.uid()` (`0003_auth_rls_initplan`) and omitting `TO authenticated`, though `anon` still sees zero rows because `auth.uid()` evaluates `NULL`. (2) Currently allows owner full control of `{user_id}/*`; pending `20261122000000` restricts `{patient_id}/prescriptions/*` from patient write/delete to enforce prescription immutability.)*

### 6.2 Table Privilege Grants (`role_table_grants`) & Doctor-Patient Coverage
- **Baseline Grant Breadth:** All 10 existing `public` tables carry broad PostgreSQL grants (`SELECT, INSERT, UPDATE, DELETE, REFERENCES, TRIGGER, TRUNCATE`) to `anon`, `authenticated`, and `service_role`. Because RLS is enabled on all 10 tables, `anon` and cross-user reads fail at row level (`test_parameters` intentionally allows authenticated read-only). — **[Warning]**
- **Security Checks on Specific Scopes:**
  - Patient record ownership isolation: **Enforced** via `auth.uid() = user_id` / `id` and `storage.foldername` — **[Verified]**
  - Anonymous access restrictions: **Enforced** by RLS (`auth.uid()` is `NULL`) — **[Verified]**
  - Doctor-patient authorization, unverified doctor lockout, revoked connections, prescription immutability, test referrals, doctor medical report reads, and role self-escalation protection (`profiles.role` trigger): **Verified only locally in `@electric-sql/pglite` (`10/10` passing); NOT present in remote database yet.** — **[Not verified]** remotely / **[Critical]** missing DB objects.

---

## 7. Database Functions & Triggers

### 7.1 Functions (`public` & `private`)
- `public.handle_new_user()` — `SECURITY DEFINER`, `args: ""`, **`proconfig: null` (mutable `search_path`)** — **[Warning]**
  - `routine_privileges`: `EXECUTE` granted to `PUBLIC`, `anon`, `authenticated`, `postgres`, `service_role`. — **[Warning]**
  - Body inserts `(id, full_name, username, created_at, updated_at)` into `public.profiles ON CONFLICT (id) DO NOTHING`.
- `private.*` functions: **0 functions exist remotely.** — **[Critical]** (Not deployed yet)

### 7.2 Triggers (`auth`, `storage`, `public`)
- `auth.users` -> `on_auth_user_created`: `AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user()`. — **[Verified]**
- `storage.buckets` (9 Supabase internal lifecycle/control triggers) & `storage.objects` (`protect_objects_delete`, `update_objects_updated_at`): standard managed storage triggers. — **[Verified]**
- `public.*` triggers: **0 triggers exist.** — **[Verified]** (Matches baseline)
- **Conflict Assessment with `20261122000000_doctor_patient_workflow.sql`:** **No conflicts.** The pending migration uses `CREATE OR REPLACE FUNCTION public.handle_new_user()` to add `SET search_path = ''`, qualify `public.profiles`, enforce `'patient'` role on signup, and `REVOKE ALL ... FROM PUBLIC, anon, authenticated`, keeping `on_auth_user_created` intact without dropping/recreating the trigger on `auth.users`. All new helper/trigger functions live in isolated `private` (plus `service_role`-only `public.find_patient_id_by_email`). — **[Verified]**

---

## 8. Storage Investigation (`medical-reports`)

- **Bucket Status:** `id = 'medical-reports'`, `public = false`, `type = STANDARD`, `versioning_status = DISABLED`. — **[Verified]**
- **Bucket File-Size Limit:** `10,485,760` bytes (`10 MB`; global storage limit `52,428,800` / `50 MB`). — **[Verified]**
- **Allowed MIME Types:** `application/pdf`, `image/jpeg`, `image/png`, `image/jpg`. — **[Verified]**
- **File Count & Aggregate Usage (`storage.objects`):** **`1` file**, **`2,218,157` bytes** (~`2.12 MB`). — **[Verified]**
- **Existing Folder Convention:** `path_depths = [3]` (`{user_id}/{record_id}/{filename}`), `has_prescriptions_prefix = false`. — **[Verified]**
- **Prescription Compatibility Assessment:** The existing `medical-reports` private bucket directly supports `{patient_id}/prescriptions/{doctor_id}/{rx_id}/{filename}` and `{doctor_id}/profile/{filename}` without adding new buckets or breaking the existing 3-segment patient file. However, the existing 4 `storage.objects` RLS policies do **not** yet allow connected doctors to read/upload prescriptions or block patients from modifying `{patient_id}/prescriptions/*` until `20261122000000_doctor_patient_workflow.sql` is applied. — **[Warning]** / **[Critical]** for live Doctor-Patient use.

---

## 9–12. Supabase Advisor Comparison (`get_advisors`)

No DDL changes were made since the prior audit, so advisor counts match the previous MCP baseline cleanly:

| Category | Lint Name & Level | Finding Summary & Trend vs Previous Audit | Classification | Remediation Link |
| :--- | :--- | :--- | :---: | :--- |
| **Security** | `0011_function_search_path_mutable` (`WARN`) | **Existing (Unchanged):** `public.handle_new_user` lacks `SET search_path`. Addressed in pending `20261122000000`. | **[Warning]** | [Lint 0011](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable) |
| **Security** | `0028_anon_security_definer_function_executable` (`WARN`) | **Existing (Unchanged):** `public.handle_new_user()` executable by `anon`. Addressed in pending `20261122000000`. | **[Warning]** | [Lint 0028](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable) |
| **Security** | `0029_authenticated_security_definer_function_executable` (`WARN`) | **Existing (Unchanged):** `public.handle_new_user()` executable by `authenticated`. Addressed in pending `20261122000000`. | **[Warning]** | [Lint 0029](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable) |
| **Security** | `auth_leaked_password_protection` (`WARN`) | **Existing (Unchanged):** HaveIBeenPwned password leak check disabled in Auth settings. Requires Dashboard toggle. | **[Warning]** | [Password Security](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection) |
| **Performance** | `0003_auth_rls_initplan` (`WARN`, 29 policies) | **Existing (Unchanged):** Baseline RLS policies evaluate `auth.uid()` per row instead of `(select auth.uid())`. All new policies in `20261122000000` already use `(SELECT ...)`. | **[Warning]** | [Lint 0003](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan) |
| **Performance** | `0001_unindexed_foreign_keys` (`INFO`, 3 FKs) | **Existing (Unchanged):** `reminders_linked_report_id_fkey`, `reminders_linked_vaccine_id_fkey`, `share_link_reports_report_id_fkey`. All FKs in `20261122000000` now have covering indexes. | **[Warning]** | [Lint 0001](https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys) |
| **Performance** | `0005_unused_index` (`INFO`, 4 indexes) | **Existing (Unchanged):** `idx_test_results_report`, `idx_share_links_token`, `idx_share_link_reports_link`, `idx_share_attempts_token_time` (0-row tables). | **[Warning]** | [Lint 0005](https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index) |
| **Health** | None (`[]`) | **0 findings (Unchanged)** | **[Verified]** | — |

- **New warnings:** None (`0`).
- **Resolved warnings:** None (`0`, since production remains read-only and unmodified).

---

## 13. Local-Versus-Remote Implementation Comparison

| Area | Local Workspace Status | Remote Production (`qqbmenzwhbdzliuzdbqk`) Status | Classification |
| :--- | :--- | :--- | :---: |
| **Frontend Config (`src/config/env.js`, `.env.local`, `.env.vercel`)** | Points to `https://qqbmenzwhbdzliuzdbqk.supabase.co` with publishable/anon key | Matches target project | **[Verified]** |
| **Serverless Backend Config (`api/_lib/supabaseServer.js`, `.env`, `.env.vercel`)** | Points to `qqbmenzwhbdzliuzdbqk` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`); falls back to `VITE_SUPABASE_PUBLISHABLE_KEY` if `SUPABASE_ANON_KEY` unset | **`ADMIN_VERIFICATION_SECRET` is absent** across `.env`, `.env.local`, `.env.vercel` (needed for secret-header admin verification) | **[Warning]** |
| **Migration Script (`scripts/apply-migration.js`)** | Hardened: requires explicit `SUPABASE_PROJECT_REF` and refuses `qqbmenzwhbdzliuzdbqk` without `--allow-production`; writes `schema_migrations` record | Protected against accidental overwrite | **[Verified]** |
| **Core Patient Functionality (`profiles`, `medical_reports`, `vaccines`, `share_links`, `notifications`)** | Local code compatible with baseline; `reportsService.js` normalizes legacy category/OCR values client-side before insert | Fully operational on remote DB (`medical_reports` direct raw strings outside narrow CHECK still require `20261122000000`) | **[Verified]** |
| **Doctor-Patient Functionality (`doctor_profiles`, connections, prescriptions, referrals, review notes, audit logs, role column, notification metadata)** | Implemented in React UI, `/api/*`, and `20261122000000_doctor_patient_workflow.sql`; verified `85/85` tests locally (`@electric-sql/pglite`) | **Missing on remote DB.** Any live deployment of the new React/API code before applying `20261122000000` will fail on missing tables/columns | **[Critical]** |

---

## 14. Outstanding Risks Summary

1. **[Critical] Schema / App Skew Risk:** Local application code depends on `20261122000000_doctor_patient_workflow.sql`, which has **not** been applied to `qqbmenzwhbdzliuzdbqk`.
2. **[Critical] No Automated Backup Verified Before Migration:** `supabase.exe` lacks access token, Docker daemon is offline locally, `PGTools\pg_dump.exe` fails on missing DLLs, and direct Postgres IPv6 host is unreachable via local IPv4 DNS—so an off-site/Dashboard backup must be confirmed before running any remote migration.
3. **[Warning] Missing `ADMIN_VERIFICATION_SECRET` & Vercel CLI Auth:** `.env`, `.env.local`, and `.env.vercel` lack `ADMIN_VERIFICATION_SECRET`; Vercel CLI has no local session cached.
4. **[Warning] Baseline Migration Untracked (`0` rows in `schema_migrations`):** Re-running `20261030000000` would error on existing policies; history must be repaired by registering `20261030000000` first.
5. **[Warning] 2 Orphaned `auth.users` Accounts:** `6` auth users vs `4` `profiles` rows (`auth_without_profile = 2`).
6. **[Warning] Existing Baseline Advisories:** `handle_new_user()` security warnings (`0011`, `0028`, `0029`), `auth_leaked_password_protection`, broad `anon` table privileges on the original 10 tables, and baseline `0003` / `0001` performance notices.
7. **[Not verified] Live Remote Doctor-Patient Auth/Storage Flows:** Remote Auth JWT + Vercel serverless execution against live `qqbmenzwhbdzliuzdbqk` cannot be tested until migration & deployment are authorized and completed.

---

## 15. Recommended Next Steps (In Safe Execution Order)

1. **Establish a Verified Backup of `qqbmenzwhbdzliuzdbqk`** via Supabase Dashboard Backups or `supabase db dump` (with Docker running + Pooler connection string + `SUPABASE_ACCESS_TOKEN`).
2. **Reconcile Baseline Migration History (Without Re-Running Baseline DDL):**
   Record version `'20261030000000'` (`create_labreporthub_schema`) in `supabase_migrations.schema_migrations` cleanly.
3. **Apply [`20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql)** via Supabase MCP `apply_migration` and immediately re-run `list_tables`, `list_migrations`, `pg_policies`, `pg_proc`, and `get_advisors` (`security`, `performance`, `health`) to verify `handle_new_user` warnings (`0011`, `0028`, `0029`) clear cleanly.
4. **Enable Auth Leaked Password Protection** in Supabase Dashboard (`qqbmenzwhbdzliuzdbqk`).
5. **Add `ADMIN_VERIFICATION_SECRET` (and `SUPABASE_ANON_KEY`)** to Vercel Production Environment Variables and deploy via authenticated Vercel/GitHub integration, then run controlled synthetic smoke tests while keeping existing patient records untouched.
