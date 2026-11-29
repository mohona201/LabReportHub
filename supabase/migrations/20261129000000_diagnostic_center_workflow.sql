-- ==============================================================================
-- LabReportHub — Diagnostic Center & Doctor-Directed Test Management
-- Version: 20261129000000 (Additive Migration stacked on 20261030 & 20261122)
-- Target: Supabase / PostgreSQL 15+
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. ADDITIVE ROLE SUPPORT ON PROFILES + EXTENDED REPORT CATEGORIES
-- ------------------------------------------------------------------------------
DO $$
BEGIN
  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check CHECK (
      role IN ('patient', 'doctor', 'admin', 'diagnostic_center')
    );

  ALTER TABLE public.medical_reports DROP CONSTRAINT IF EXISTS medical_reports_category_check;
  ALTER TABLE public.medical_reports
    ADD CONSTRAINT medical_reports_category_check CHECK (
      category IN (
        'Hematology', 'Biochemistry', 'Diabetes', 'Lipid', 'Lipid Profile',
        'Renal', 'Renal Function', 'Liver Function', 'Thyroid', 'Thyroid Profile',
        'Immunology', 'Blood Panel', 'Endocrine', 'Metabolic', 'Imaging',
        'Urinalysis', 'Microbiology', 'Cardiology', 'Pathology', 'General', 'Other'
      )
    );
END $$;

-- ------------------------------------------------------------------------------
-- 2. DIAGNOSTIC CENTERS PROFILE & VERIFICATION TABLE
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.diagnostic_centers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  center_code TEXT NOT NULL UNIQUE,
  center_name TEXT NOT NULL,
  registration_number TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT,
  country TEXT NOT NULL DEFAULT 'Bangladesh',
  phone TEXT NOT NULL,
  contact_email TEXT,
  operating_hours TEXT,
  accreditation TEXT,
  description TEXT,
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

CREATE INDEX IF NOT EXISTS idx_diagnostic_centers_user_id ON public.diagnostic_centers(user_id);
CREATE INDEX IF NOT EXISTS idx_diagnostic_centers_code ON public.diagnostic_centers(center_code);
CREATE INDEX IF NOT EXISTS idx_diagnostic_centers_status ON public.diagnostic_centers(verification_status);
CREATE INDEX IF NOT EXISTS idx_diagnostic_centers_verified_by ON public.diagnostic_centers(verified_by);

COMMENT ON TABLE public.diagnostic_centers IS 'Diagnostic center accounts with server/admin-governed verification status and private registration_number.';

-- Anti-escalation trigger: block diagnostic centers from modifying verification fields or center_code
CREATE OR REPLACE FUNCTION private.protect_diagnostic_center_verification_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF private.is_privileged_db_context() OR private.is_admin() THEN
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
       OR NEW.center_code IS DISTINCT FROM OLD.center_code
       OR NEW.verification_status IS DISTINCT FROM OLD.verification_status
       OR NEW.verified_by IS DISTINCT FROM OLD.verified_by
       OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
       OR NEW.rejected_at IS DISTINCT FROM OLD.rejected_at
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.verification_notes IS DISTINCT FROM OLD.verification_notes THEN
      RAISE EXCEPTION 'Diagnostic center verification status can only be changed by an authorized administrator.' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.protect_diagnostic_center_verification_columns() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.protect_diagnostic_center_verification_columns() TO authenticated, service_role;

DROP TRIGGER IF EXISTS trg_protect_diagnostic_center_verification ON public.diagnostic_centers;
CREATE TRIGGER trg_protect_diagnostic_center_verification
  BEFORE INSERT OR UPDATE ON public.diagnostic_centers
  FOR EACH ROW
  EXECUTE FUNCTION private.protect_diagnostic_center_verification_columns();

-- ------------------------------------------------------------------------------
-- 3. DIAGNOSTIC CENTER <-> PATIENT ASSOCIATIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.diagnostic_center_patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  center_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source TEXT NOT NULL DEFAULT 'center_registration'
    CHECK (source IN ('referral', 'patient_selected', 'center_registration', 'walk_in')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_dc_patient_association UNIQUE (center_user_id, patient_id)
);

