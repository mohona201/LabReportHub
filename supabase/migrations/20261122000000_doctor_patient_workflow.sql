-- ==============================================================================
-- LabReportHub — Doctor Accounts, Patient Connections, Prescriptions & Test Referrals
-- Version: 20261122000000 (Additive Migration)
-- Target: Supabase / PostgreSQL 15+
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0. PRIVATE SCHEMA FOR SECURITY HELPERS (Not exposed via PostgREST Data API)
-- ------------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated, service_role;

-- Safe UUID parser so non-UUID storage folder segments never cause 22P02 errors
CREATE OR REPLACE FUNCTION private.try_parse_uuid(p_text TEXT)
RETURNS UUID
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
BEGIN
  IF p_text IS NULL OR btrim(p_text) = '' THEN
    RETURN NULL;
  END IF;
  RETURN btrim(p_text)::UUID;
EXCEPTION
  WHEN invalid_text_representation THEN
    RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.try_parse_uuid(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.try_parse_uuid(TEXT) TO authenticated, service_role;

-- Returns true ONLY for verified service_role JWTs or direct database owner/migration context.
-- Fails closed on any authenticated/anon database role, role GUC, or malformed/mismatched JWT claims.
CREATE OR REPLACE FUNCTION private.is_privileged_db_context()
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_legacy_role TEXT := COALESCE(NULLIF(btrim(current_setting('request.jwt.claim.role', true)), ''), '');
  v_claims_raw TEXT := NULLIF(btrim(current_setting('request.jwt.claims', true)), '');
  v_claims_json JSONB;
  v_claims_role TEXT := '';
  v_effective_jwt_role TEXT := '';
  v_guc_role TEXT := COALESCE(NULLIF(btrim(current_setting('role', true)), ''), '');
BEGIN
  IF current_user IN ('authenticated', 'anon')
     OR v_guc_role IN ('authenticated', 'anon') THEN
    RETURN false;
  END IF;

  IF v_claims_raw IS NOT NULL THEN
    BEGIN
      v_claims_json := v_claims_raw::jsonb;
    EXCEPTION WHEN OTHERS THEN
      RETURN false;
    END;

    IF jsonb_typeof(v_claims_json) <> 'object' THEN
      RETURN false;
    END IF;

    v_claims_role := COALESCE(NULLIF(btrim(v_claims_json ->> 'role'), ''), '');
  END IF;

  IF v_legacy_role <> '' AND v_claims_role <> '' AND v_legacy_role <> v_claims_role THEN
    RETURN false;
  END IF;

  v_effective_jwt_role := COALESCE(NULLIF(v_legacy_role, ''), NULLIF(v_claims_role, ''), '');

  IF v_effective_jwt_role = 'service_role' THEN
    RETURN true;
  END IF;

  IF v_effective_jwt_role <> '' THEN
    RETURN false;
  END IF;

  RETURN current_user IN ('postgres', 'service_role', 'supabase_admin', 'supabase_auth_admin');
END;
$$;

REVOKE ALL ON FUNCTION private.is_privileged_db_context() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_privileged_db_context() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 1. ADDITIVE UPDATES TO EXISTING TABLES (profiles, medical_reports, notifications)
-- ------------------------------------------------------------------------------

-- 1a. Add role to profiles (existing accounts remain 'patient')
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'patient';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'profiles_role_check'
      AND conrelid = 'public.profiles'::regclass
  ) THEN
    ALTER TABLE public.profiles
      ADD CONSTRAINT profiles_role_check CHECK (role IN ('patient', 'doctor', 'admin'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);

-- Prevent authenticated users from self-assigning 'doctor' or 'admin' roles directly
CREATE OR REPLACE FUNCTION private.protect_profile_role_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF private.is_privileged_db_context() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.role := 'patient';
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.role IS DISTINCT FROM OLD.role THEN
    RAISE EXCEPTION 'Insufficient privileges to modify account role.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_role ON public.profiles;
CREATE TRIGGER trg_protect_profile_role
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.protect_profile_role_columns();

REVOKE ALL ON FUNCTION private.protect_profile_role_columns() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.protect_profile_role_columns() TO authenticated, service_role;

-- Harden existing handle_new_user() trigger function (never trusts metadata for admin/verified privileges)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, username, role, created_at, updated_at)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'full_name'), ''), 'Patient'),
    COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'username'), ''), split_part(NEW.email, '@', 1)),
    'patient',
    now(),
    now()
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

