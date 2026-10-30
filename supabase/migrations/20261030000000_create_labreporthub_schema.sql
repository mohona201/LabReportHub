-- ==============================================================================
-- LabReportHub — Complete Production Database Schema & Security Migration
-- Version: 20261030000000
-- Target: Supabase / PostgreSQL 15+
-- ==============================================================================

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ------------------------------------------------------------------------------
-- 1. PROFILES TABLE (Tied 1:1 to auth.users)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  blood_group TEXT CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  height_cm NUMERIC CHECK (height_cm IS NULL OR (height_cm >= 30 AND height_cm <= 260)),
  weight_kg NUMERIC CHECK (weight_kg IS NULL OR (weight_kg >= 2 AND weight_kg <= 400)),
  timezone TEXT DEFAULT 'UTC',
  phone TEXT,
  address TEXT,
  username TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

COMMENT ON TABLE public.profiles IS 'Patient account profile and clinical vitals baseline, tied strictly to auth.users.';

-- ------------------------------------------------------------------------------
-- 2. MEDICAL REPORTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medical_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  short_name TEXT,
  category TEXT NOT NULL CHECK (category IN ('Hematology', 'Diabetes', 'Lipid', 'Renal', 'Thyroid', 'Other')),
  test_date DATE NOT NULL CHECK (test_date <= CURRENT_DATE),
  diagnostic_center TEXT NOT NULL,
  doctor TEXT,
  notes TEXT,
  file_path TEXT,
  file_type TEXT,
  file_size TEXT,
  ocr_status TEXT DEFAULT 'verified' CHECK (ocr_status IN ('pending', 'extracted', 'verified', 'manual')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medical_reports_user_date ON public.medical_reports(user_id, test_date DESC);
CREATE INDEX IF NOT EXISTS idx_medical_reports_category ON public.medical_reports(user_id, category);

COMMENT ON TABLE public.medical_reports IS 'Metadata for patient lab reports with secure pointer to private storage.';

-- ------------------------------------------------------------------------------
-- 3. TEST PARAMETERS REFERENCE CATALOGUE (Optional Standard Reference)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.test_parameters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  standard_name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  default_unit TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seed standard parameter names without clinical bias
INSERT INTO public.test_parameters (standard_name, category, default_unit)
VALUES
  ('Hemoglobin', 'Hematology', 'g/dL'),
  ('WBC Count', 'Hematology', '/µL'),
  ('Platelet Count', 'Hematology', '/µL'),
  ('RBC Count', 'Hematology', 'million/µL'),
  ('Hematocrit (PCV)', 'Hematology', '%'),
  ('MCV', 'Hematology', 'fL'),
  ('MCH', 'Hematology', 'pg'),
  ('Total Cholesterol', 'Lipid', 'mg/dL'),
  ('Triglycerides', 'Lipid', 'mg/dL'),
  ('HDL Cholesterol', 'Lipid', 'mg/dL'),
  ('LDL Cholesterol', 'Lipid', 'mg/dL'),
  ('Fasting Blood Glucose', 'Diabetes', 'mg/dL'),
  ('HbA1c', 'Diabetes', '%'),
  ('Serum Creatinine', 'Renal', 'mg/dL'),
  ('Blood Urea Nitrogen (BUN)', 'Renal', 'mg/dL'),
  ('TSH', 'Thyroid', 'µIU/mL'),
  ('Free T3', 'Thyroid', 'pg/mL'),
  ('Free T4', 'Thyroid', 'ng/dL')
ON CONFLICT (standard_name) DO NOTHING;

-- ------------------------------------------------------------------------------
-- 4. TEST RESULTS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.test_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_id UUID NOT NULL REFERENCES public.medical_reports(id) ON DELETE CASCADE,
  parameter_name TEXT NOT NULL,
  parameter_key TEXT,
  result_value TEXT NOT NULL,
  numeric_value NUMERIC,
  unit TEXT NOT NULL,
  reference_range TEXT,
  reference_min NUMERIC,
  reference_max NUMERIC,
  status TEXT CHECK (status IN ('Normal', 'Low', 'High', 'Borderline', 'Insufficient', 'Abnormal', 'Pending', 'Verified')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_test_results_report ON public.test_results(report_id);
CREATE INDEX IF NOT EXISTS idx_test_results_user_param ON public.test_results(user_id, parameter_name);

COMMENT ON TABLE public.test_results IS 'Granular clinical test parameters and values extracted or entered for a medical report.';

-- ------------------------------------------------------------------------------
-- 5. VACCINE RECORDS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.vaccine_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  vaccine_name TEXT NOT NULL,
  dose_label TEXT NOT NULL,
  date_given DATE NOT NULL CHECK (date_given <= CURRENT_DATE),
  next_due_date DATE CHECK (next_due_date IS NULL OR next_due_date > date_given),
  provider_center TEXT,
  notes TEXT,
  attachment_path TEXT,
  status TEXT NOT NULL DEFAULT 'Completed' CHECK (status IN ('Completed', 'Upcoming', 'Reminder Set')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_vaccine_records_user_date ON public.vaccine_records(user_id, date_given DESC);

COMMENT ON TABLE public.vaccine_records IS 'Immunization history, dose sequences, and vaccine card attachments.';

-- ------------------------------------------------------------------------------
-- 6. REMINDERS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('test', 'vaccine')),
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  description TEXT,
  due_date DATE NOT NULL,
  reminder_time TEXT DEFAULT '09:00 AM',
  advance_notice TEXT NOT NULL CHECK (advance_notice IN ('Same day', '1 day', '3 days', '1 week', '1 month')),
  linked_report_id UUID REFERENCES public.medical_reports(id) ON DELETE SET NULL,
  linked_vaccine_id UUID REFERENCES public.vaccine_records(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'completed', 'cancelled')),
  notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reminders_user_due ON public.reminders(user_id, due_date ASC);

COMMENT ON TABLE public.reminders IS 'Patient test repeat and immunization booster reminders with SRS lead-times.';

-- ------------------------------------------------------------------------------
-- 7. NOTIFICATIONS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  icon TEXT DEFAULT 'bell',
  read BOOLEAN NOT NULL DEFAULT false,
  read_at TIMESTAMPTZ,
  idempotency_key TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, read, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_notifications_idempotency ON public.notifications(user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;

COMMENT ON TABLE public.notifications IS 'In-app event notifications for report ingestion, reminders, and sharing.';

-- ------------------------------------------------------------------------------
-- 8. SHARE LINKS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.share_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  pin_hash TEXT,
  recipient_name TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_share_links_token ON public.share_links(token_hash);
CREATE INDEX IF NOT EXISTS idx_share_links_user ON public.share_links(user_id, created_at DESC);

COMMENT ON TABLE public.share_links IS 'Cryptographically hashed temporary sharing tokens and optional hashed PINs for doctor access.';

-- ------------------------------------------------------------------------------
-- 9. SHARE LINK REPORTS TABLE (Scoped to explicitly selected reports only)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.share_link_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  share_link_id UUID NOT NULL REFERENCES public.share_links(id) ON DELETE CASCADE,
  report_id UUID NOT NULL REFERENCES public.medical_reports(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(share_link_id, report_id)
);

CREATE INDEX IF NOT EXISTS idx_share_link_reports_link ON public.share_link_reports(share_link_id);

COMMENT ON TABLE public.share_link_reports IS 'M:N mapping defining exact reports exposed by a doctor share link.';

-- ------------------------------------------------------------------------------
-- 10. SHARE ACCESS ATTEMPTS TABLE (Persistent Rate Limiting)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.share_access_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT NOT NULL,
  ip_address TEXT,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  was_successful BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_share_attempts_token_time ON public.share_access_attempts(token_hash, attempted_at DESC);

COMMENT ON TABLE public.share_access_attempts IS 'Audit log of share link access attempts for brute-force protection.';

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

-- Enable RLS on all patient-owned tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_parameters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vaccine_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_link_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.share_access_attempts ENABLE ROW LEVEL SECURITY;

-- 1. PROFILES POLICIES
CREATE POLICY "Users can view their own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id);

CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- 2. MEDICAL REPORTS POLICIES
CREATE POLICY "Users can view their own reports"
  ON public.medical_reports FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own reports"
  ON public.medical_reports FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own reports"
  ON public.medical_reports FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reports"
  ON public.medical_reports FOR DELETE
  USING (auth.uid() = user_id);

-- 3. TEST PARAMETERS (Shared read-only catalogue)
CREATE POLICY "Anyone authenticated can view test parameters"
  ON public.test_parameters FOR SELECT
  TO authenticated
  USING (true);

-- 4. TEST RESULTS POLICIES
CREATE POLICY "Users can view their own test results"
  ON public.test_results FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own test results"
  ON public.test_results FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own test results"
  ON public.test_results FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own test results"
  ON public.test_results FOR DELETE
  USING (auth.uid() = user_id);

-- 5. VACCINE RECORDS POLICIES
CREATE POLICY "Users can view their own vaccines"
  ON public.vaccine_records FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own vaccines"
  ON public.vaccine_records FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own vaccines"
  ON public.vaccine_records FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own vaccines"
  ON public.vaccine_records FOR DELETE
  USING (auth.uid() = user_id);

-- 6. REMINDERS POLICIES
CREATE POLICY "Users can view their own reminders"
  ON public.reminders FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own reminders"
  ON public.reminders FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own reminders"
  ON public.reminders FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reminders"
  ON public.reminders FOR DELETE
  USING (auth.uid() = user_id);

-- 7. NOTIFICATIONS POLICIES
CREATE POLICY "Users can view their own notifications"
  ON public.notifications FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update their own notifications"
  ON public.notifications FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own notifications"
  ON public.notifications FOR DELETE
  USING (auth.uid() = user_id);

-- 8. SHARE LINKS POLICIES
CREATE POLICY "Users can view their own share links"
  ON public.share_links FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own share links"
  ON public.share_links FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own share links"
  ON public.share_links FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own share links"
  ON public.share_links FOR DELETE
  USING (auth.uid() = user_id);

-- 9. SHARE LINK REPORTS POLICIES
CREATE POLICY "Users can view their own share link report mappings"
  ON public.share_link_reports FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.share_links sl
      WHERE sl.id = share_link_id AND sl.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert their own share link report mappings"
  ON public.share_link_reports FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.share_links sl
      WHERE sl.id = share_link_id AND sl.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can delete their own share link report mappings"
  ON public.share_link_reports FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.share_links sl
      WHERE sl.id = share_link_id AND sl.user_id = auth.uid()
    )
  );

-- 10. SHARE ACCESS ATTEMPTS POLICIES (Server-only insertion, no direct public read)
CREATE POLICY "Service role can manage share access attempts"
  ON public.share_access_attempts FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ==============================================================================
-- AUTOMATIC PROFILE TRIGGER ON AUTH SIGNUP
-- ==============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, username, created_at, updated_at)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', 'Patient'),
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    now(),
    now()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger definition
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ==============================================================================
-- STORAGE BUCKET CONFIGURATION & POLICIES (medical-reports)
-- ==============================================================================
-- Insert the private bucket into storage.buckets if not exists
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'medical-reports',
  'medical-reports',
  false,
  10485760, -- 10 MB in bytes
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/jpg']
)
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 10485760,
  allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];

-- Storage Object Policies
-- Only owners can view objects inside their user folder: {user_id}/*
CREATE POLICY "Patients can view their own medical report files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'medical-reports' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Patients can upload their own medical report files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'medical-reports' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Patients can update their own medical report files"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'medical-reports' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "Patients can delete their own medical report files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'medical-reports' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