CREATE INDEX IF NOT EXISTS idx_dcp_center ON public.diagnostic_center_patients(center_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dcp_patient ON public.diagnostic_center_patients(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dcp_created_by ON public.diagnostic_center_patients(created_by);

-- ------------------------------------------------------------------------------
-- 4. DIAGNOSTIC CENTER TEST CATALOG
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.diagnostic_test_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  center_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  test_category TEXT NOT NULL DEFAULT 'General',
  base_price NUMERIC(12,2) NOT NULL CHECK (base_price > 0),
  turnaround_hours INTEGER CHECK (turnaround_hours IS NULL OR turnaround_hours > 0),
  preparation_notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_dc_catalog_test_name ON public.diagnostic_test_catalog(center_user_id, lower(test_name));
CREATE INDEX IF NOT EXISTS idx_dc_catalog_center_active ON public.diagnostic_test_catalog(center_user_id, is_active);

-- ------------------------------------------------------------------------------
-- 5. SECURITY HELPER FUNCTIONS FOR DIAGNOSTIC CENTERS (Created before triggers/RLS)
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.is_approved_diagnostic_center()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.diagnostic_centers dc ON dc.user_id = p.id
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'diagnostic_center'
      AND dc.verification_status = 'approved'
  );
$$;

CREATE OR REPLACE FUNCTION private.is_approved_diagnostic_center_user(p_center_user_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_center_user_id IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.diagnostic_centers dc ON dc.user_id = p.id
    WHERE p.id = p_center_user_id
      AND p.role = 'diagnostic_center'
      AND dc.verification_status = 'approved'
  );
$$;

-- Safe non-sensitive directory RPC for patients & doctors to choose approved centers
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
    AND dc.verification_status = 'approved'
  ORDER BY dc.center_name ASC;
$$;

REVOKE ALL ON FUNCTION private.is_approved_diagnostic_center() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_approved_diagnostic_center() TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_approved_diagnostic_center_user(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_approved_diagnostic_center_user(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.list_approved_diagnostic_centers() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_approved_diagnostic_centers() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 6. EXTEND test_referrals FOR DIAGNOSTIC CENTER WORKFLOWS
-- ------------------------------------------------------------------------------
ALTER TABLE public.test_referrals
  ADD COLUMN IF NOT EXISTS diagnostic_center_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS in_progress_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS center_selected_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_test_referrals_dc ON public.test_referrals(diagnostic_center_id, status, referral_date DESC)
  WHERE diagnostic_center_id IS NOT NULL;

DO $$
BEGIN
  ALTER TABLE public.test_referrals DROP CONSTRAINT IF EXISTS test_referrals_status_check;
  ALTER TABLE public.test_referrals
    ADD CONSTRAINT test_referrals_status_check CHECK (
      status IN ('pending', 'accepted', 'in_progress', 'result_uploaded', 'completed', 'cancelled')
    );
END $$;

-- ------------------------------------------------------------------------------
-- 7. DIAGNOSTIC TEST ORDERS & IMMUTABLE PAYMENT TRANSACTIONS
-- ------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.diagnostic_test_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  center_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_id UUID REFERENCES public.test_referrals(id) ON DELETE SET NULL,
  doctor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  catalog_test_id UUID REFERENCES public.diagnostic_test_catalog(id) ON DELETE SET NULL,
  test_name TEXT NOT NULL,
  test_category TEXT,
  source_type TEXT NOT NULL CHECK (source_type IN ('doctor_referral', 'patient_selected_referral', 'walk_in_manual')),
  order_status TEXT NOT NULL DEFAULT 'pending_payment'
    CHECK (order_status IN ('pending_payment', 'in_progress', 'report_uploaded', 'completed', 'cancelled')),
  total_price NUMERIC(12,2) NOT NULL CHECK (total_price > 0),
  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  due_amount NUMERIC(12,2) GENERATED ALWAYS AS (total_price - paid_amount) STORED,
  payment_status TEXT NOT NULL DEFAULT 'unpaid'
    CHECK (payment_status IN ('unpaid', 'partially_paid', 'fully_paid')),
  clinical_notes TEXT,
  patient_notes TEXT,
  medical_report_id UUID REFERENCES public.medical_reports(id) ON DELETE SET NULL,
  report_uploaded_at TIMESTAMPTZ,
  fully_paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_order_paid_lte_total CHECK (paid_amount <= total_price),
  CONSTRAINT chk_order_payment_status_consistency CHECK (
    (paid_amount = 0 AND payment_status = 'unpaid')
    OR (paid_amount > 0 AND paid_amount < total_price AND payment_status = 'partially_paid')
    OR (paid_amount = total_price AND payment_status = 'fully_paid')
  ),
  CONSTRAINT chk_order_report_requires_full_payment CHECK (
    (medical_report_id IS NULL AND order_status NOT IN ('report_uploaded', 'completed'))
    OR (payment_status = 'fully_paid' AND paid_amount = total_price)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_diagnostic_order_referral
  ON public.diagnostic_test_orders(referral_id)
  WHERE referral_id IS NOT NULL AND order_status <> 'cancelled';
CREATE UNIQUE INDEX IF NOT EXISTS uq_diagnostic_order_medical_report
  ON public.diagnostic_test_orders(medical_report_id)
  WHERE medical_report_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dorders_center_created ON public.diagnostic_test_orders(center_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dorders_center_payment ON public.diagnostic_test_orders(center_user_id, payment_status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dorders_patient_created ON public.diagnostic_test_orders(patient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dorders_doctor ON public.diagnostic_test_orders(doctor_id) WHERE doctor_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_dorders_catalog ON public.diagnostic_test_orders(catalog_test_id) WHERE catalog_test_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.diagnostic_payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.diagnostic_test_orders(id) ON DELETE CASCADE,
  center_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL
    CHECK (payment_method IN ('cash', 'card', 'mobile_banking', 'bank_transfer', 'online_gateway', 'other')),
  transaction_reference TEXT,
  receipt_number TEXT NOT NULL UNIQUE,
  notes TEXT,
  recorded_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  balance_before NUMERIC(12,2) NOT NULL CHECK (balance_before >= 0),
  balance_after NUMERIC(12,2) NOT NULL CHECK (balance_after >= 0),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dpay_order_paid_at ON public.diagnostic_payment_transactions(order_id, paid_at ASC);
CREATE INDEX IF NOT EXISTS idx_dpay_center_paid_at ON public.diagnostic_payment_transactions(center_user_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_dpay_patient_paid_at ON public.diagnostic_payment_transactions(patient_id, paid_at DESC);
CREATE INDEX IF NOT EXISTS idx_dpay_recorded_by ON public.diagnostic_payment_transactions(recorded_by);

-- ------------------------------------------------------------------------------
-- 8. ADDITIVE COLUMNS ON medical_reports LINKING DIAGNOSTIC CENTER ORDERS
-- ------------------------------------------------------------------------------
ALTER TABLE public.medical_reports
  ADD COLUMN IF NOT EXISTS uploaded_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS diagnostic_center_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS diagnostic_order_id UUID REFERENCES public.diagnostic_test_orders(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_medical_reports_diagnostic_order
  ON public.medical_reports(diagnostic_order_id)
  WHERE diagnostic_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_medical_reports_dc ON public.medical_reports(diagnostic_center_id, test_date DESC)
  WHERE diagnostic_center_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_medical_reports_uploaded_by ON public.medical_reports(uploaded_by)
  WHERE uploaded_by IS NOT NULL;

-- ------------------------------------------------------------------------------
-- 9. SCOPED ACCESS & PAYMENT VALIDATION HELPERS
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.has_diagnostic_center_patient_access(p_patient_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_patient_id IS NOT NULL
    AND private.is_approved_diagnostic_center()
    AND (
      EXISTS (
        SELECT 1
        FROM public.diagnostic_center_patients dcp
        WHERE dcp.center_user_id = (SELECT auth.uid())
          AND dcp.patient_id = p_patient_id
      )
      OR EXISTS (
        SELECT 1
        FROM public.diagnostic_test_orders dco
        WHERE dco.center_user_id = (SELECT auth.uid())
          AND dco.patient_id = p_patient_id
      )
      OR EXISTS (
        SELECT 1
        FROM public.test_referrals tr
        WHERE tr.diagnostic_center_id = (SELECT auth.uid())
          AND tr.patient_id = p_patient_id
      )
    );
$$;

CREATE OR REPLACE FUNCTION private.is_diagnostic_order_fully_paid(
  p_order_id UUID,
  p_center_user_id UUID,
  p_patient_id UUID
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p_order_id IS NOT NULL
    AND p_center_user_id IS NOT NULL
    AND p_patient_id IS NOT NULL
    AND private.is_approved_diagnostic_center_user(p_center_user_id)
    AND EXISTS (
      SELECT 1
      FROM public.diagnostic_test_orders o
      WHERE o.id = p_order_id
        AND o.center_user_id = p_center_user_id
        AND o.patient_id = p_patient_id
        AND o.payment_status = 'fully_paid'
        AND o.due_amount = 0
        AND o.order_status <> 'cancelled'
    );
$$;

REVOKE ALL ON FUNCTION private.has_diagnostic_center_patient_access(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.has_diagnostic_center_patient_access(UUID) TO authenticated, service_role;

REVOKE ALL ON FUNCTION private.is_diagnostic_order_fully_paid(UUID, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.is_diagnostic_order_fully_paid(UUID, UUID, UUID) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 10. TRIGGERS & ATOMIC TRANSACTIONAL FUNCTIONS (ENFORCE PAYMENTS & REFERRALS IN DB)
-- ------------------------------------------------------------------------------

-- 10a. Protect diagnostic_test_orders balances, pricing, and full-payment report gate
CREATE OR REPLACE FUNCTION private.protect_diagnostic_order_integrity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_in_payment_rpc BOOLEAN := COALESCE(current_setting('app.payment_rpc_active', true), '') = '1';
  v_ref_patient UUID;
  v_ref_center UUID;
  v_ref_status TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT private.is_approved_diagnostic_center_user(NEW.center_user_id) THEN
      RAISE EXCEPTION 'Diagnostic orders require an approved diagnostic center.' USING ERRCODE = '42501';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM public.profiles p WHERE p.id = NEW.patient_id AND p.role = 'patient'
    ) THEN
      RAISE EXCEPTION 'Diagnostic orders must target a valid patient account.' USING ERRCODE = '23503';
    END IF;

    IF NEW.referral_id IS NOT NULL THEN
      SELECT tr.patient_id, tr.diagnostic_center_id, tr.status
      INTO v_ref_patient, v_ref_center, v_ref_status
      FROM public.test_referrals tr
      WHERE tr.id = NEW.referral_id;

      IF v_ref_patient IS NULL THEN
        RAISE EXCEPTION 'Referenced referral does not exist.' USING ERRCODE = '23503';
      END IF;
      IF v_ref_patient <> NEW.patient_id OR v_ref_center IS DISTINCT FROM NEW.center_user_id THEN
        RAISE EXCEPTION 'Referral does not match the patient and diagnostic center on this order.' USING ERRCODE = '42501';
      END IF;
      IF v_ref_status IN ('completed', 'cancelled') THEN
        RAISE EXCEPTION 'Cannot create a diagnostic order for a % referral.', v_ref_status USING ERRCODE = '22023';
      END IF;
    END IF;

    -- Reject direct attempts to forge non-zero initial balance or pre-attached reports;
    -- payments must be recorded atomically via record_diagnostic_payment()
    IF NEW.paid_amount IS DISTINCT FROM 0
       OR NEW.payment_status IS DISTINCT FROM 'unpaid'
       OR NEW.fully_paid_at IS NOT NULL
       OR NEW.medical_report_id IS NOT NULL
       OR NEW.report_uploaded_at IS NOT NULL THEN
      RAISE EXCEPTION 'New diagnostic orders must start unpaid without pre-attached reports.' USING ERRCODE = '42501';
    END IF;
    NEW.paid_amount := 0;
    NEW.payment_status := 'unpaid';
    NEW.fully_paid_at := NULL;
    NEW.medical_report_id := NULL;
    NEW.report_uploaded_at := NULL;
    IF NEW.order_status NOT IN ('pending_payment', 'in_progress') THEN
      NEW.order_status := 'pending_payment';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE checks
  IF NEW.center_user_id IS DISTINCT FROM OLD.center_user_id
     OR NEW.patient_id IS DISTINCT FROM OLD.patient_id
     OR NEW.referral_id IS DISTINCT FROM OLD.referral_id
     OR NEW.source_type IS DISTINCT FROM OLD.source_type THEN
    RAISE EXCEPTION 'Diagnostic order ownership and linkage cannot be reassigned.' USING ERRCODE = '42501';
  END IF;

  IF NEW.total_price IS DISTINCT FROM OLD.total_price THEN
    IF OLD.paid_amount > 0 OR OLD.medical_report_id IS NOT NULL THEN
      RAISE EXCEPTION 'Total test price is locked once payments or reports exist.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF (NEW.paid_amount IS DISTINCT FROM OLD.paid_amount
      OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
      OR NEW.fully_paid_at IS DISTINCT FROM OLD.fully_paid_at)
     AND NOT COALESCE(v_in_payment_rpc, false) THEN
    RAISE EXCEPTION 'Payment balances and payment status must be updated through record_diagnostic_payment().' USING ERRCODE = '42501';
  END IF;

  -- Hard full-payment enforcement on report linkage or upload completion status
  IF NEW.medical_report_id IS NOT NULL OR NEW.order_status IN ('report_uploaded', 'completed') THEN
    IF NEW.payment_status <> 'fully_paid' OR NEW.paid_amount < NEW.total_price THEN
      RAISE EXCEPTION 'Report upload blocked: diagnostic test order must be fully paid first.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.order_status IS DISTINCT FROM OLD.order_status THEN
    IF NOT (
      (OLD.order_status = 'pending_payment' AND NEW.order_status IN ('in_progress', 'report_uploaded', 'cancelled'))
      OR (OLD.order_status = 'in_progress' AND NEW.order_status IN ('report_uploaded', 'cancelled'))
      OR (OLD.order_status = 'report_uploaded' AND NEW.order_status IN ('completed'))
    ) THEN
      RAISE EXCEPTION 'Invalid diagnostic order status transition from % to %.', OLD.order_status, NEW.order_status USING ERRCODE = '22023';
    END IF;
  END IF;

  IF NEW.order_status = 'cancelled' AND OLD.medical_report_id IS NOT NULL THEN
    RAISE EXCEPTION 'Cannot cancel an order after a diagnostic report has been uploaded.' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.protect_diagnostic_order_integrity() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_diagnostic_order_integrity ON public.diagnostic_test_orders;
CREATE TRIGGER trg_protect_diagnostic_order_integrity
  BEFORE INSERT OR UPDATE ON public.diagnostic_test_orders
  FOR EACH ROW
  EXECUTE FUNCTION private.protect_diagnostic_order_integrity();

-- 10b. Prevent forged or tampered ledger transactions
CREATE OR REPLACE FUNCTION private.protect_payment_transaction_immutability()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF COALESCE(current_setting('app.payment_rpc_active', true), '') IS DISTINCT FROM '1' THEN
      RAISE EXCEPTION 'Payment transactions must be created atomically via record_diagnostic_payment().' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Payment transaction history is immutable and cannot be modified or deleted.' USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION private.protect_payment_transaction_immutability() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_payment_transaction_immutability ON public.diagnostic_payment_transactions;
CREATE TRIGGER trg_protect_payment_transaction_immutability
  BEFORE INSERT OR UPDATE OR DELETE ON public.diagnostic_payment_transactions
  FOR EACH ROW
  EXECUTE FUNCTION private.protect_payment_transaction_immutability();

-- 10c. Atomic transactional RPC for recording initial, partial, or final payments
CREATE OR REPLACE FUNCTION public.record_diagnostic_payment(
  p_order_id UUID,
  p_amount NUMERIC,
  p_payment_method TEXT DEFAULT 'cash',
  p_transaction_reference TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_paid_at TIMESTAMPTZ DEFAULT now(),
  p_recorded_by UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.diagnostic_test_orders%ROWTYPE;
  v_actor UUID;
  v_clean_amount NUMERIC(12,2);
  v_due NUMERIC(12,2);
  v_new_paid NUMERIC(12,2);
  v_new_status TEXT;
  v_receipt TEXT;
  v_tx public.diagnostic_payment_transactions%ROWTYPE;
BEGIN
  IF private.is_privileged_db_context() THEN
    v_actor := COALESCE(p_recorded_by, auth.uid());
  ELSE
    v_actor := auth.uid();
  END IF;

  IF v_actor IS NULL OR NOT private.is_approved_diagnostic_center_user(v_actor) THEN
    RAISE EXCEPTION 'Only an approved diagnostic center can record payments.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.diagnostic_test_orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Diagnostic test order not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_order.center_user_id <> v_actor THEN
    RAISE EXCEPTION 'Not authorized to record payments for another diagnostic center order.' USING ERRCODE = '42501';
  END IF;

  IF v_order.order_status = 'cancelled' THEN
    RAISE EXCEPTION 'Cannot record payments on a cancelled order.' USING ERRCODE = '22023';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be greater than zero.' USING ERRCODE = '22023';
  END IF;

  v_clean_amount := round(p_amount, 2);
  IF v_clean_amount <> p_amount THEN
    RAISE EXCEPTION 'Payment amount cannot have more than two decimal places.' USING ERRCODE = '22023';
  END IF;

  v_due := v_order.total_price - v_order.paid_amount;
  IF v_due <= 0 THEN
    RAISE EXCEPTION 'Diagnostic test order is already fully paid.' USING ERRCODE = '22023';
  END IF;

  IF v_clean_amount > v_due THEN
    RAISE EXCEPTION 'Payment amount exceeds remaining due balance of %.', v_due USING ERRCODE = '22023';
  END IF;

  IF p_payment_method NOT IN ('cash', 'card', 'mobile_banking', 'bank_transfer', 'online_gateway', 'other') THEN
    RAISE EXCEPTION 'Unsupported payment method.' USING ERRCODE = '22023';
  END IF;

  v_new_paid := v_order.paid_amount + v_clean_amount;
  v_new_status := CASE
    WHEN v_new_paid = v_order.total_price THEN 'fully_paid'
    ELSE 'partially_paid'
  END;

  v_receipt := 'RCP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  PERFORM set_config('app.payment_rpc_active', '1', true);

  INSERT INTO public.diagnostic_payment_transactions (
    order_id,
    center_user_id,
    patient_id,
    amount,
    payment_method,
    transaction_reference,
    receipt_number,
    notes,
    recorded_by,
    balance_before,
    balance_after,
    paid_at
  )
  VALUES (
    v_order.id,
    v_order.center_user_id,
    v_order.patient_id,
    v_clean_amount,
    p_payment_method,
    NULLIF(btrim(p_transaction_reference), ''),
    v_receipt,
    NULLIF(btrim(p_notes), ''),
    v_actor,
    v_due,
    v_due - v_clean_amount,
    COALESCE(p_paid_at, now())
  )
  RETURNING * INTO v_tx;

  UPDATE public.diagnostic_test_orders
  SET paid_amount = v_new_paid,
      payment_status = v_new_status,
      fully_paid_at = CASE
        WHEN v_new_status = 'fully_paid' THEN COALESCE(v_order.fully_paid_at, now())
        ELSE NULL
      END,
      order_status = CASE
        WHEN v_order.order_status = 'pending_payment' AND v_new_paid > 0 THEN 'in_progress'
        ELSE v_order.order_status
      END,
      updated_at = now()
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  PERFORM set_config('app.payment_rpc_active', '0', true);

  RETURN jsonb_build_object(
    'order', to_jsonb(v_order),
    'transaction', to_jsonb(v_tx)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.record_diagnostic_payment(UUID, NUMERIC, TEXT, TEXT, TEXT, TIMESTAMPTZ, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_diagnostic_payment(UUID, NUMERIC, TEXT, TEXT, TEXT, TIMESTAMPTZ, UUID) TO authenticated, service_role;

-- 10d. Enforce payment & center authorization on medical_reports inserts
CREATE OR REPLACE FUNCTION private.validate_diagnostic_center_report_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.diagnostic_test_orders%ROWTYPE;
BEGIN
  -- Patient self-uploads (neither diagnostic_center_id nor diagnostic_order_id set) stay untouched
  IF NEW.diagnostic_center_id IS NULL AND NEW.diagnostic_order_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.diagnostic_center_id IS NULL OR NEW.diagnostic_order_id IS NULL THEN
    RAISE EXCEPTION 'Diagnostic center reports must link both diagnostic_center_id and diagnostic_order_id.' USING ERRCODE = '22023';
  END IF;

  IF NOT private.is_privileged_db_context() THEN
    IF auth.uid() IS DISTINCT FROM NEW.diagnostic_center_id THEN
      RAISE EXCEPTION 'Unauthorized diagnostic center report upload.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NOT private.is_approved_diagnostic_center_user(NEW.diagnostic_center_id) THEN
    RAISE EXCEPTION 'Diagnostic center account must be verified and approved before uploading reports.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.diagnostic_test_orders
  WHERE id = NEW.diagnostic_order_id
  FOR UPDATE;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Referenced diagnostic test order does not exist.' USING ERRCODE = '23503';
  END IF;

  IF v_order.center_user_id <> NEW.diagnostic_center_id OR v_order.patient_id <> NEW.user_id THEN
    RAISE EXCEPTION 'Diagnostic report patient/center must match the authorized order.' USING ERRCODE = '42501';
  END IF;

  IF v_order.order_status IN ('cancelled', 'completed') THEN
    RAISE EXCEPTION 'Cannot upload report for a % diagnostic order.', v_order.order_status USING ERRCODE = '22023';
  END IF;

  IF v_order.medical_report_id IS NOT NULL THEN
    RAISE EXCEPTION 'A diagnostic report is already uploaded for this test order.' USING ERRCODE = '23505';
  END IF;

  IF v_order.payment_status <> 'fully_paid' OR v_order.due_amount <> 0 THEN
    RAISE EXCEPTION 'Report upload blocked: diagnostic test order must be fully paid before uploading or publishing reports.' USING ERRCODE = '42501';
  END IF;

  IF NEW.file_path IS NULL OR NEW.file_path NOT LIKE (NEW.user_id::text || '/diagnostic/' || NEW.diagnostic_center_id::text || '/' || NEW.diagnostic_order_id::text || '/%') THEN
    RAISE EXCEPTION 'Diagnostic center reports must use the authorized private diagnostic storage path.' USING ERRCODE = '42501';
  END IF;

  NEW.uploaded_by := COALESCE(NEW.uploaded_by, NEW.diagnostic_center_id);
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.validate_diagnostic_center_report_insert() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_validate_diagnostic_center_report_insert ON public.medical_reports;
CREATE TRIGGER trg_validate_diagnostic_center_report_insert
  BEFORE INSERT ON public.medical_reports
  FOR EACH ROW
  EXECUTE FUNCTION private.validate_diagnostic_center_report_insert();

-- 10e. Update referral_reports ownership trigger so BOTH patient self-upload AND paid diagnostic center upload work safely
CREATE OR REPLACE FUNCTION private.validate_referral_report_ownership()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ref_patient UUID;
  v_ref_center UUID;
  v_ref_status TEXT;
  v_rep_user UUID;
  v_rep_center UUID;
  v_rep_order UUID;
  v_order_paid BOOLEAN := false;
BEGIN
  SELECT patient_id, diagnostic_center_id, status
  INTO v_ref_patient, v_ref_center, v_ref_status
  FROM public.test_referrals
  WHERE id = NEW.referral_id;

  IF v_ref_patient IS NULL THEN
    RAISE EXCEPTION 'Referenced test referral does not exist.' USING ERRCODE = '23503';
  END IF;

  IF v_ref_status IN ('completed', 'cancelled') THEN
    RAISE EXCEPTION 'Cannot attach reports to a % referral.', v_ref_status USING ERRCODE = '22023';
  END IF;

  SELECT user_id, diagnostic_center_id, diagnostic_order_id
  INTO v_rep_user, v_rep_center, v_rep_order
  FROM public.medical_reports
  WHERE id = NEW.medical_report_id;

  IF v_rep_user IS NULL THEN
    RAISE EXCEPTION 'Referenced medical report does not exist.' USING ERRCODE = '23503';
  END IF;

  IF v_rep_user <> v_ref_patient OR NEW.patient_id <> v_ref_patient THEN
    RAISE EXCEPTION 'Medical report and referral must belong to the same patient.' USING ERRCODE = '42501';
  END IF;

  IF NEW.uploaded_by = v_ref_patient THEN
    -- Block patient attaching another report to bypass an active unpaid diagnostic center order
    IF EXISTS (
      SELECT 1 FROM public.diagnostic_test_orders o
      WHERE o.referral_id = NEW.referral_id
        AND o.order_status <> 'cancelled'
        AND (o.payment_status <> 'fully_paid' OR o.due_amount <> 0)
    ) THEN
      RAISE EXCEPTION 'Cannot attach referral report while linked diagnostic center payment is incomplete.' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF v_ref_center IS NOT NULL
     AND NEW.uploaded_by = v_ref_center
     AND v_rep_center = v_ref_center
     AND v_rep_order IS NOT NULL THEN
    SELECT (payment_status = 'fully_paid' AND due_amount = 0 AND order_status <> 'cancelled')
    INTO v_order_paid
    FROM public.diagnostic_test_orders
    WHERE id = v_rep_order
      AND referral_id = NEW.referral_id
      AND center_user_id = v_ref_center;

    IF COALESCE(v_order_paid, false) THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'Report upload blocked: referral order at diagnostic center is not fully paid.' USING ERRCODE = '42501';
  END IF;

  RAISE EXCEPTION 'Medical report and referral must belong to the same patient.' USING ERRCODE = '42501';
END;
$$;

REVOKE ALL ON FUNCTION private.validate_referral_report_ownership() FROM PUBLIC, anon, authenticated;

-- 10f. Update referral state machine trigger supporting Pending -> Accepted -> In Progress -> Report Uploaded -> Completed
CREATE OR REPLACE FUNCTION private.enforce_referral_state_machine()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller_id UUID := auth.uid();
  v_has_report BOOLEAN := false;
  v_unpaid_center_order BOOLEAN := false;
  v_center_order_paid BOOLEAN := false;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status <> 'pending' THEN
      RAISE EXCEPTION 'New test referrals must start in pending status.' USING ERRCODE = '22023';
    END IF;
    IF NEW.diagnostic_center_id IS NOT NULL AND NOT private.is_approved_diagnostic_center_user(NEW.diagnostic_center_id) THEN
      RAISE EXCEPTION 'Selected diagnostic center must be verified and approved.' USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
  END IF;

  IF private.is_privileged_db_context() THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      IF NOT (
        (OLD.status = 'pending' AND NEW.status IN ('accepted', 'in_progress', 'result_uploaded', 'cancelled'))
        OR (OLD.status = 'accepted' AND NEW.status IN ('in_progress', 'result_uploaded', 'cancelled'))
        OR (OLD.status = 'in_progress' AND NEW.status IN ('result_uploaded', 'cancelled'))
        OR (OLD.status = 'result_uploaded' AND NEW.status IN ('completed', 'cancelled'))
      ) THEN
        RAISE EXCEPTION 'Invalid referral status transition from % to %.', OLD.status, NEW.status USING ERRCODE = '22023';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  -- Direct authenticated callers cannot reassign patient, doctor, or referral date
  IF NEW.patient_id IS DISTINCT FROM OLD.patient_id
     OR NEW.doctor_id IS DISTINCT FROM OLD.doctor_id
     OR NEW.referral_date IS DISTINCT FROM OLD.referral_date THEN
    RAISE EXCEPTION 'Cannot modify immutable referral ownership or referral date.' USING ERRCODE = '42501';
  END IF;

  -- Only the referring doctor can modify clinical order & review fields
  IF caller_id <> OLD.doctor_id THEN
    IF NEW.test_name IS DISTINCT FROM OLD.test_name
       OR NEW.test_category IS DISTINCT FROM OLD.test_category
       OR NEW.instructions IS DISTINCT FROM OLD.instructions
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

  -- Center selection governance: Patient may select an approved center ONLY when unassigned & pending
  IF NEW.diagnostic_center_id IS DISTINCT FROM OLD.diagnostic_center_id THEN
    IF caller_id = OLD.patient_id THEN
      IF OLD.diagnostic_center_id IS NOT NULL OR OLD.status <> 'pending' THEN
        RAISE EXCEPTION 'Diagnostic center cannot be changed after assignment or processing begins.' USING ERRCODE = '42501';
      END IF;
      IF NEW.diagnostic_center_id IS NULL OR NOT private.is_approved_diagnostic_center_user(NEW.diagnostic_center_id) THEN
        RAISE EXCEPTION 'Selected diagnostic center must be verified and approved.' USING ERRCODE = '22023';
      END IF;
      NEW.center_selected_at := COALESCE(NEW.center_selected_at, now());
    ELSIF caller_id = OLD.doctor_id AND OLD.status = 'pending' THEN
      IF NEW.diagnostic_center_id IS NOT NULL AND NOT private.is_approved_diagnostic_center_user(NEW.diagnostic_center_id) THEN
        RAISE EXCEPTION 'Selected diagnostic center must be verified and approved.' USING ERRCODE = '22023';
      END IF;
    ELSE
      RAISE EXCEPTION 'Not authorized to change diagnostic center assignment.' USING ERRCODE = '42501';
    END IF;
  ELSIF caller_id <> OLD.doctor_id AND NEW.diagnostic_center IS DISTINCT FROM OLD.diagnostic_center THEN
    IF NOT (caller_id = OLD.patient_id AND OLD.diagnostic_center_id IS NULL AND OLD.status = 'pending') THEN
      RAISE EXCEPTION 'Only the referring doctor can modify referral order or clinical review fields.' USING ERRCODE = '42501';
    END IF;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF OLD.status IN ('pending', 'accepted', 'in_progress') AND NEW.status IN ('accepted', 'in_progress') THEN
      IF caller_id IS DISTINCT FROM OLD.diagnostic_center_id OR NOT private.is_approved_diagnostic_center() THEN
        RAISE EXCEPTION 'Only the assigned approved diagnostic center can update referral processing status.' USING ERRCODE = '42501';
      END IF;
      IF NEW.status = 'accepted' AND OLD.status <> 'pending' THEN
        RAISE EXCEPTION 'Invalid referral status transition from % to %.', OLD.status, NEW.status USING ERRCODE = '22023';
      END IF;
      IF NEW.status = 'accepted' THEN
        NEW.accepted_at := COALESCE(NEW.accepted_at, now());
      ELSE
        NEW.accepted_at := COALESCE(OLD.accepted_at, NEW.accepted_at, now());
        NEW.in_progress_at := COALESCE(NEW.in_progress_at, now());
      END IF;

    ELSIF OLD.status IN ('pending', 'accepted', 'in_progress') AND NEW.status = 'result_uploaded' THEN
      SELECT EXISTS (
        SELECT 1 FROM public.referral_reports rr WHERE rr.referral_id = OLD.id
      ) INTO v_has_report;

      IF NOT v_has_report THEN
        RAISE EXCEPTION 'At least one medical report must be attached before marking result_uploaded.' USING ERRCODE = '22023';
      END IF;

      IF caller_id = OLD.patient_id THEN
        IF OLD.status <> 'pending' THEN
          RAISE EXCEPTION 'Invalid referral status transition from % to %.', OLD.status, NEW.status USING ERRCODE = '22023';
        END IF;
        SELECT EXISTS (
          SELECT 1 FROM public.diagnostic_test_orders o
          WHERE o.referral_id = OLD.id
            AND o.order_status <> 'cancelled'
            AND (o.payment_status <> 'fully_paid' OR o.due_amount <> 0)
        ) INTO v_unpaid_center_order;
        IF v_unpaid_center_order THEN
          RAISE EXCEPTION 'Report submission blocked until diagnostic center order is fully paid.' USING ERRCODE = '42501';
        END IF;
      ELSIF caller_id = OLD.diagnostic_center_id AND private.is_approved_diagnostic_center() THEN
        SELECT EXISTS (
          SELECT 1 FROM public.diagnostic_test_orders o
          WHERE o.referral_id = OLD.id
            AND o.center_user_id = OLD.diagnostic_center_id
            AND o.payment_status = 'fully_paid'
            AND o.due_amount = 0
            AND o.order_status <> 'cancelled'
        ) INTO v_center_order_paid;
        IF NOT v_center_order_paid THEN
          RAISE EXCEPTION 'Diagnostic center cannot mark result_uploaded until order is fully paid.' USING ERRCODE = '42501';
        END IF;
      ELSE
        RAISE EXCEPTION 'Only the patient or assigned diagnostic center can submit results for this referral.' USING ERRCODE = '42501';
      END IF;
      NEW.result_submitted_at := COALESCE(NEW.result_submitted_at, now());

    ELSIF OLD.status = 'result_uploaded' AND NEW.status = 'completed' THEN
      IF caller_id <> OLD.doctor_id THEN
        RAISE EXCEPTION 'Only the referring doctor can mark a referral completed.' USING ERRCODE = '42501';
      END IF;
      NEW.reviewed_at := COALESCE(NEW.reviewed_at, now());
      NEW.completed_at := COALESCE(NEW.completed_at, now());

    ELSIF OLD.status IN ('pending', 'accepted', 'in_progress', 'result_uploaded') AND NEW.status = 'cancelled' THEN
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

-- ------------------------------------------------------------------------------
-- 11. EXPLICIT DATA API GRANTS & RLS POLICIES
-- ------------------------------------------------------------------------------
REVOKE ALL ON public.diagnostic_centers FROM anon, authenticated;
REVOKE ALL ON public.diagnostic_center_patients FROM anon, authenticated;
REVOKE ALL ON public.diagnostic_test_catalog FROM anon, authenticated;
REVOKE ALL ON public.diagnostic_test_orders FROM anon, authenticated;
REVOKE ALL ON public.diagnostic_payment_transactions FROM anon, authenticated;

GRANT SELECT, INSERT, UPDATE ON public.diagnostic_centers TO authenticated;
GRANT ALL ON public.diagnostic_centers TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.diagnostic_center_patients TO authenticated;
GRANT ALL ON public.diagnostic_center_patients TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.diagnostic_test_catalog TO authenticated;
GRANT ALL ON public.diagnostic_test_catalog TO service_role;

GRANT SELECT, INSERT, UPDATE ON public.diagnostic_test_orders TO authenticated;
GRANT ALL ON public.diagnostic_test_orders TO service_role;

-- Append-only transactions: clients only SELECT; writes happen solely via record_diagnostic_payment()
GRANT SELECT ON public.diagnostic_payment_transactions TO authenticated;
GRANT ALL ON public.diagnostic_payment_transactions TO service_role;

ALTER TABLE public.diagnostic_centers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostic_center_patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostic_test_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostic_test_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diagnostic_payment_transactions ENABLE ROW LEVEL SECURITY;

-- 11a. diagnostic_centers RLS (own center + admin only; registration_number never exposed broadly)
DROP POLICY IF EXISTS "Diagnostic centers can view their own profile" ON public.diagnostic_centers;
CREATE POLICY "Diagnostic centers can view their own profile"
  ON public.diagnostic_centers FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id OR (SELECT private.is_admin()));

DROP POLICY IF EXISTS "Diagnostic centers can update their own profile" ON public.diagnostic_centers;
CREATE POLICY "Diagnostic centers can update their own profile"
  ON public.diagnostic_centers FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Admins can update diagnostic center verification" ON public.diagnostic_centers;
CREATE POLICY "Admins can update diagnostic center verification"
  ON public.diagnostic_centers FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- 11b. diagnostic_center_patients RLS
DROP POLICY IF EXISTS "Approved centers can view their associated patients" ON public.diagnostic_center_patients;
CREATE POLICY "Approved centers can view their associated patients"
  ON public.diagnostic_center_patients FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Patients can view diagnostic center associations" ON public.diagnostic_center_patients;
CREATE POLICY "Patients can view diagnostic center associations"
  ON public.diagnostic_center_patients FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id);

DROP POLICY IF EXISTS "Approved centers can associate their patients" ON public.diagnostic_center_patients;
CREATE POLICY "Approved centers can associate their patients"
  ON public.diagnostic_center_patients FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Approved centers can update their patient notes" ON public.diagnostic_center_patients;
CREATE POLICY "Approved centers can update their patient notes"
  ON public.diagnostic_center_patients FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()))
  WITH CHECK ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

-- 11c. Scoped patient profile access for approved diagnostic centers
DROP POLICY IF EXISTS "Approved diagnostic centers can view associated patient profile" ON public.profiles;
CREATE POLICY "Approved diagnostic centers can view associated patient profile"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    role = 'patient'
    AND (SELECT private.has_diagnostic_center_patient_access(id))
  );

-- 11d. diagnostic_test_catalog RLS
DROP POLICY IF EXISTS "Authenticated users can view active tests from approved centers" ON public.diagnostic_test_catalog;
CREATE POLICY "Authenticated users can view active tests from approved centers"
  ON public.diagnostic_test_catalog FOR SELECT
  TO authenticated
  USING (
    ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()))
    OR (is_active = true AND (SELECT private.is_approved_diagnostic_center_user(center_user_id)))
  );

DROP POLICY IF EXISTS "Approved centers can manage their own test catalog" ON public.diagnostic_test_catalog;
CREATE POLICY "Approved centers can manage their own test catalog"
  ON public.diagnostic_test_catalog FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Approved centers can update their own test catalog" ON public.diagnostic_test_catalog;
CREATE POLICY "Approved centers can update their own test catalog"
  ON public.diagnostic_test_catalog FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()))
  WITH CHECK ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Approved centers can delete their own test catalog" ON public.diagnostic_test_catalog;
CREATE POLICY "Approved centers can delete their own test catalog"
  ON public.diagnostic_test_catalog FOR DELETE
  TO authenticated
  USING ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

-- 11e. diagnostic_test_orders RLS
DROP POLICY IF EXISTS "Approved centers can view their own diagnostic orders" ON public.diagnostic_test_orders;
CREATE POLICY "Approved centers can view their own diagnostic orders"
  ON public.diagnostic_test_orders FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Patients can view their own diagnostic orders" ON public.diagnostic_test_orders;
CREATE POLICY "Patients can view their own diagnostic orders"
  ON public.diagnostic_test_orders FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id);

DROP POLICY IF EXISTS "Approved connected doctors can view linked patient diagnostic orders" ON public.diagnostic_test_orders;
CREATE POLICY "Approved connected doctors can view linked patient diagnostic orders"
  ON public.diagnostic_test_orders FOR SELECT
  TO authenticated
  USING (
    (SELECT auth.uid()) = doctor_id
    AND (SELECT private.has_active_doctor_connection(patient_id))
  );

DROP POLICY IF EXISTS "Approved centers can create diagnostic orders" ON public.diagnostic_test_orders;
CREATE POLICY "Approved centers can create diagnostic orders"
  ON public.diagnostic_test_orders FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Approved centers can update their own diagnostic orders" ON public.diagnostic_test_orders;
CREATE POLICY "Approved centers can update their own diagnostic orders"
  ON public.diagnostic_test_orders FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()))
  WITH CHECK ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

-- 11f. diagnostic_payment_transactions RLS (SELECT only; mutations via atomic RPC)
DROP POLICY IF EXISTS "Approved centers can view their own payment transactions" ON public.diagnostic_payment_transactions;
CREATE POLICY "Approved centers can view their own payment transactions"
  ON public.diagnostic_payment_transactions FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = center_user_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Patients can view their own payment transactions" ON public.diagnostic_payment_transactions;
CREATE POLICY "Patients can view their own payment transactions"
  ON public.diagnostic_payment_transactions FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = patient_id);

-- 11g. Diagnostic Center scoped access on test_referrals & referral_reports
DROP POLICY IF EXISTS "Approved centers can view referrals assigned to them" ON public.test_referrals;
CREATE POLICY "Approved centers can view referrals assigned to them"
  ON public.test_referrals FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = diagnostic_center_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Approved centers can process referrals assigned to them" ON public.test_referrals;
CREATE POLICY "Approved centers can process referrals assigned to them"
  ON public.test_referrals FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = diagnostic_center_id AND (SELECT private.is_approved_diagnostic_center()))
  WITH CHECK ((SELECT auth.uid()) = diagnostic_center_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Approved centers can view referral links they uploaded" ON public.referral_reports;
CREATE POLICY "Approved centers can view referral links they uploaded"
  ON public.referral_reports FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_approved_diagnostic_center())
    AND EXISTS (
      SELECT 1 FROM public.test_referrals tr
      WHERE tr.id = referral_reports.referral_id
        AND tr.diagnostic_center_id = (SELECT auth.uid())
        AND tr.patient_id = referral_reports.patient_id
    )
  );