-- 1b. Safely align medical_reports category and ocr_status checks with UI & legacy values
DO $$
BEGIN
  ALTER TABLE public.medical_reports DROP CONSTRAINT IF EXISTS medical_reports_category_check;
  ALTER TABLE public.medical_reports
    ADD CONSTRAINT medical_reports_category_check CHECK (
      category IN (
        'Hematology', 'Biochemistry', 'Diabetes', 'Lipid', 'Lipid Profile',
        'Renal', 'Renal Function', 'Liver Function', 'Thyroid', 'Thyroid Profile',
        'Immunology', 'General', 'Other'
      )
    );

  ALTER TABLE public.medical_reports DROP CONSTRAINT IF EXISTS medical_reports_ocr_status_check;
  ALTER TABLE public.medical_reports
    ADD CONSTRAINT medical_reports_ocr_status_check CHECK (
      ocr_status IN ('pending', 'extracted', 'verified', 'ocr_verified', 'manual', 'manual_entry')
    );
END $$;

-- 1c. Additive metadata & routing link columns on notifications
ALTER TABLE public.notifications
  ADD COLUMN IF NOT EXISTS action_url TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

-- ------------------------------------------------------------------------------
-- 2. DOCTOR PROFILES TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.doctor_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  professional_title TEXT NOT NULL,
  specialization TEXT NOT NULL,
  license_number TEXT NOT NULL,
  country_of_practice TEXT NOT NULL,
  institution TEXT,
  professional_contact TEXT NOT NULL,
  avatar_path TEXT,
  bio TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending_verification'
    CHECK (verification_status IN ('pending_verification', 'approved', 'rejected', 'suspended')),
  verification_notes TEXT,
  verified_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  suspended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_doctor_profiles_user_id ON public.doctor_profiles(user_id);
CREATE INDEX IF NOT EXISTS idx_doctor_profiles_code ON public.doctor_profiles(doctor_code);
CREATE INDEX IF NOT EXISTS idx_doctor_profiles_status ON public.doctor_profiles(verification_status);
CREATE INDEX IF NOT EXISTS idx_doctor_profiles_verified_by ON public.doctor_profiles(verified_by);

COMMENT ON TABLE public.doctor_profiles IS 'Professional doctor profile and verification status. Sensitive fields like license_number must never be exposed publicly.';

-- Protect verification status and identity fields from self-modification
CREATE OR REPLACE FUNCTION private.protect_doctor_verification_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF private.is_privileged_db_context() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.verification_status := 'pending_verification';
    NEW.verified_by := NULL;
    NEW.verified_at := NULL;
    NEW.rejected_at := NULL;
    NEW.suspended_at := NULL;
    NEW.verification_notes := NULL;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.doctor_code IS DISTINCT FROM OLD.doctor_code
       OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
       OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
       OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
       OR NEW.rejected_at IS DISTINCT FROM OLD.rejected_at
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.verification_notes IS DISTINCT FROM OLD.verification_notes THEN
      RAISE EXCEPTION 'Verification status and doctor code can only be changed by an authorized administrator.' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_doctor_verification ON public.doctor_profiles;
CREATE TRIGGER trg_protect_doctor_verification
  BEFORE INSERT OR UPDATE ON public.doctor_profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.protect_doctor_verification_columns();

REVOKE ALL ON FUNCTION private.protect_doctor_verification_columns() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.protect_doctor_verification_columns() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 3. DOCTOR-PATIENT CONNECTIONS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.doctor_patient_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'active', 'rejected', 'revoked', 'expired')),
  requested_by TEXT NOT NULL CHECK (requested_by IN ('doctor', 'patient')),
  initiated_by_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_note TEXT,
  consent_scope JSONB NOT NULL DEFAULT '{"view_reports":true,"view_test_results":true,"view_vaccines":true,"view_prescriptions":true,"manage_referrals":true,"upload_prescriptions":true}'::jsonb,
  patient_consent_at TIMESTAMPTZ,
  activated_at TIMESTAMPTZ,
  rejected_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  revoked_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  revocation_reason TEXT,
  expires_at TIMESTAMPTZ,
  last_viewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_doctor_patient_distinct CHECK (doctor_id <> patient_id)
);

CREATE INDEX IF NOT EXISTS idx_dpc_doctor_status ON public.doctor_patient_connections(doctor_id, status);
CREATE INDEX IF NOT EXISTS idx_dpc_patient_status ON public.doctor_patient_connections(patient_id, status);
CREATE INDEX IF NOT EXISTS idx_dpc_initiated_by ON public.doctor_patient_connections(initiated_by_user_id);
CREATE INDEX IF NOT EXISTS idx_dpc_revoked_by ON public.doctor_patient_connections(revoked_by);

-- Prevent duplicate active or pending connections for the same doctor-patient pair
CREATE UNIQUE INDEX IF NOT EXISTS uq_dpc_active_or_pending
  ON public.doctor_patient_connections(doctor_id, patient_id)
  WHERE status IN ('pending', 'active');

