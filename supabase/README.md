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
3. Create a new query, paste the contents of:
   `supabase/migrations/20261030000000_create_labreporthub_schema.sql`
4. Click **Run**. This creates all tables, check constraints, indexes, RLS policies, the auth signup trigger, and storage policies in a single transaction.

---

## 2. Table Architecture & Relationships

| Table Name | Owner Key | Relationships & Constraints |
| :--- | :--- | :--- |
| `profiles` | `id` (references `auth.users.id`) | 1:1 with Auth user; stores full name, blood group, height (cm), weight (kg), timezone. |
| `medical_reports` | `user_id` | Stores report metadata (test name, date, category, center), notes, and private storage file pointer. |
| `test_parameters` | N/A (shared) | Curated catalog of standard test parameter names and standard units. Read-only for authenticated users. |
| `test_results` | `user_id` | Granular test metrics (parameter name, value, unit, reference range, verified status). Foreign key to `medical_reports.id` (CASCADE). |
| `vaccine_records` | `user_id` | Immunization history, dose sequence, date given, next due date, status, and attachment path. |
| `reminders` | `user_id` | Test repeat and vaccine booster schedules with SRS lead-times (Same day, 1 day, 3 days, 1 week, 1 month). |
| `notifications` | `user_id` | In-app alerts for report uploads, due reminders, and sharing links. Features idempotency deduplication. |
| `share_links` | `user_id` | High-entropy SHA-256 token hash, optional hashed PIN, recipient name, and expiration timestamp. |
| `share_link_reports` | via `share_link_id` | Strict M:N mapping ensuring doctor shares expose only explicitly selected reports. |
| `share_access_attempts`| N/A (service role) | Persistent rate-limiting ledger for PIN verification attempts. |

---

## 3. Storage Bucket: `medical-reports`

- **Access Level**: Strictly **Private** (`public = false`).
- **Path Pattern**: `{user_id}/{record_id}/{random-file-name}`
- **Max File Size**: 10 MB (`10485760` bytes)
- **Allowed MIME Types**: `application/pdf`, `image/jpeg`, `image/png`, `image/jpg`
- **File Retrieval**: Via short-lived signed URLs generated on-demand. Never exposed as public static URLs.

---

## 4. Row Level Security (RLS) Verification

Every table enforcing patient data has RLS enabled. Testing RLS ensures:
1. User A cannot read or mutate User B's reports, results, vaccines, reminders, or notifications.
2. The public doctor view (`/share/:token`) does not use broad anonymous permissions. It verifies the token hash and optional PIN through the `/api/share/verify` serverless function and receives short-lived signed URLs for only the selected reports.

