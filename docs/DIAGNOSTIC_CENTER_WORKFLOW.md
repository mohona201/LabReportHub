# Diagnostic Center & Doctor-Directed Test Management Architecture

LabReportHub introduces `diagnostic_center` as a fourth strict role alongside `patient`, `doctor`, and `admin` via the additive SQL migration [`supabase/migrations/20261129000000_diagnostic_center_workflow.sql`](file:///f:/Code/LabReportHub/supabase/migrations/20261129000000_diagnostic_center_workflow.sql) (stacked cleanly on `20261030` and `20261122`).

---

## 1. Role Permissions & Isolation Matrix

| Role | Default / Verification | Capabilities | Hard Isolation & Restrictions |
| :--- | :--- | :--- | :--- |
| `diagnostic_center` | Provisioned via `POST /api/diagnostic-center` (`pending_verification` initially) | Once `approved` by Admin: maintain center profile & test catalog pricing; search existing patients or provision real walk-in LabReportHub patient accounts; receive doctor referrals (Doctor-assigned or Patient-selected); accept/advance referrals (`pending` -> `accepted` -> `in_progress`); create billing orders; record partial/full payments via atomic RPC; upload verified PDF/Image reports once orders reach `fully_paid` (`due_amount = 0`). | Cannot view or access unassociated patients, other centers' orders/payments/referrals, or upload/publish diagnostic reports on any unpaid or partially paid order. Cannot alter `verification_status` or `profiles.role`. |
| `doctor` | Must be `approved` with active patient connection | Issue test referrals either directly to an approved Diagnostic Center (**Scenario A**) or leave unassigned for patient choice (**Scenario B**); track `accepted` / `in_progress` / `result_uploaded` / `completed` status and billing payment progress; view uploaded diagnostic reports and inspect files via `/api/files/signed-url`. | Cannot manipulate diagnostic billing, payment ledgers, or mark orders paid. Read-only on patient reports; restricted to actively connected patients. |
| `patient` | Default signup role (`handle_new_user`) | Browse `list_approved_diagnostic_centers()`, select an approved Diagnostic Center on unassigned referrals (**Scenario B**), view order pricing, paid amounts, due balances, and immutable payment receipts, view and compare published diagnostic center reports in **My Reports** / **Compare Reports**. | Cannot modify center billing balances, bypass unpaid order locks (`referral_reports` blocks upload while center order has due > 0), or delete/overwrite center-owned `diagnostic/` storage files. |
| `admin` | Assigned manually via operator script | Approve, reject, or suspend both Doctors and Diagnostic Centers (`POST /api/admin/doctors` with `entityType` or `scripts/verify-doctor.js`). | Governed by privileged secret / DB admin verification; actions recorded in `audit_logs`. |

---

## 2. Diagnostic Test Payment System & Invariants

All billing charges, installment payments, and dues live in:
- `public.diagnostic_test_orders` (`total_price`, `paid_amount`, computed `due_amount GENERATED ALWAYS AS (total_price - paid_amount) STORED`, `payment_status IN ('unpaid', 'partially_paid', 'fully_paid')`, `order_status`, `medical_report_id`).
- `public.diagnostic_payment_transactions` (append-only immutable receipts: `receipt_number`, `amount`, `payment_method`, `transaction_reference`, `balance_before`, `balance_after`, `paid_at`).

### Financial & Integrity Rules Enforced at Database + API Layers
1. **Computed Due Formula:** `due_amount = total_price - paid_amount` is a stored generated PostgreSQL column (`CHECK (paid_amount >= 0 AND paid_amount <= total_price)`).
2. **Atomic Transactional Payments:** All payments execute solely through `public.record_diagnostic_payment(...)` (`SECURITY DEFINER` with `SELECT ... FOR UPDATE` row locking). Negative payments, zero payments, >2 decimal places, cancelled orders, and overpayments (`amount > due`) are rejected.
3. **Immutable Ledger:** `trg_protect_payment_transaction_immutability` + revoked `INSERT`/`UPDATE`/`DELETE` table grants block manual receipt forgery, mutation, or deletion (even under `service_role`).
4. **Tamper-Proof Order Balances:** `trg_protect_diagnostic_order_integrity` rejects direct `UPDATE` statements touching `paid_amount`, `payment_status`, or `fully_paid_at` outside `record_diagnostic_payment()`, and locks `total_price` once payments or reports exist.
5. **Multi-Layer Hard Lock Until Fully Paid:**
   - `storage.objects` `INSERT` policy checks `private.is_diagnostic_order_fully_paid()` for `{patient_id}/diagnostic/{center_user_id}/{order_id}/{filename}`.
   - `medical_reports` RLS policy and `trg_validate_diagnostic_center_report_insert` reject inserts unless `payment_status = 'fully_paid'` AND `due_amount = 0`.
   - `diagnostic_test_orders` check constraint and trigger block linking `medical_report_id` or entering `report_uploaded` / `completed` while unpaid.
   - `referral_reports` & `enforce_referral_state_machine` block marking referrals `result_uploaded` or bypassing unpaid linked center orders.

---

## 3. Supported Test Workflows

- **Scenario A (Doctor Assigns Center):** Approved Doctor selects an approved Diagnostic Center from `list_approved_diagnostic_centers()` in `CreateReferralModal`. Center sees the referral immediately under **Referrals** (`/diagnostic-center/referrals`), accepts it (`accepted` / `in_progress`), creates the priced billing order, records payment(s) until `fully_paid`, and uploads the final PDF/image report.
- **Scenario B (Patient Selects Center):** Doctor leaves Diagnostic Center unassigned. Patient opens **Test Referrals** (`/referrals`), selects an approved Diagnostic Center (`POST /api/referrals` `action: 'select_center'`), and tracks center acceptance, order dues, and payment receipts. Center receives the assignment only after patient selection.
- **Scenario C (Walk-In Patient / Manual Center Order):** Approved Center searches existing patients (`GET /api/diagnostic-center?action=patients&q=...`) or creates a real LabReportHub patient identity (`POST /api/diagnostic-center` `action: 'create_patient'`, provisioning `auth.users` + `profiles` + `diagnostic_center_patients`), adds a manual or catalog test order (`POST /api/diagnostic-orders`), records payments, and publishes the report into `medical_reports`.

---

## 4. Private Storage & API Endpoints

- **Storage Bucket:** Private `medical-reports` bucket (`public = false`) isolating center uploads at `{patient_id}/diagnostic/{center_user_id}/{order_id}/{timestamp}_{filename}`.
- **Signed URLs (`POST /api/files/signed-url`):** Issues 180-second URLs strictly when authorized as the owning **Patient**, an actively connected **Approved Doctor**, or the originating **Approved Diagnostic Center**.
- **Serverless Endpoints (`/api/*`):**
  - `api/diagnostic-center/index.js` — Facility registration (`register`), public approved directory (`directory`), patient search (`patients`), real walk-in patient account creation (`create_patient`), center overview & catalog CRUD (`GET` / `save_catalog_test` / `delete_catalog_test`), profile updates (`PATCH`).
  - `api/diagnostic-orders/index.js` — Role-scoped listing (`GET`), referral acceptance/progress (`accept_referral`), order creation (`create_order`), atomic payments (`record_payment`), and verified full-payment report publishing (`upload_report`).
  - `api/admin/doctors.js` & `scripts/verify-doctor.js` — Unified verification for both `DR-` Doctors and `DC-` Diagnostic Centers.
  - `api/referrals/index.js` & `api/doctor/index.js` — Scenario A/B center selection, payment-gate enforcement, and live order/receipt enrichment.