COMMENT ON TABLE public.doctor_patient_connections IS 'Explicit patient-authorized care relationships between verified doctors and patients.';

-- Enforce connection state transitions at database level
CREATE OR REPLACE FUNCTION private.enforce_connection_state_machine()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  caller_id UUID := auth.uid();
BEGIN
  IF private.is_privileged_db_context() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    -- Prevent ownership hijacking and immutable field tampering
    IF NEW.doctor_id IS DISTINCT FROM OLD.doctor_id
       OR NEW.patient_id IS DISTINCT FROM OLD.patient_id
       OR NEW.requested_by IS DISTINCT FROM OLD.requested_by
       OR NEW.initiated_by_user_id IS DISTINCT FROM OLD.initiated_by_user_id
       OR (caller_id <> OLD.patient_id AND (
            NEW.consent_scope IS DISTINCT FROM OLD.consent_scope
            OR NEW.patient_consent_at IS DISTINCT FROM OLD.patient_consent_at
          )) THEN
      RAISE EXCEPTION 'Cannot reassign connection participants or consent state.' USING ERRCODE = '42501';
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status THEN
      -- Pending -> Active: Patient approves doctor-initiated, or Approved Doctor approves patient-initiated
      IF OLD.status = 'pending' AND NEW.status = 'active' THEN
        IF OLD.requested_by = 'doctor' AND caller_id = OLD.patient_id THEN
          IF NEW.patient_consent_at IS NULL THEN
            RAISE EXCEPTION 'Explicit patient consent timestamp is required to activate connection.' USING ERRCODE = '22023';
          END IF;
          NEW.activated_at := COALESCE(NEW.activated_at, now());
        ELSIF OLD.requested_by = 'patient' AND caller_id = OLD.doctor_id AND OLD.patient_consent_at IS NOT NULL THEN
          NEW.activated_at := COALESCE(NEW.activated_at, now());
        ELSE
          RAISE EXCEPTION 'Unauthorized connection activation.' USING ERRCODE = '42501';
        END IF;
      -- Pending -> Rejected
      ELSIF OLD.status = 'pending' AND NEW.status = 'rejected' THEN
        IF (OLD.requested_by = 'doctor' AND caller_id = OLD.patient_id)
           OR (OLD.requested_by = 'patient' AND caller_id = OLD.doctor_id) THEN
          NEW.rejected_at := COALESCE(NEW.rejected_at, now());
        ELSE
          RAISE EXCEPTION 'Unauthorized connection rejection.' USING ERRCODE = '42501';
        END IF;
      -- Active or Pending -> Revoked (patient can always revoke; participants can cancel/revoke)
      ELSIF OLD.status IN ('pending', 'active') AND NEW.status = 'revoked' THEN
        IF caller_id IN (OLD.patient_id, OLD.doctor_id) THEN
          NEW.revoked_at := COALESCE(NEW.revoked_at, now());
          NEW.revoked_by := caller_id;
        ELSE
          RAISE EXCEPTION 'Unauthorized connection revocation.' USING ERRCODE = '42501';
        END IF;
      ELSE
        RAISE EXCEPTION 'Invalid connection status transition from % to %.', OLD.status, NEW.status USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_connection_state_machine ON public.doctor_patient_connections;
CREATE TRIGGER trg_enforce_connection_state_machine
  BEFORE UPDATE ON public.doctor_patient_connections
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_connection_state_machine();

REVOKE ALL ON FUNCTION private.enforce_connection_state_machine() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.enforce_connection_state_machine() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4. PRESCRIPTIONS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  connection_id UUID REFERENCES public.doctor_patient_connections(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'Medical Prescription',
  prescription_date DATE NOT NULL CHECK (prescription_date <= CURRENT_DATE),
  follow_up_date DATE CHECK (follow_up_date IS NULL OR follow_up_date >= prescription_date),
  notes TEXT,
  storage_path TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('PDF', 'Image')),
  file_size TEXT,
  mime_type TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_prescriptions_patient_date ON public.prescriptions(patient_id, prescription_date DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_doctor_date ON public.prescriptions(doctor_id, prescription_date DESC);
CREATE INDEX IF NOT EXISTS idx_prescriptions_connection ON public.prescriptions(connection_id);

COMMENT ON TABLE public.prescriptions IS 'Immutable prescription metadata pointing to private storage documents uploaded by verified connected doctors.';

-- ------------------------------------------------------------------------------
-- 5. MEDICAL TEST REFERRALS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.test_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_group_id UUID,
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  connection_id UUID REFERENCES public.doctor_patient_connections(id) ON DELETE SET NULL,
  test_name TEXT NOT NULL,
  test_category TEXT,
  instructions TEXT,
  diagnostic_center TEXT,
  referral_date DATE NOT NULL DEFAULT CURRENT_DATE,
  recommended_date DATE CHECK (recommended_date IS NULL OR recommended_date >= referral_date),
  doctor_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'result_uploaded', 'completed', 'cancelled')),
  result_submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_test_referrals_patient_status ON public.test_referrals(patient_id, status, referral_date DESC);
