# LabReportHub — Medical Test Report Management and Comparison System

[![Node.js](https://img.shields.io/badge/Node.js-v24+-339933?logo=node.js)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18.3-61DAFB?logo=react)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6.0-646CFF?logo=vite)](https://vitejs.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-Ready-3ECF8E?logo=supabase)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-black?logo=vercel)](https://vercel.com/)
[![Tests](https://img.shields.io/badge/Unit%20Tests-23%2F23%20Passing-brightgreen)]()

> **Authoritative Specification:** Guided by `LabReportHub_Consolidated_SRS.pdf` and principles of ISO/IEC/IEEE 29148:2018.

---

## 1. Project Purpose & Clinical Boundary Notice

**LabReportHub** is a patient-centered medical record management, longitudinal tracking, and doctor sharing system. It enables patients to securely store, organize, verify, compare, and share laboratory test reports and vaccination records from disparate diagnostic centers and hospitals.

> [!IMPORTANT]
> **Strict Non-Diagnostic System Boundary:**  
> LabReportHub is a personal medical record management and historical comparison tool. **It is NOT a medical diagnostic system.** The application assists patients and doctors in understanding report history and longitudinal variance over time without generating automated diagnoses, clinical predictions, or treatment recommendations.

---

## 2. Technology Stack & Architecture

```
[ Client Browser (React 18 + Vite SPA) ]
   ├── Responsive Viewport: Desktop Sidebar / Mobile Drawer (down to 360px)
   ├── Non-Diagnostic Safety Guardrails (Global + View-level)
   ├── Provider-Independent OCR Abstraction (Demo Provider + Manual Entry)
   ├── Supabase Client SDK (Row Level Security enforced)
   └── Graceful No-Credentials / Explicit Demo Mode Handling
         │
         ├── REST / Auth / Storage (Supabase Public Gateway)
         │     ├── Supabase Auth (JWT, Password Reset, Session Restore)
         │     ├── PostgreSQL 15+ (10 patient-scoped tables with RLS)
         │     └── Private Storage Bucket ('medical-reports' with signed URLs)
         │
         └── Privileged Server Operations (Vercel Serverless Functions /api/*)
               ├── /api/share/verify (Token SHA-256 + PIN check + Persistent Rate Limiting)
               ├── /api/user/delete-account (Cascade wipe of rows + storage objects)
               └── /api/cron/reminders (Idempotent reminder processing with CRON_SECRET)
```

- **Frontend:** React 18, Vite 6, React Router v6, Lucide Icons.
- **Backend / Database:** Supabase (Auth, PostgreSQL 15+, Private Object Storage).
- **Serverless API:** Vercel Node Serverless Functions (`/api/*`).
- **Styling:** Design token architecture (`--black`, `--charcoal`, `--warm-white`, `--orange`, `--green`).
- **Testing:** Node.js native test runner (`node --test`).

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
# Runs 23 comprehensive unit tests across math, dates, crypto, and OCR abstractions
npm test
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
| `VITE_DEMO_MODE` | Frontend (`VITE_*`) | `false` by default. When `true` and credentials missing, enables demo vault. |
| `SUPABASE_URL` | Server-Only (`/api/*`) | Supabase Project URL for Vercel Serverless Functions. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-Only (`/api/*`) | **Privileged Secret** (bypasses RLS). **NEVER expose to browser**. |
| `APP_URL` | Server-Only (`/api/*`) | Base domain URL (e.g. `https://labreporthub.vercel.app`). |
| `CRON_SECRET` | Server-Only (`/api/*`) | Bearer secret protecting `/api/cron/reminders`. |

> [!NOTE]
> **No-Credentials Safe Startup:** If Supabase credentials are not supplied, the application loads safely without throwing runtime crashes, offering a clear configuration guide and an interactive Demo Mode with synthetic test data.

---

## 5. Supabase Database & Private Storage Setup

### Step 1: Execute Database Migration
1. Navigate to your **Supabase Dashboard** -> **SQL Editor**.
2. Run the migration file:
   [`supabase/migrations/20261030000000_create_labreporthub_schema.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261030000000_create_labreporthub_schema.sql)
3. This creates:
   - 10 structured tables (`profiles`, `medical_reports`, `test_parameters`, `test_results`, `vaccine_records`, `reminders`, `notifications`, `share_links`, `share_link_reports`, `share_access_attempts`).
   - Row Level Security (RLS) policies on all tables.
   - User signup trigger creating initial profile rows automatically.
   - Private storage bucket `medical-reports` (max 10 MB, allowed types: PDF, JPG, PNG) and object access policies.

### Step 2: Storage Bucket Verification
- Verify `medical-reports` is **Private** (`public = false`).
- Folders are scoped per authenticated user: `{user_id}/{record_id}/{filename}`.
- Documents are viewed and downloaded strictly via short-lived signed URLs (`getSignedUrl`).

---

## 6. Vercel Deployment Guide

### Deploying via Vercel CLI or Web Dashboard:
1. Connect the GitHub repository to **Vercel**.
2. **Framework Preset:** Vite
3. **Build Command:** `npm run build`
4. **Output Directory:** `dist`
5. Configure Environment Variables in the Vercel Project Settings:
   - For **Production** and **Preview** environments:
     - `VITE_SUPABASE_URL`
     - `VITE_SUPABASE_PUBLISHABLE_KEY`
     - `SUPABASE_URL`
     - `SUPABASE_SERVICE_ROLE_KEY`
     - `APP_URL` (e.g. `https://your-deployment.vercel.app`)
     - `CRON_SECRET`
6. `vercel.json` automatically routes client SPA requests to `/index.html` and serverless API endpoints to `/api/*`.

---

## 7. Automated Test Suite Summary

Run `npm test` to verify:

| Suite | Tests | Status | Key Verifications |
| :--- | :---: | :---: | :--- |
| `mathUtils.test.js` | 7 | PASS | Zero baseline safety (no division by zero), percentage shifts, unit compatibility checks, non-numeric parsing. |
| `dateUtils.test.js` | 6 | PASS | Date-only parsing (no UTC shift), non-future check, next due date ordering, SRS lead times ('Same day', '1 day', '3 days', '1 week', '1 month'). |
| `cryptoUtils.test.js` | 3 | PASS | 24-byte cryptographic token entropy, standard 64-char SHA-256 hex digest, PIN hashing. |
| `shareSecurity.test.js`| 3 | PASS | Token hashing uniqueness, PIN hash verification, link expiration boundaries. |
| `ocrProvider.test.js` | 4 | PASS | Provider abstraction contract, deterministic CBC and Lipid extraction, explicit simulated flag. |
| **Total** | **23** | **PASS** | **All 23 tests pass cleanly.** |

