-- ==============================================================================
-- LabReportHub — Restore Missing Referral Triggers & Hardened RPC/Signup Checks
-- Migration: 20261207000000_restore_referral_triggers_and_security.sql
--
-- Root cause addressed:
--   Live Postgres has private.enforce_referral_state_machine() and
--   private.validate_referral_report_ownership() defined in schema `private`,
--   but their triggers were absent in pg_trigger on public.test_referrals and
--   public.referral_reports. Additionally, list_approved_diagnostic_centers() did
--   not exclude suspended/deactivated profiles, and handle_new_user() discarded
--   safe patient profile registration fields when email confirmation deferred
--   session creation.
-- ==============================================================================

-- 1. Restore missing triggers on public.referral_reports and public.test_referrals
DROP TRIGGER IF EXISTS trg_validate_referral_report_ownership ON public.referral_reports;
CREATE TRIGGER trg_validate_referral_report_ownership
  BEFORE INSERT ON public.referral_reports
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_referral_report_ownership();

DROP TRIGGER IF EXISTS trg_enforce_referral_state_machine ON public.test_referrals;
CREATE TRIGGER trg_enforce_referral_state_machine
  BEFORE INSERT OR UPDATE ON public.test_referrals
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_referral_state_machine();

-- 2. Exclude suspended/deactivated diagnostic centers from directory RPC
CREATE OR REPLACE FUNCTION public.list_approved_diagnostic_centers()
RETURNS TABLE (
  user_id UUID,
  center_code TEXT,
  center_name TEXT,
  address TEXT,
  city TEXT,
  country TEXT,
  phone TEXT,
  operating_hours TEXT,
  accreditation TEXT,
  description TEXT
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    dc.user_id,
    dc.center_code,
    dc.center_name,
    dc.address,
    dc.city,
    dc.country,
    dc.phone,
    dc.operating_hours,
    dc.accreditation,
    dc.description
  FROM public.diagnostic_centers dc
  JOIN public.profiles p ON p.id = dc.user_id
  WHERE p.role = 'diagnostic_center'
    AND COALESCE(p.account_status, 'active') = 'active'
    AND dc.verification_status = 'approved'
  ORDER BY dc.center_name ASC;
$$;

REVOKE ALL ON FUNCTION public.list_approved_diagnostic_centers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_approved_diagnostic_centers() TO authenticated, service_role;

-- 3. Preserve validated optional patient onboarding fields in handle_new_user()
--    while strictly enforcing least-privilege default role = 'patient'
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_full_name TEXT := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'full_name'), ''), 'Patient');
  v_username TEXT := COALESCE(NULLIF(btrim(NEW.raw_user_meta_data->>'username'), ''), split_part(NEW.email, '@', 1));
  v_phone TEXT := NULLIF(btrim(NEW.raw_user_meta_data->>'phone'), '');
  v_address TEXT := NULLIF(btrim(NEW.raw_user_meta_data->>'address'), '');
  v_blood TEXT := NULLIF(btrim(NEW.raw_user_meta_data->>'blood_group'), '');
  v_height NUMERIC := NULL;
  v_weight NUMERIC := NULL;
BEGIN
  IF v_blood IS NOT NULL AND v_blood NOT IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') THEN
    v_blood := NULL;
  END IF;

  BEGIN
    IF NULLIF(btrim(NEW.raw_user_meta_data->>'height_cm'), '') IS NOT NULL THEN
      v_height := (NEW.raw_user_meta_data->>'height_cm')::NUMERIC;
      IF v_height < 30 OR v_height > 260 THEN
        v_height := NULL;
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_height := NULL;
  END;

  BEGIN
    IF NULLIF(btrim(NEW.raw_user_meta_data->>'weight_kg'), '') IS NOT NULL THEN
      v_weight := (NEW.raw_user_meta_data->>'weight_kg')::NUMERIC;
      IF v_weight < 2 OR v_weight > 400 THEN
        v_weight := NULL;
      END IF;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    v_weight := NULL;
  END;

  INSERT INTO public.profiles (
    id,
    full_name,
    username,
    phone,
    address,
    blood_group,
    height_cm,
    weight_kg,
    role,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    v_full_name,
    v_username,
    v_phone,
    v_address,
    v_blood,
    v_height,
    v_weight,
    'patient',
    now(),
    now()
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- 4. Covering indexes for foreign keys flagged by Supabase performance advisor
CREATE INDEX IF NOT EXISTS idx_reminders_linked_report_id
  ON public.reminders(linked_report_id) WHERE linked_report_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reminders_linked_vaccine_id
  ON public.reminders(linked_vaccine_id) WHERE linked_vaccine_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_share_link_reports_report_id
  ON public.share_link_reports(report_id);