CREATE INDEX IF NOT EXISTS idx_test_referrals_doctor_status ON public.test_referrals(doctor_id, status, referral_date DESC);
CREATE INDEX IF NOT EXISTS idx_test_referrals_group ON public.test_referrals(referral_group_id) WHERE referral_group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_test_referrals_connection ON public.test_referrals(connection_id);

COMMENT ON TABLE public.test_referrals IS 'Structured diagnostic test referrals issued by verified doctors for connected patients.';

-- ------------------------------------------------------------------------------
-- 6. REFERRAL REPORTS M:N ASSOCIATION TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID NOT NULL REFERENCES public.test_referrals(id) ON DELETE CASCADE,
  medical_report_id UUID NOT NULL REFERENCES public.medical_reports(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  uploaded_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_referral_medical_report UNIQUE (referral_id, medical_report_id)
);

CREATE INDEX IF NOT EXISTS idx_referral_reports_referral ON public.referral_reports(referral_id);
CREATE INDEX IF NOT EXISTS idx_referral_reports_report ON public.referral_reports(medical_report_id);
CREATE INDEX IF NOT EXISTS idx_referral_reports_patient ON public.referral_reports(patient_id);
CREATE INDEX IF NOT EXISTS idx_referral_reports_uploaded_by ON public.referral_reports(uploaded_by);

COMMENT ON TABLE public.referral_reports IS 'Normalized association linking existing or newly uploaded medical_reports to test referrals without duplicating report rows.';

-- Validate that attached medical_report actually belongs to the referral's patient
CREATE OR REPLACE FUNCTION private.validate_referral_report_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref_patient UUID;
  v_ref_status TEXT;
  v_rep_user UUID;
BEGIN
  SELECT patient_id, status INTO v_ref_patient, v_ref_status
  FROM public.test_referrals
  WHERE id = NEW.referral_id;

  IF v_ref_patient IS NULL THEN
    RAISE EXCEPTION 'Referenced test referral does not exist.' USING ERRCODE = '23503';
  END IF;

  IF v_ref_status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Cannot attach reports to a % referral.', v_ref_status USING ERRCODE = '22023';
  END IF;

  SELECT user_id INTO v_rep_user
  FROM public.medical_reports
  WHERE id = NEW.medical_report_id;

  IF v_rep_user IS NULL THEN
    RAISE EXCEPTION 'Referenced medical report does not exist.' USING ERRCODE = '23503';
  END IF;

  IF v_rep_user <> v_ref_patient OR NEW.patient_id <> v_ref_patient OR NEW.uploaded_by <> v_ref_patient THEN
    RAISE EXCEPTION 'Medical report and referral must belong to the same patient.' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_referral_report_ownership() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_validate_referral_report_ownership ON public.referral_reports;
CREATE TRIGGER trg_validate_referral_report_ownership
  BEFORE INSERT ON public.referral_reports
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_referral_report_ownership();

