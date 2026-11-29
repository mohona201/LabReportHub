-- ==============================================================================
-- LabReportHub — Admin Role Governance, Account Security & Schema Hardening
-- Version: 20261130000000 (Additive Migration stacked on 20261030, 20261122, 20261129)
-- Target: Supabase / PostgreSQL 15+
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. PROFILE GOVERNANCE, ACCOUNT STATUS & MANDATORY PASSWORD-CHANGE COLUMNS
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'patient',
  ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_reason TEXT,
  ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS deactivation_reason TEXT,
  ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS password_changed_at TIMESTAMPTZ;

DO $$
BEGIN
  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_role_check CHECK (
      role IN ('patient', 'doctor', 'admin', 'diagnostic_center')
    );

  ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_account_status_check;
  ALTER TABLE public.profiles
    ADD CONSTRAINT profiles_account_status_check CHECK (
      account_status IN ('active', 'suspended', 'deactivated')
    );
END $$;

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_account_status ON public.profiles(account_status);
CREATE INDEX IF NOT EXISTS idx_profiles_must_change_password
  ON public.profiles(must_change_password)
  WHERE must_change_password = true;

-- ------------------------------------------------------------------------------
-- 2. ANTI-ESCALATION & LAST-ACTIVE-ADMIN DATABASE PROTECTION TRIGGERS
-- ------------------------------------------------------------------------------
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
    NEW.account_status := 'active';
    NEW.suspended_at := NULL;
    NEW.suspended_reason := NULL;
    NEW.deactivated_at := NULL;
    NEW.deactivation_reason := NULL;
    NEW.must_change_password := false;
    NEW.password_changed_at := NULL;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Insufficient privileges to modify account role.' USING ERRCODE = '42501';
    END IF;

    IF NEW.account_status IS DISTINCT FROM OLD.account_status
       OR NEW.suspended_at IS DISTINCT FROM OLD.suspended_at
       OR NEW.suspended_reason IS DISTINCT FROM OLD.suspended_reason
       OR NEW.deactivated_at IS DISTINCT FROM OLD.deactivated_at
       OR NEW.deactivation_reason IS DISTINCT FROM OLD.deactivation_reason
       OR NEW.must_change_password IS DISTINCT FROM OLD.must_change_password
       OR NEW.password_changed_at IS DISTINCT FROM OLD.password_changed_at THEN
      RAISE EXCEPTION 'Insufficient privileges to modify account status or security flags.' USING ERRCODE = '42501';
    END IF;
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

-- Protect the last active administrator from accidental deletion, suspension, or demotion
CREATE OR REPLACE FUNCTION private.protect_last_active_admin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_other_active_admins INT;
BEGIN
  IF OLD.role = 'admin' AND COALESCE(OLD.account_status, 'active') = 'active' THEN
    IF TG_OP = 'DELETE'
       OR NEW.role IS DISTINCT FROM 'admin'
       OR COALESCE(NEW.account_status, 'active') <> 'active' THEN
      SELECT count(*)::int INTO v_other_active_admins
      FROM public.profiles p
      WHERE p.id <> OLD.id
        AND p.role = 'admin'
        AND COALESCE(p.account_status, 'active') = 'active';

      IF COALESCE(v_other_active_admins, 0) < 1 THEN
        RAISE EXCEPTION 'Cannot demote, suspend, deactivate, or delete the last active administrator.' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_last_active_admin ON public.profiles;
CREATE TRIGGER trg_protect_last_active_admin
  BEFORE UPDATE OR DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION private.protect_last_active_admin();

REVOKE ALL ON FUNCTION private.protect_last_active_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.protect_last_active_admin() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 3. HARDENED ADMIN & ACTIVE-ACCOUNT SECURITY HELPERS (Non-Recursive SECURITY DEFINER)
-- ------------------------------------------------------------------------------
-- Admin helper strictly inspects server-governed public.profiles columns (never user_metadata)
-- and revokes admin DB access while must_change_password = true or account is suspended/deactivated.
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
      AND COALESCE(p.account_status, 'active') = 'active'
      AND COALESCE(p.must_change_password, false) = false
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
      AND COALESCE(p.account_status, 'active') = 'active'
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
      AND COALESCE(p.account_status, 'active') = 'active'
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
      AND COALESCE(p.account_status, 'active') = 'active'
      AND dp.verification_status = 'approved'
  );