DROP POLICY IF EXISTS "Approved centers can attach paid reports to assigned referrals" ON public.referral_reports;
CREATE POLICY "Approved centers can attach paid reports to assigned referrals"
  ON public.referral_reports FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = uploaded_by
    AND (SELECT private.is_approved_diagnostic_center())
    AND EXISTS (
      SELECT 1 FROM public.test_referrals tr
      WHERE tr.id = referral_reports.referral_id
        AND tr.diagnostic_center_id = (SELECT auth.uid())
        AND tr.patient_id = referral_reports.patient_id
    )
  );

-- 11h. Diagnostic Center scoped access on medical_reports & test_results (own uploaded reports only)
DROP POLICY IF EXISTS "Approved centers can view reports they uploaded" ON public.medical_reports;
CREATE POLICY "Approved centers can view reports they uploaded"
  ON public.medical_reports FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = diagnostic_center_id AND (SELECT private.is_approved_diagnostic_center()));

DROP POLICY IF EXISTS "Approved centers can upload reports for fully paid orders" ON public.medical_reports;
CREATE POLICY "Approved centers can upload reports for fully paid orders"
  ON public.medical_reports FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT auth.uid()) = diagnostic_center_id
    AND (SELECT auth.uid()) = uploaded_by
    AND diagnostic_order_id IS NOT NULL
    AND (SELECT private.is_diagnostic_order_fully_paid(diagnostic_order_id, (SELECT auth.uid()), user_id))
  );