-- Controlled state machine trigger on public.test_referrals
CREATE OR REPLACE FUNCTION private.enforce_referral_state_machine()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_id UUID := auth.uid();
  v_has_report BOOLEAN := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'New test referrals must start in pending status.' USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
  END IF;

  IF private.is_privileged_db_context() THEN
    -- Even under service_role, enforce valid state transitions
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NOT (
        (OLD.status = 'pending' AND NEW.status IN ('result_uploaded', 'cancelled'))
        OR (OLD.status = 'result_uploaded' AND NEW.status IN ('completed', 'cancelled'))
      ) THEN
        RAISE EXCEPTION 'Invalid referral status transition from % to %.', OLD.status, NEW.status USING ERRCODE = '22023';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- Direct authenticated callers cannot reassign patient/doctor ownership or immutable fields
  IF NEW.patient_id IS DISTINCT FROM OLD.patient_id
     OR NEW.doctor_id IS DISTINCT FROM OLD.doctor_id
     OR NEW.referral_date IS DISTINCT FROM OLD.referral_date THEN
    RAISE EXCEPTION 'Cannot modify immutable referral ownership or referral date.' USING ERRCODE = '42501';
  END IF;

  -- Patients cannot tamper with doctor-ordered test details or clinical review/completion metadata
  IF caller_id <> OLD.doctor_id THEN
    IF NEW.test_name IS DISTINCT FROM OLD.test_name
       OR NEW.test_category IS DISTINCT FROM OLD.test_category
       OR NEW.instructions IS DISTINCT FROM OLD.instructions
       OR NEW.diagnostic_center IS DISTINCT FROM OLD.diagnostic_center
       OR NEW.recommended_date IS DISTINCT FROM OLD.recommended_date
       OR NEW.doctor_notes IS DISTINCT FROM OLD.doctor_notes
       OR NEW.referral_group_id IS DISTINCT FROM OLD.referral_group_id
       OR NEW.connection_id IS DISTINCT FROM OLD.connection_id
       OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
       OR NEW.completed_at IS DISTINCT FROM OLD.completed_at
       OR NEW.cancelled_at IS DISTINCT FROM OLD.cancelled_at
       OR NEW.cancellation_reason IS DISTINCT FROM OLD.cancellation_reason THEN
      RAISE EXCEPTION 'Only the referring doctor can modify referral order or clinical review fields.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status = 'pending' AND NEW.status = 'result_uploaded' THEN
      IF caller_id <> OLD.patient_id THEN
        RAISE EXCEPTION 'Only the patient can submit results for this referral.' USING ERRCODE = '42501';
      END IF;
      SELECT EXISTS (
        SELECT 1 FROM public.referral_reports rr WHERE rr.referral_id = OLD.id
      ) INTO v_has_report;
      IF NOT v_has_report THEN
        RAISE EXCEPTION 'At least one medical report must be attached before marking result_uploaded.' USING ERRCODE = '22023';
      END IF;
      NEW.result_submitted_at := COALESCE(NEW.result_submitted_at, now());

    ELSIF OLD.status = 'result_uploaded' AND NEW.status = 'completed' THEN
      IF caller_id <> OLD.doctor_id THEN
        RAISE EXCEPTION 'Only the referring doctor can mark a referral completed.' USING ERRCODE = '42501';
      END IF;
      NEW.reviewed_at := COALESCE(NEW.reviewed_at, now());
      NEW.completed_at := COALESCE(NEW.completed_at, now());

    ELSIF OLD.status IN ('pending', 'result_uploaded') AND NEW.status = 'cancelled' THEN
      IF caller_id <> OLD.doctor_id THEN
        RAISE EXCEPTION 'Only the referring doctor can cancel a referral.' USING ERRCODE = '42501';
      END IF;
      NEW.cancelled_at := COALESCE(NEW.cancelled_at, now());

    ELSE
      RAISE EXCEPTION 'Invalid referral status transition from % to %.', OLD.status, NEW.status USING ERRCODE = '22023';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_referral_state_machine() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_enforce_referral_state_machine ON public.test_referrals;
CREATE TRIGGER trg_enforce_referral_state_machine
  BEFORE INSERT OR UPDATE ON public.test_referrals
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_referral_state_machine();