$$;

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
      AND COALESCE(p.account_status, 'active') = 'active'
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
      AND COALESCE(p.account_status, 'active') = 'active'
      AND dc.verification_status = 'approved'
  );
$$;

-- Align doctor verification trigger with diagnostic center trigger so active verified admins are supported
CREATE OR REPLACE FUNCTION private.protect_doctor_verification_columns()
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

REVOKE ALL ON FUNCTION private.protect_doctor_verification_columns() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.protect_doctor_verification_columns() TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 4. IMMUTABLE FINANCIAL ADJUSTMENT & REVERSAL SUPPORT (NO SILENT EDITS/DELETES)
-- ------------------------------------------------------------------------------
ALTER TABLE public.diagnostic_payment_transactions
  ADD COLUMN IF NOT EXISTS transaction_type TEXT NOT NULL DEFAULT 'payment',
  ADD COLUMN IF NOT EXISTS related_transaction_id UUID REFERENCES public.diagnostic_payment_transactions(id) ON DELETE SET NULL;

DO $$
DECLARE
  v_con RECORD;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.diagnostic_payment_transactions'::regclass
      AND contype = 'c'
      AND (
        pg_get_constraintdef(oid) ILIKE '%amount >%'
        OR conname IN ('diagnostic_payment_transactions_amount_check', 'chk_dpay_amount_nonzero_by_type')
      )
  LOOP
    EXECUTE format('ALTER TABLE public.diagnostic_payment_transactions DROP CONSTRAINT IF EXISTS %I', v_con.conname);
  END LOOP;

  ALTER TABLE public.diagnostic_payment_transactions
    DROP CONSTRAINT IF EXISTS diagnostic_payment_transactions_transaction_type_check;
  ALTER TABLE public.diagnostic_payment_transactions
    ADD CONSTRAINT diagnostic_payment_transactions_transaction_type_check CHECK (
      transaction_type IN ('payment', 'adjustment', 'reversal')
    );

  ALTER TABLE public.diagnostic_payment_transactions
    ADD CONSTRAINT chk_dpay_amount_nonzero_by_type CHECK (
      (transaction_type = 'payment' AND amount > 0)
      OR (transaction_type = 'reversal' AND amount < 0)
      OR (transaction_type = 'adjustment' AND amount <> 0)
    );
END $$;