DROP POLICY IF EXISTS "Approved centers can view test results for reports they uploaded" ON public.test_results;
CREATE POLICY "Approved centers can view test results for reports they uploaded"
  ON public.test_results FOR SELECT
  TO authenticated
  USING (
    (SELECT private.is_approved_diagnostic_center())
    AND EXISTS (
      SELECT 1 FROM public.medical_reports mr
      WHERE mr.id = test_results.report_id
        AND mr.user_id = test_results.user_id
        AND mr.diagnostic_center_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Approved centers can insert test results for reports they uploaded" ON public.test_results;
CREATE POLICY "Approved centers can insert test results for reports they uploaded"
  ON public.test_results FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT private.is_approved_diagnostic_center())
    AND EXISTS (
      SELECT 1 FROM public.medical_reports mr
      WHERE mr.id = test_results.report_id
        AND mr.user_id = test_results.user_id
        AND mr.diagnostic_center_id = (SELECT auth.uid())
    )
  );

-- ------------------------------------------------------------------------------
-- 12. PRIVATE STORAGE SECURITY POLICIES (medical-reports bucket)
-- ------------------------------------------------------------------------------
-- New path convention:
--   Diagnostic center uploaded reports: {patient_id}/diagnostic/{center_user_id}/{order_id}/{filename}