-- ------------------------------------------------------------------------------
-- 7. REFERRAL REVIEW NOTES TABLE (Attributable doctor notes without altering reports)
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.referral_review_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID NOT NULL REFERENCES public.test_referrals(id) ON DELETE CASCADE,
  doctor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_referral_review_notes_referral ON public.referral_review_notes(referral_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referral_review_notes_doctor ON public.referral_review_notes(doctor_id);
CREATE INDEX IF NOT EXISTS idx_referral_review_notes_patient ON public.referral_review_notes(patient_id);

COMMENT ON TABLE public.referral_review_notes IS 'Separate doctor review notes attached to test referrals; never modifies original patient medical_reports.';

-- ------------------------------------------------------------------------------
-- 8. AUDIT LOGS TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role TEXT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id UUID,
  patient_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  doctor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON public.audit_logs(actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_patient ON public.audit_logs(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_doctor ON public.audit_logs(doctor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action, created_at DESC);

COMMENT ON TABLE public.audit_logs IS 'Append-only audit trail for verification, connections, consent, revocations, prescriptions, and test referrals.';

-- ------------------------------------------------------------------------------
-- 9. SECURITY DEFINER AUTHORIZATION HELPERS (Private Schema Only)
-- ------------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_approved_doctor()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.doctor_profiles dp ON dp.user_id = p.id
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'doctor'
      AND dp.verification_status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_approved_doctor_user(p_doctor_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_doctor_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.doctor_profiles dp ON dp.user_id = p.id
    WHERE p.id = p_doctor_id
      AND p.role = 'doctor'
      AND dp.verification_status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION private.has_active_doctor_connection(p_patient_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_patient_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.doctor_patient_connections dpc
    JOIN public.profiles p ON p.id = dpc.doctor_id
    JOIN public.doctor_profiles dp ON dp.user_id = dpc.doctor_id
    WHERE dpc.patient_id = p_patient_id
      AND dpc.doctor_id = (SELECT auth.uid())
      AND dpc.status = 'active'
      AND p.role = 'doctor'
      AND dp.verification_status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION public.find_patient_id_by_email(p_email TEXT)
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT u.id
  FROM auth.users u
  JOIN public.profiles p ON p.id = u.id
  WHERE lower(u.email) = lower(btrim(p_email))
    AND p.role = 'patient'
  LIMIT 1;
$$;

-- Restrict helper functions appropriately
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_approved_doctor() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_approved_doctor() TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_approved_doctor_user(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_approved_doctor_user(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.has_active_doctor_connection(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_active_doctor_connection(UUID) TO authenticated, service_role;

-- Email lookup is strictly server-only (service_role) to guarantee zero enumeration
REVOKE ALL ON FUNCTION public.find_patient_id_by_email(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_patient_id_by_email(TEXT) TO service_role;

-- ------------------------------------------------------------------------------
-- 10. EXPLICIT DATA API GRANTS & RLS POLICIES
-- ------------------------------------------------------------------------------

-- Explicit least-privilege grants (mandatory for Supabase projects with opt-in Data API grants)
REVOKE ALL ON public.doctor_profiles FROM anon;
REVOKE ALL ON public.doctor_patient_connections FROM anon;
REVOKE ALL ON public.prescriptions FROM anon;
REVOKE ALL ON public.test_referrals FROM anon;
REVOKE ALL ON public.referral_reports FROM anon;
REVOKE ALL ON public.referral_review_notes FROM anon;
REVOKE ALL ON public.audit_logs FROM anon;

GRANT SELECT, INSERT, UPDATE ON public.doctor_profiles TO authenticated;
GRANT ALL ON public.doctor_profiles TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.doctor_patient_connections TO authenticated;
GRANT ALL ON public.doctor_patient_connections TO service_role;

GRANT SELECT, INSERT ON public.prescriptions TO authenticated;
GRANT ALL ON public.prescriptions TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.test_referrals TO authenticated;
GRANT ALL ON public.test_referrals TO service_role;

GRANT SELECT, INSERT ON public.referral_reports TO authenticated;
GRANT ALL ON public.referral_reports TO service_role;

GRANT SELECT, INSERT ON public.referral_review_notes TO authenticated;
GRANT ALL ON public.referral_review_notes TO service_role;

GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;

-- Enable RLS on all new tables
ALTER TABLE public.doctor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_patient_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referral_review_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 10a. Additive doctor read-only RLS on existing patient health tables
DROP POLICY IF EXISTS "Approved connected doctors can view patient profile" ON public.profiles;
CREATE POLICY "Approved connected doctors can view patient profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT private.has_active_doctor_connection(id)));

DROP POLICY IF EXISTS "Approved connected doctors can view patient reports" ON public.medical_reports;
CREATE POLICY "Approved connected doctors can view patient reports"
  ON public.medical_reports FOR SELECT
  TO authenticated
  USING ((SELECT private.has_active_doctor_connection(user_id)));

DROP POLICY IF EXISTS "Approved connected doctors can view patient test results" ON public.test_results;
CREATE POLICY "Approved connected doctors can view patient test results"
  ON public.test_results FOR SELECT
  TO authenticated
  USING ((SELECT private.has_active_doctor_connection(user_id)));

DROP POLICY IF EXISTS "Approved connected doctors can view patient vaccines" ON public.vaccine_records;
CREATE POLICY "Approved connected doctors can view patient vaccines"
  ON public.vaccine_records FOR SELECT
  TO authenticated
  USING ((SELECT private.has_active_doctor_connection(user_id)));

-- 10b. doctor_profiles RLS (own row + admin only; never expose license_number via broad patient SELECT)
DROP POLICY IF EXISTS "Doctors can view their own professional profile" ON public.doctor_profiles;
CREATE POLICY "Doctors can view their own professional profile"
  ON public.doctor_profiles FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_admin()));

DROP POLICY IF EXISTS "Doctors can update their own professional profile" ON public.doctor_profiles;
CREATE POLICY "Doctors can update their own professional profile"
  ON public.doctor_profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Admins can update doctor verification" ON public.doctor_profiles;
CREATE POLICY "Admins can update doctor verification"
  ON public.doctor_profiles FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- 10c. doctor_patient_connections RLS
DROP POLICY IF EXISTS "Patients can view their own connections" ON public.doctor_patient_connections;
CREATE POLICY "Patients can view their own connections"
  ON public.doctor_patient_connections FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id);

DROP POLICY IF EXISTS "Approved doctors can view their own connections" ON public.doctor_patient_connections;
CREATE POLICY "Approved doctors can view their own connections"
  ON public.doctor_patient_connections FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = doctor_id AND (SELECT private.is_approved_doctor()));

DROP POLICY IF EXISTS "Patients can initiate connections to approved doctors" ON public.doctor_patient_connections;
CREATE POLICY "Patients can initiate connections to approved doctors"
  ON public.doctor_patient_connections FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = patient_id
    AND requested_by = 'patient'
    AND initiated_by_user_id = (SELECT auth.uid())
    AND status = 'pending'
    AND patient_consent_at IS NOT NULL
    AND (SELECT private.is_approved_doctor_user(doctor_id))
  );

DROP POLICY IF EXISTS "Approved doctors can initiate connections to patients" ON public.doctor_patient_connections;
CREATE POLICY "Approved doctors can initiate connections to patients"
  ON public.doctor_patient_connections FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = doctor_id
    AND (SELECT private.is_approved_doctor())
    AND requested_by = 'doctor'
    AND initiated_by_user_id = (SELECT auth.uid())
    AND status = 'pending'
  );

DROP POLICY IF EXISTS "Patients can update their connection status" ON public.doctor_patient_connections;
CREATE POLICY "Patients can update their connection status"
  ON public.doctor_patient_connections FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id)
  WITH CHECK ((SELECT auth.uid()) = patient_id);

DROP POLICY IF EXISTS "Approved doctors can update their connection status" ON public.doctor_patient_connections;
CREATE POLICY "Approved doctors can update their connection status"
  ON public.doctor_patient_connections FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = doctor_id AND (SELECT private.is_approved_doctor()))
  WITH CHECK ((SELECT auth.uid()) = doctor_id AND (SELECT private.is_approved_doctor()));

-- 10d. prescriptions RLS (immutable to prevent tampering)
DROP POLICY IF EXISTS "Patients can view their own prescriptions" ON public.prescriptions;
CREATE POLICY "Patients can view their own prescriptions"
  ON public.prescriptions FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id);