CREATE INDEX IF NOT EXISTS idx_dpay_related_tx
  ON public.diagnostic_payment_transactions(related_transaction_id)
  WHERE related_transaction_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.record_diagnostic_payment_adjustment(
  p_order_id UUID,
  p_amount NUMERIC,
  p_transaction_type TEXT DEFAULT 'adjustment',
  p_payment_method TEXT DEFAULT 'other',
  p_transaction_reference TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_related_transaction_id UUID DEFAULT NULL,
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
  v_due_before NUMERIC(12,2);
  v_new_paid NUMERIC(12,2);
  v_new_status TEXT;
  v_receipt TEXT;
  v_tx public.diagnostic_payment_transactions%ROWTYPE;
BEGIN
  IF private.is_privileged_db_context() THEN
    v_actor := COALESCE(p_recorded_by, auth.uid());
    IF v_actor IS NULL THEN
      SELECT id INTO v_actor
      FROM public.profiles
      WHERE role = 'admin' AND COALESCE(account_status, 'active') = 'active'
      ORDER BY created_at ASC
      LIMIT 1;
    END IF;
  ELSE
    IF NOT private.is_admin() THEN
      RAISE EXCEPTION 'Only an active administrator can record payment adjustments or reversals.' USING ERRCODE = '42501';
    END IF;
    v_actor := auth.uid();
  END IF;

  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Acting administrator identity is required.' USING ERRCODE = '42501';
  END IF;

  IF p_transaction_type NOT IN ('adjustment', 'reversal') THEN
    RAISE EXCEPTION 'Transaction type must be adjustment or reversal.' USING ERRCODE = '22023';
  END IF;

  IF p_amount IS NULL OR p_amount = 0 THEN
    RAISE EXCEPTION 'Adjustment or reversal amount cannot be zero.' USING ERRCODE = '22023';
  END IF;

  v_clean_amount := round(p_amount, 2);
  IF v_clean_amount <> p_amount THEN
    RAISE EXCEPTION 'Amount cannot have more than two decimal places.' USING ERRCODE = '22023';
  END IF;

  IF p_transaction_type = 'reversal' AND v_clean_amount > 0 THEN
    v_clean_amount := -v_clean_amount;
  END IF;

  IF p_payment_method NOT IN ('cash', 'card', 'mobile_banking', 'bank_transfer', 'online_gateway', 'other') THEN
    RAISE EXCEPTION 'Unsupported payment method.' USING ERRCODE = '22023';
  END IF;

  IF NULLIF(btrim(COALESCE(p_notes, '')), '') IS NULL THEN
    RAISE EXCEPTION 'An administrative reason note is required for financial corrections.' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_order
  FROM public.diagnostic_test_orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Diagnostic test order not found.' USING ERRCODE = 'P0002';
  END IF;

  v_due_before := v_order.total_price - v_order.paid_amount;
  v_new_paid := v_order.paid_amount + v_clean_amount;

  IF v_new_paid < 0 OR v_new_paid > v_order.total_price THEN
    RAISE EXCEPTION 'Adjusted paid balance (%) must remain between 0 and total price (%).', v_new_paid, v_order.total_price USING ERRCODE = '22023';
  END IF;

  IF v_order.medical_report_id IS NOT NULL AND v_new_paid < v_order.total_price THEN
    RAISE EXCEPTION 'Cannot reduce paid balance below total price after a diagnostic report has been linked.' USING ERRCODE = '22023';
  END IF;

  v_new_status := CASE
    WHEN v_new_paid = 0 THEN 'unpaid'
    WHEN v_new_paid = v_order.total_price THEN 'fully_paid'
    ELSE 'partially_paid'
  END;

  v_receipt := CASE WHEN p_transaction_type = 'reversal' THEN 'REV-' ELSE 'ADJ-' END
    || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  PERFORM set_config('app.payment_rpc_active', '1', true);

  INSERT INTO public.diagnostic_payment_transactions (
    order_id,
    center_user_id,
    patient_id,
    amount,
    payment_method,
    transaction_type,
    related_transaction_id,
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
    p_transaction_type,
    p_related_transaction_id,
    NULLIF(btrim(p_transaction_reference), ''),
    v_receipt,
    btrim(p_notes),
    v_actor,
    v_due_before,
    v_order.total_price - v_new_paid,
    now()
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
        WHEN v_order.order_status = 'in_progress' AND v_new_paid = 0 AND v_order.medical_report_id IS NULL THEN 'pending_payment'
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

REVOKE ALL ON FUNCTION public.record_diagnostic_payment_adjustment(UUID, NUMERIC, TEXT, TEXT, TEXT, TEXT, UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_diagnostic_payment_adjustment(UUID, NUMERIC, TEXT, TEXT, TEXT, TEXT, UUID, UUID) TO authenticated, service_role;

-- ------------------------------------------------------------------------------
-- 5. COMPREHENSIVE ADMIN RLS POLICIES ACROSS PLATFORM DATA (NON-RECURSIVE)
-- ------------------------------------------------------------------------------

-- profiles
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "Admins can update non-governance profile fields" ON public.profiles;
CREATE POLICY "Admins can update non-governance profile fields"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- doctor_profiles
DROP POLICY IF EXISTS "Admins can insert doctor profiles" ON public.doctor_profiles;
CREATE POLICY "Admins can insert doctor profiles"
  ON public.doctor_profiles FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

-- diagnostic_centers
DROP POLICY IF EXISTS "Admins can insert diagnostic centers" ON public.diagnostic_centers;
CREATE POLICY "Admins can insert diagnostic centers"
  ON public.diagnostic_centers FOR INSERT
  TO authenticated
  WITH CHECK ((SELECT private.is_admin()));

-- medical_reports
DROP POLICY IF EXISTS "Admins can manage all medical reports" ON public.medical_reports;
CREATE POLICY "Admins can manage all medical reports"
  ON public.medical_reports FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- test_results
DROP POLICY IF EXISTS "Admins can manage all test results" ON public.test_results;
CREATE POLICY "Admins can manage all test results"
  ON public.test_results FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- vaccine_records
DROP POLICY IF EXISTS "Admins can manage all vaccine records" ON public.vaccine_records;
CREATE POLICY "Admins can manage all vaccine records"
  ON public.vaccine_records FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- reminders
DROP POLICY IF EXISTS "Admins can manage all reminders" ON public.reminders;
CREATE POLICY "Admins can manage all reminders"
  ON public.reminders FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- notifications (ensure INSERT granted to authenticated for admin announcements too)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;
DROP POLICY IF EXISTS "Admins can manage all notifications" ON public.notifications;
CREATE POLICY "Admins can manage all notifications"
  ON public.notifications FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- doctor_patient_connections
DROP POLICY IF EXISTS "Admins can manage all connections" ON public.doctor_patient_connections;
CREATE POLICY "Admins can manage all connections"
  ON public.doctor_patient_connections FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- prescriptions (admin read/correct/archive oversight)
DROP POLICY IF EXISTS "Admins can view and manage prescriptions" ON public.prescriptions;
CREATE POLICY "Admins can view and manage prescriptions"
  ON public.prescriptions FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- test_referrals, referral_reports, referral_review_notes
DROP POLICY IF EXISTS "Admins can manage all test referrals" ON public.test_referrals;
CREATE POLICY "Admins can manage all test referrals"
  ON public.test_referrals FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "Admins can manage all referral reports" ON public.referral_reports;
CREATE POLICY "Admins can manage all referral reports"
  ON public.referral_reports FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "Admins can manage all referral review notes" ON public.referral_review_notes;
CREATE POLICY "Admins can manage all referral review notes"
  ON public.referral_review_notes FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- diagnostic_center_patients, diagnostic_test_catalog, diagnostic_test_orders
DROP POLICY IF EXISTS "Admins can manage diagnostic center patients" ON public.diagnostic_center_patients;
CREATE POLICY "Admins can manage diagnostic center patients"
  ON public.diagnostic_center_patients FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "Admins can manage all diagnostic test catalog entries" ON public.diagnostic_test_catalog;
CREATE POLICY "Admins can manage all diagnostic test catalog entries"
  ON public.diagnostic_test_catalog FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

DROP POLICY IF EXISTS "Admins can manage all diagnostic test orders" ON public.diagnostic_test_orders;
CREATE POLICY "Admins can manage all diagnostic test orders"
  ON public.diagnostic_test_orders FOR ALL
  TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));

-- diagnostic_payment_transactions (STRICTLY READ-ONLY / APPEND-ONLY; NO UPDATE/DELETE POLICY)
DROP POLICY IF EXISTS "Admins can view all payment transactions" ON public.diagnostic_payment_transactions;
CREATE POLICY "Admins can view all payment transactions"
  ON public.diagnostic_payment_transactions FOR SELECT
  TO authenticated
  USING ((SELECT private.is_admin()));

-- storage.objects (admins can inspect private files for support/compliance without exposing public buckets)
DROP POLICY IF EXISTS "Admins can view all medical report storage files" ON storage.objects;
CREATE POLICY "Admins can view all medical report storage files"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'medical-reports'
    AND (SELECT private.is_admin())
  );

-- ------------------------------------------------------------------------------
-- 6. RELOAD POSTGREST SCHEMA CACHE
-- ------------------------------------------------------------------------------
NOTIFY pgrst, 'reload schema';
