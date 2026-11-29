# LabReportHub — Medical Test Report Management and Comparison System

[![Node.js](https://img.shields.io/badge/Node.js-v24+-339933?logo=node.js)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.4-646CFF?logo=vite)](https://vitejs.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Ready-3ECF8E?logo=supabase)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)](https://vercel.com/)
[![Tests](https://img.shields.io/badge/Tests-Unit%20%2B%20RLS%20%2B%20E2E-brightgreen)]()

> **Authoritative Specification:** Guided by `LabReportHub_Consolidated_SRS.pdf`, [`docs/DOCTOR_PATIENT_WORKFLOW.md`](file:///f:/Code/LabReportHub/docs/DOCTOR_PATIENT_WORKFLOW.md), [`docs/DIAGNOSTIC_CENTER_WORKFLOW.md`](file:///f:/Code/LabReportHub/docs/DIAGNOSTIC_CENTER_WORKFLOW.md), and principles of ISO/IEC/IEEE 29148:2018.

---

## 1. Project Purpose & Clinical Boundary Notice

**LabReportHub** is a patient-centered medical record management, longitudinal tracking, and authorized doctor-patient collaboration system. It enables patients to securely store, OCR-verify, compare, and share laboratory test reports and vaccination records, while allowing verified physicians to manage explicit patient connections, review authorized medical history, upload prescriptions, and order/review diagnostic test referrals.

> [!IMPORTANT]
> **Strict Non-Diagnostic System Boundary:**  
> LabReportHub is a personal medical record management and clinical collaboration tool. **It is NOT a medical diagnostic system.** The application assists patients and doctors in organizing report history, test referrals, and longitudinal variance over time without generating automated diagnoses, clinical predictions, or treatment recommendations.

---

## 2. Technology Stack & Architecture

```
[ Client Browser (React 18 + Vite SPA) ]
   ├── Role-Aware Portals: Patient Workspace, Doctor Workspace (/doctor/*), Diagnostic Center Workspace (/diagnostic-center/*), Admin Portal (/admin/*)
   ├── Responsive Viewport: Desktop Sidebar / Mobile Drawer (320px–1920px audited)
   ├── Client-Side Private OCR: Tesseract.js WebAssembly + Mozilla PDF.js (0 external API uploads)
   ├── Supabase Client SDK (Row Level Security enforced)
   └── Strict Anti-Mock Policy (zero mock doctors, fake centers/patients, or demo fallbacks)
         │
         ├── REST / Auth / Storage (Supabase Public Gateway)
         │     ├── Supabase Auth (JWT, Password Reset, Email Verification, Forced Admin Password Change, Session Restore)
         │     ├── PostgreSQL 15+ (22 tables across patient records, doctor-patient, diagnostic center & admin workflows with RLS & Triggers)
         │     └── Private Storage Bucket ('medical-reports' with server-authorized signed URLs)
         │
         └── Privileged Server Operations (Vercel Serverless Functions /api/* — 11 Functions)
               ├── /api/doctor (Practitioner registration, overview, scoped chart view, profile updates)
               ├── /api/diagnostic-center (Diagnostic center registration, directory, walk-in patients, catalog)
               ├── /api/diagnostic-orders (Referrals acceptance, billing orders, atomic payments, verified report publishing)
               ├── /api/admin/platform (Admin dashboard, user CRUD/roles/status/delete, password change, payment adjustments, & rewritten /api/admin/doctors verification)
               ├── /api/connections (Method A anti-enumeration invite, Method B DR-code lookup, consent, revoke)
               ├── /api/prescriptions (Active-connection verified immutable prescription uploads & listings)
               ├── /api/referrals (Single/grouped referrals, Scenario A/B center selection, attaching reports, review completion)
               ├── /api/files/signed-url (180s authorized signed URLs for reports, diagnostic reports, prescriptions, vaccines, avatars)
               ├── /api/share/verify (Token SHA-256 + PIN check + Persistent Rate Limiting)
               ├── /api/user/delete-account (Cascade wipe of rows + recursive storage folders)
               └── /api/cron/reminders (Idempotent reminder processing with CRON_SECRET)
```

- **Frontend:** React 18, Vite 6, React Router v6, Framer Motion, Lucide Icons, Tesseract.js, PDF.js.
- **Backend / Database:** Supabase (Auth, PostgreSQL 15+, Private Object Storage).
- **Serverless API:** Vercel Node Serverless Functions (`/api/*`, mirrored locally in `vite dev`).
- **Styling:** Design token architecture (`--black`, `--charcoal`, `--warm-white`, `--accent-warm`, `--cream`).
- **Testing:** Node.js native test runner (`node --test`), `@electric-sql/pglite` real PostgreSQL RLS runner, and Puppeteer Chromium E2E suites.

---

## 3. Local Development & Quick Start

### Prerequisites
- Node.js v18+ (Node v20 or v24 recommended)
- npm v9+

### Installation & Run
```bash
# 1. Clone repository and navigate to workspace
cd LabReportHub

# 2. Install dependencies
npm install

# 3. Start local development server (runs on port 5188)
npm run dev

# 4. Open in browser
# http://localhost:5188
```

### Running Automated Tests
```bash
# Ensure Vite dev server is running on port 5188 for E2E suites, then run:
npm test
```

### Operator Doctor Verification CLI
```bash
node scripts/verify-doctor.js --list pending_verification
node scripts/verify-doctor.js --approve <doctor-user-uuid> --notes "Credentials verified"
```

### Production Build
```bash
# Compiles minified, chunked static assets into dist/
npm run build

# Preview production build locally
npm run preview
```

---

## 4. Environment Variables Configuration

Create a `.env.local` file in the project root by copying `.env.example`:

```bash
cp .env.example .env.local
```

### Configuration Keys:

| Variable Name | Environment | Description |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Frontend (`VITE_*`) | Supabase Project URL (`https://xyz.supabase.co`). |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Frontend (`VITE_*`) | Supabase Publishable / Anon Key (safe for browser with RLS). |
| `VITE_SUPABASE_ANON_KEY` | Frontend (`VITE_*`) | Optional alias for Supabase Anon Key. |
| `SUPABASE_URL` | Server-Only (`/api/*`) | Supabase Project URL for Vercel Serverless Functions. |
| `SUPABASE_ANON_KEY` | Server-Only (`/api/*`) | Supabase Anon/Publishable Key for server-mediated Auth signups. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-Only (`/api/*`) | **Privileged Secret** (bypasses RLS). **NEVER expose to browser**. |
| `ADMIN_VERIFICATION_SECRET` | Server-Only (`/api/*`) | Operator secret authorizing `/api/admin/doctors` verification actions. |
| `APP_URL` | Server-Only (`/api/*`) | Base domain URL (e.g. `https://labreporthub.vercel.app`). |
| `CRON_SECRET` | Server-Only (`/api/*`) | Bearer secret protecting `/api/cron/reminders`. |

---

## 5. Supabase Database & Private Storage Setup

### Step 1: Execute Database Migrations
1. Navigate to your **Supabase Dashboard** -> **SQL Editor** (or use `supabase db push`).
2. Run all migration files in order:
   1. [`supabase/migrations/20261030000000_create_labreporthub_schema.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261030000000_create_labreporthub_schema.sql) — 10 base patient tables, triggers, RLS policies, and `medical-reports` private bucket.
   2. [`supabase/migrations/20261122000000_doctor_patient_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261122000000_doctor_patient_workflow.sql) — Role governance, doctor verification, patient-authorized connections, prescriptions, test referrals, review notes, audit logs, and storage hardening.
   3. [`supabase/migrations/20261129000000_diagnostic_center_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261129000000_diagnostic_center_workflow.sql) — Diagnostic center role, verification governance, patient directory/walk-in onboarding, test catalog, billing orders, immutable payment ledger, full-payment report gates, and private diagnostic storage policies.
   4. [`supabase/migrations/20261130000000_admin_system_and_security.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261130000000_admin_system_and_security.sql) — Admin system governance (`account_status`, `must_change_password`, last active admin lock), non-recursive admin RLS, immutable payment adjustment/reversal RPC, and `storage.objects` admin access policies.
3. For initial administrator setup and live verification scripts:
   - Bootstrap initial admin idempotently: `node scripts/bootstrap-admin.js --email <admin-email>` (requires initial temporary password confirmation / environment variable).
   - For full role workflows and verification procedures, see [`docs/DOCTOR_PATIENT_WORKFLOW.md`](file:///f:/Code/LabReportHub/docs/DOCTOR_PATIENT_WORKFLOW.md) and [`docs/DIAGNOSTIC_CENTER_WORKFLOW.md`](file:///f:/Code/LabReportHub/docs/DIAGNOSTIC_CENTER_WORKFLOW.md).

### Step 2: Storage Bucket Verification
- Verify `medical-reports` is **Private** (`public = false`).
- Folders are strictly scoped per owner (`{user_id}/{record_id}/{filename}`, `{patient_id}/prescriptions/{doctor_id}/{rx_id}/{filename}`, `{patient_id}/diagnostic/{center_id}/{order_id}/{filename}`, `{doctor_id}/profile/{filename}`).
- Documents are viewed and downloaded strictly via short-lived signed URLs issued by server-verified handlers (`/api/files/signed-url`, `/api/share/verify`).

---

## 6. Vercel Deployment Guide

### Deploying via Vercel CLI or Web Dashboard:
1. Connect the GitHub repository to **Vercel**.
2. **Framework Preset:** Vite
3. **Build Command:** `npm run build`
4. **Output Directory:** `dist`
5. Configure Environment Variables in Vercel Project Settings (**Production** & **Preview**):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_VERIFICATION_SECRET`
   - `APP_URL` (e.g. `https://your-deployment.vercel.app`)
   - `CRON_SECRET`
6. `vercel.json` routes SPA pages to `/index.html` and Vercel serverless functions to `/api/*`.

---

## 7. Automated Test Suites

Run `npm test` (with local Vite dev server on port `5188` for browser E2E suites) to execute all suites in `tests/`:

- `rlsSecurity.test.js` — Real PostgreSQL (`@electric-sql/pglite`) migration idempotency, anti-escalation triggers, anonymous isolation, patient isolation, pending/suspended doctor & diagnostic center denial, anti-enumeration RPC restrictions, connection workflow, atomic payment ledger & immutability, full-payment hard-lock enforcement, storage isolation, and immediate revocation.
- `doctorWorkflow.test.js` — Doctor (`DR-`) and Diagnostic Center (`DC-`) code generation, public info sanitization, timing-safe secret comparison, file extension/MIME/magic-byte validation, and Patient/Doctor/Center/Admin API fail-closed auth/method guards.
- `responsiveViewports.e2e.test.js` — Headless Chromium audit of all 35 patient, doctor-care, doctor workspace, diagnostic center workspace, and admin routes across 320px–1920px viewports.
- `ocrBrowser.e2e.test.js`, `ocrValidation.test.js`, `medicalReportParser.test.js` — Real in-browser WebAssembly OCR (`tesseract.js` + `pdfjs-dist`) and candidate parsing verification with zero external uploads.
- `noDemoReferences.test.js`, `authWorkflow.test.js`, `configValidation.test.js`, `cryptoUtils.test.js`, `csvExport.test.js`, `dataExport.test.js`, `dateUtils.test.js`, `mathUtils.test.js`, `shareSecurity.test.js`.