DROP POLICY IF EXISTS "Approved connected doctors can view prescriptions they issued" ON public.prescriptions;
CREATE POLICY "Approved connected doctors can view prescriptions they issued"
  ON public.prescriptions FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = doctor_id
    AND (SELECT private.has_active_doctor_connection(patient_id))
  );

DROP POLICY IF EXISTS "Approved connected doctors can upload prescriptions" ON public.prescriptions;
CREATE POLICY "Approved connected doctors can upload prescriptions"
  ON public.prescriptions FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = doctor_id
    AND (SELECT private.has_active_doctor_connection(patient_id))
  );

-- 10e. test_referrals RLS
DROP POLICY IF EXISTS "Patients can view their own test referrals" ON public.test_referrals;
CREATE POLICY "Patients can view their own test referrals"
  ON public.test_referrals FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id);

DROP POLICY IF EXISTS "Approved connected doctors can view referrals they issued" ON public.test_referrals;
CREATE POLICY "Approved connected doctors can view referrals they issued"
  ON public.test_referrals FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = doctor_id
    AND (SELECT private.has_active_doctor_connection(patient_id))
  );

DROP POLICY IF EXISTS "Approved connected doctors can create test referrals" ON public.test_referrals;
CREATE POLICY "Approved connected doctors can create test referrals"
  ON public.test_referrals FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = doctor_id
    AND (SELECT private.has_active_doctor_connection(patient_id))
    AND status = 'pending'
  );

DROP POLICY IF EXISTS "Patients can submit results on their own referrals" ON public.test_referrals;
CREATE POLICY "Patients can submit results on their own referrals"
  ON public.test_referrals FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id)
  WITH CHECK ((SELECT auth.uid()) = patient_id);

DROP POLICY IF EXISTS "Approved connected doctors can review or cancel their referrals" ON public.test_referrals;
CREATE POLICY "Approved connected doctors can review or cancel their referrals"
  ON public.test_referrals FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = doctor_id
    AND (SELECT private.has_active_doctor_connection(patient_id))
  )
  WITH CHECK (
    (SELECT auth.uid()) = doctor_id
    AND (SELECT private.has_active_doctor_connection(patient_id))
  );

-- 10f. referral_reports RLS
DROP POLICY IF EXISTS "Patients can view their own referral report links" ON public.referral_reports;
CREATE POLICY "Patients can view their own referral report links"
  ON public.referral_reports FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id);

DROP POLICY IF EXISTS "Approved connected doctors can view referral report links for their referrals" ON public.referral_reports;
CREATE POLICY "Approved connected doctors can view referral report links for their referrals"
  ON public.referral_reports FOR SELECT
  TO authenticated
  USING (
    (SELECT private.has_active_doctor_connection(referral_reports.patient_id))
    AND EXISTS (
      SELECT 1 FROM public.test_referrals tr
      WHERE tr.id = referral_reports.referral_id
        AND tr.doctor_id = (SELECT auth.uid())
        AND tr.patient_id = referral_reports.patient_id
    )
  );