DROP POLICY IF EXISTS "Patients can upload their own medical report files" ON storage.objects;
CREATE POLICY "Patients can upload their own medical report files"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
    AND COALESCE((storage.foldername(name))[2], '') NOT IN ('prescriptions', 'diagnostic')
  );

DROP POLICY IF EXISTS "Patients can update their own medical report files" ON storage.objects;
CREATE POLICY "Patients can update their own medical report files"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
    AND COALESCE((storage.foldername(name))[2], '') NOT IN ('prescriptions', 'diagnostic')
  )
  WITH CHECK (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
    AND COALESCE((storage.foldername(name))[2], '') NOT IN ('prescriptions', 'diagnostic')
  );

DROP POLICY IF EXISTS "Patients can delete their own medical report files" ON storage.objects;
CREATE POLICY "Patients can delete their own medical report files"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[1] = ((SELECT auth.uid())::text)
    AND COALESCE((storage.foldername(name))[2], '') NOT IN ('prescriptions', 'diagnostic')
  );

-- Approved centers can upload report files ONLY when order is fully paid
DROP POLICY IF EXISTS "Approved diagnostic centers can upload files for fully paid orders" ON storage.objects;
CREATE POLICY "Approved diagnostic centers can upload files for fully paid orders"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[2] = 'diagnostic'
    AND (storage.foldername(name))[3] = ((SELECT auth.uid())::text)
    AND (SELECT private.is_diagnostic_order_fully_paid(
      private.try_parse_uuid((storage.foldername(name))[4]),
      (SELECT auth.uid()),
      private.try_parse_uuid((storage.foldername(name))[1])
    ))
  );

-- Approved centers can view ONLY diagnostic files they uploaded
DROP POLICY IF EXISTS "Approved diagnostic centers can view files they uploaded" ON storage.objects;
CREATE POLICY "Approved diagnostic centers can view files they uploaded"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (storage.foldername(name))[2] = 'diagnostic'
    AND (storage.foldername(name))[3] = ((SELECT auth.uid())::text)
    AND (SELECT private.is_approved_diagnostic_center())
  );