DROP POLICY IF EXISTS "Patients can attach their own medical reports to their referrals" ON public.referral_reports;
CREATE POLICY "Patients can attach their own medical reports to their referrals"
  ON public.referral_reports FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = patient_id
    AND (SELECT auth.uid()) = uploaded_by
  );

-- 10g. referral_review_notes RLS
DROP POLICY IF EXISTS "Patients can view review notes on their referrals" ON public.referral_review_notes;
CREATE POLICY "Patients can view review notes on their referrals"
  ON public.referral_review_notes FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id);

DROP POLICY IF EXISTS "Approved connected doctors can view their review notes" ON public.referral_review_notes;
CREATE POLICY "Approved connected doctors can view their review notes"
  ON public.referral_review_notes FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = doctor_id
    AND (SELECT private.has_active_doctor_connection(patient_id))
  );

DROP POLICY IF EXISTS "Approved connected doctors can add review notes to their referrals" ON public.referral_review_notes;
CREATE POLICY "Approved connected doctors can add review notes to their referrals"
  ON public.referral_review_notes FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = referral_review_notes.doctor_id
    AND (SELECT private.has_active_doctor_connection(referral_review_notes.patient_id))
    AND EXISTS (
      SELECT 1 FROM public.test_referrals tr
      WHERE tr.id = referral_review_notes.referral_id
        AND tr.doctor_id = (SELECT auth.uid())
        AND tr.patient_id = referral_review_notes.patient_id
    )
  );

-- 10h. audit_logs RLS (append via service_role; read scoped to own user/admin)
DROP POLICY IF EXISTS "Users can view audit logs related to their account" ON public.audit_logs;
CREATE POLICY "Users can view audit logs related to their account"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = actor_id
    OR (SELECT auth.uid()) = patient_id
    OR (SELECT private.is_admin())
  );

-- ------------------------------------------------------------------------------
-- 11. PRIVATE STORAGE SECURITY POLICIES (medical-reports bucket)
-- ------------------------------------------------------------------------------
-- Path conventions inside 'medical-reports' (public = false):
--   Patient report/vaccine files: {patient_id}/{rep_...|vac_...}/{filename}
--   Doctor prescription files:    {patient_id}/prescriptions/{doctor_id}/{prescription_id}/{filename}
--   Doctor avatar files:          {doctor_id}/profile/{filename}

-- Tighten patient upload policy so patients cannot spoof doctor prescription paths
DROP POLICY IF EXISTS "Patients can upload their own medical report files" ON storage.objects;
CREATE POLICY "Patients can upload their own medical report files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
    AND COALESCE((storage.foldername(name))[2], '') <> 'prescriptions'
  );

-- Harden patient delete policy so patients cannot delete immutable doctor prescription files
DROP POLICY IF EXISTS "Patients can delete their own medical report files" ON storage.objects;
CREATE POLICY "Patients can delete their own medical report files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
    AND COALESCE((storage.foldername(name))[2], '') <> 'prescriptions'
  );

-- Prevent patients from overwriting immutable doctor prescription files or moving reports into prescriptions/
DROP POLICY IF EXISTS "Patients can update their own medical report files" ON storage.objects;
CREATE POLICY "Patients can update their own medical report files"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
    AND COALESCE((storage.foldername(name))[2], '') <> 'prescriptions'
  )
  WITH CHECK (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
    AND COALESCE((storage.foldername(name))[2], '') <> 'prescriptions'
  );

-- Approved actively connected doctors can upload prescriptions to {patient_id}/prescriptions/{doctor_id}/*
DROP POLICY IF EXISTS "Approved connected doctors can upload prescriptions to patient folder" ON storage.objects;
CREATE POLICY "Approved connected doctors can upload prescriptions to patient folder"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[2] = 'prescriptions'
    AND (storage.foldername(name))[3] = ((SELECT auth.uid())::text)
    AND (SELECT private.has_active_doctor_connection(private.try_parse_uuid((storage.foldername(name))[1])))
  );

-- Approved actively connected doctors can view patient reports/vaccines and prescriptions they authored
DROP POLICY IF EXISTS "Approved connected doctors can view authorized patient medical files" ON storage.objects;
CREATE POLICY "Approved connected doctors can view authorized patient medical files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (SELECT private.has_active_doctor_connection(private.try_parse_uuid((storage.foldername(name))[1])))
    AND (
      COALESCE((storage.foldername(name))[2], '') NOT IN ('prescriptions', 'profile')
      OR (
        (storage.foldername(name))[2] = 'prescriptions'
        AND (storage.foldername(name))[3] = ((SELECT auth.uid())::text)
      )
    )
  );
