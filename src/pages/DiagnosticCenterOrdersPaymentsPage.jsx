import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  CreditCard,
  Plus,
  Search,
  Lock,
  FileUp,
  BookOpen,
  Trash2,
  Receipt,
  CheckCircle2,
  DollarSign
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import diagnosticOrdersService from '../services/diagnosticOrdersService';
import diagnosticCenterService from '../services/diagnosticCenterService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

const TEST_CATEGORIES = [
  'Blood Panel',
  'Lipid Profile',
  'Endocrine',
  'Metabolic',
  'Imaging',
  'Urinalysis',
  'Microbiology',
  'Cardiology',
  'Pathology',
  'General'
];

const PAYMENT_FILTER_TABS = [
  { key: 'all', label: 'All Orders' },
  { key: 'unpaid', label: 'Unpaid' },
  { key: 'partially_paid', label: 'Partially Paid' },
  { key: 'fully_paid', label: 'Fully Paid' }
];

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card / POS' },
  { value: 'mobile_banking', label: 'Mobile Banking' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'online_gateway', label: 'Online Gateway' },
  { value: 'other', label: 'Other' }
];

export default function DiagnosticCenterOrdersPaymentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    diagnosticCenterProfile,
    diagnosticOrders,
    paymentHistory,
    diagnosticCatalog,
    refreshCareData,
    isLoadingData,
    isSupabaseConfigured,
    showToast
  } = useApp();

  const [paymentFilter, setPaymentFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Walk-in Order Modal
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [patientOptions, setPatientOptions] = useState([]);
  const [patientFilterText, setPatientFilterText] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [orderTestName, setOrderTestName] = useState('');
  const [orderTestCategory, setOrderTestCategory] = useState('Blood Panel');
  const [orderTotalPrice, setOrderTotalPrice] = useState('');
  const [orderInitialPaid, setOrderInitialPaid] = useState('0');
  const [orderPayMethod, setOrderPayMethod] = useState('cash');
  const [orderPayRef, setOrderPayRef] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false);

  // Record Payment Modal
  const [payingOrder, setPayingOrder] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payRef, setPayRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [isRecordingPayment, setIsRecordingPayment] = useState(false);

  // Test Catalog Modal
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catCategory, setCatCategory] = useState('Blood Panel');
  const [catPrice, setCatPrice] = useState('');
  const [catHours, setCatHours] = useState('24');
  const [catPrep, setCatPrep] = useState('');
  const [isSavingCatalog, setIsSavingCatalog] = useState(false);

  const isApproved = diagnosticCenterProfile?.verification_status === 'approved';
  const activeCatalog = useMemo(
    () => (diagnosticCatalog || []).filter(item => item.is_active !== false),
    [diagnosticCatalog]
  );

  const patientSearchTimerRef = useRef(null);
  const patientSearchSeqRef = useRef(0);

  // Load searchable patients for walk-in orders safely with sequence guard
  const loadPatientDirectory = async (term = '') => {
    if (!isSupabaseConfigured || !isApproved) return;
    const seq = ++patientSearchSeqRef.current;
    try {
      const list = await diagnosticCenterService.searchPatients(term);
      if (seq === patientSearchSeqRef.current) {
        setPatientOptions(list || []);
      }
    } catch {
      // ignore initial patient directory warning
    }
  };

  useEffect(() => {
    return () => {
      if (patientSearchTimerRef.current) {
        clearTimeout(patientSearchTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isApproved) return;
    const prePatientId = searchParams.get('patientId');
    const preOrderId = searchParams.get('orderId');

    if (prePatientId) {
      loadPatientDirectory('');
      setSelectedPatientId(prePatientId);
      setIsOrderModalOpen(true);
    }

    if (preOrderId && diagnosticOrders && diagnosticOrders.length > 0) {
      const target = diagnosticOrders.find(o => o.id === preOrderId);
      if (target && Number(target.due_amount) > 0 && target.order_status !== 'cancelled') {
        setPayingOrder(target);
        setPayAmount(Number(target.due_amount).toFixed(2));
        setPayMethod('cash');
        setPayRef('');
        setPayNotes('');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isApproved, searchParams, diagnosticOrders?.length]);

  const openWalkInModal = async () => {
    await loadPatientDirectory(patientFilterText);
    setIsOrderModalOpen(true);
  };

  const handleOpenPayModal = (order) => {
    setPayingOrder(order);
    setPayAmount(Number(order.due_amount || 0).toFixed(2));
    setPayMethod('cash');
    setPayRef('');
    setPayNotes('');
  };

  const filteredOrders = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return (diagnosticOrders || []).filter(ord => {
      if (paymentFilter !== 'all' && ord.payment_status !== paymentFilter) return false;
      if (!term) return true;
      return (
        (ord.test_name || '').toLowerCase().includes(term) ||
        (ord.patientName || '').toLowerCase().includes(term) ||
        (ord.test_category || '').toLowerCase().includes(term)
      );
    });
  }, [diagnosticOrders, paymentFilter, searchQuery]);

  const totals = useMemo(() => {
    return (diagnosticOrders || []).reduce(
      (acc, o) => {
        if (o.order_status === 'cancelled') return acc;
        acc.billed += Number(o.total_price || 0);
        acc.paid += Number(o.paid_amount || 0);
        acc.due += Number(o.due_amount || 0);
        return acc;
      },
      { billed: 0, paid: 0, due: 0 }
    );
  }, [diagnosticOrders]);

  const handleCatalogSelect = (id) => {
    setSelectedCatalogId(id);
    const match = activeCatalog.find(c => c.id === id);
    if (match) {
      setOrderTestName(match.test_name);
      setOrderTestCategory(match.test_category || 'General');
      setOrderTotalPrice(Number(match.base_price).toFixed(2));
    }
  };

  const handleCreateWalkInOrder = async (e) => {
    e.preventDefault();
    if (!selectedPatientId) {
      showToast('Please select a patient for this diagnostic order.', 'warning');
      return;
    }
    const cleanTotal = Number(orderTotalPrice);
    const cleanPaid = Number(orderInitialPaid || 0);
    if (!orderTestName.trim()) {
      showToast('Test name is required.', 'warning');
      return;
    }
    if (!Number.isFinite(cleanTotal) || cleanTotal <= 0) {
      showToast('Total test price must be greater than zero.', 'warning');
      return;
    }
    if (!Number.isFinite(cleanPaid) || cleanPaid < 0 || cleanPaid > cleanTotal) {
      showToast('Initial payment must be between 0 and total price.', 'warning');
      return;
    }

    setIsSubmittingOrder(true);
    try {
      await diagnosticOrdersService.createOrder({
        patientId: selectedPatientId,
        catalogTestId: selectedCatalogId || null,
        testName: orderTestName.trim(),
        testCategory: orderTestCategory,
        totalPrice: cleanTotal,
        initialPaidAmount: cleanPaid,
        paymentMethod: orderPayMethod,
        transactionReference: orderPayRef.trim(),
        clinicalNotes: orderNotes.trim()
      });
      await refreshCareData();
      setIsOrderModalOpen(false);
      setSearchParams({});
      setOrderTestName('');
      setOrderTotalPrice('');
      setOrderInitialPaid('0');
      setOrderPayRef('');
      setOrderNotes('');
      setSelectedCatalogId('');
      showToast('Diagnostic test order created cleanly.', 'success');
    } catch (err) {
      showToast(err.message || 'Unable to create test order.', 'error');
    } finally {
      setIsSubmittingOrder(false);
    }
  };

  const handleSubmitPayment = async (e) => {
    e.preventDefault();
    if (!payingOrder) return;

    const amountNum = Number(payAmount);
    const dueNum = Number(payingOrder.due_amount || 0);
    if (!Number.isFinite(amountNum) || amountNum <= 0) {
      showToast('Payment amount must be greater than zero.', 'warning');
      return;
    }
    if (amountNum > Number(dueNum.toFixed(2)) + 0.0001) {
      showToast(`Payment cannot exceed remaining due balance (${dueNum.toFixed(2)}).`, 'warning');
      return;
    }

    setIsRecordingPayment(true);
    try {
      const res = await diagnosticOrdersService.recordPayment({
        orderId: payingOrder.id,
        amount: amountNum,
        paymentMethod: payMethod,
        transactionReference: payRef.trim(),
        notes: payNotes.trim()
      });
      await refreshCareData();
      setPayingOrder(null);
      setSearchParams({});
      const settled = res?.order?.payment_status === 'fully_paid';
      showToast(
        settled
          ? 'Final payment recorded! Order is now Fully Paid and unlocked for report upload.'
          : `Installment recorded (${res?.transaction?.receipt_number}). Remaining due updated.`,
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Payment recording failed.', 'error');
    } finally {
      setIsRecordingPayment(false);
    }
  };

  const handleSaveCatalogItem = async (e) => {
    e.preventDefault();
    const priceNum = Number(catPrice);
    if (!catName.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      showToast('Valid catalog test name and a price greater than zero are required.', 'warning');
      return;
    }
    setIsSavingCatalog(true);
    try {
      await diagnosticCenterService.saveCatalogTest({
        testName: catName.trim(),
        testCategory: catCategory,
        basePrice: priceNum,
        turnaroundHours: Number(catHours) || 24,
        preparationNotes: catPrep.trim(),
        isActive: true
      });
      await refreshCareData();
      setCatName('');
      setCatPrice('');
      setCatPrep('');
      showToast('Diagnostic test saved to center catalog.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to save catalog test.', 'error');
    } finally {
      setIsSavingCatalog(false);
    }
  };

  const handleDeleteCatalogItem = async (id) => {
    try {
      await diagnosticCenterService.deleteCatalogTest(id);
      await refreshCareData();
      showToast('Test removed from active catalog.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not remove catalog test.', 'error');
    }
  };

  if (!isApproved && !isLoadingData) {
    return (
      <div className="card" style={{ maxWidth: '720px', margin: '0 auto', padding: '24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 8px 0' }}>Center Verification Required</h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
          Diagnostic billing orders and payments unlock once an administrator approves your facility.
        </p>
      </div>
    );
  }

  const walkInTotalNum = Number(orderTotalPrice) || 0;
  const walkInPaidNum = Number(orderInitialPaid) || 0;
  const walkInDueNum = Math.max(0, Number((walkInTotalNum - walkInPaidNum).toFixed(2)));

  const payingDueNum = Number(payingOrder?.due_amount || 0);
  const payingAmountNum = Number(payAmount) || 0;
  const postPayDueNum = Math.max(0, Number((payingDueNum - payingAmountNum).toFixed(2)));

  return (
    <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Orders & Payment Ledger
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Create manual walk-in test orders, collect partial or full payments, and unlock settled orders for report publishing.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setIsCatalogOpen(true)}
            className="btn btn-secondary btn-sm"
            style={{ gap: '6px', minHeight: '42px' }}
          >
            <BookOpen size={15} />
            <span>Test Catalog ({activeCatalog.length})</span>
          </button>
          <button
            type="button"
            onClick={openWalkInModal}
            className="btn btn-brand btn-sm"
            style={{ gap: '6px', minHeight: '42px' }}
          >
            <Plus size={15} />
            <span>New Walk-In Order</span>
          </button>
        </div>
      </div>

      {/* Ledger Summary Bar */}
      <div className="grid-3-col-responsive" style={{ gap: '12px' }}>
        <div className="card" style={{ padding: '14px 18px' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--dark-muted)' }}>Total Billed Volume</div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--black)', marginTop: '4px' }}>
            {totals.billed.toFixed(2)}
          </div>
        </div>
        <div className="card" style={{ padding: '14px 18px' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--dark-muted)' }}>Total Collected</div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--green-dark)', marginTop: '4px' }}>
            {totals.paid.toFixed(2)}
          </div>
        </div>
        <div className="card" style={{ padding: '14px 18px' }}>
          <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--dark-muted)' }}>Outstanding Due</div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--orange-deep)', marginTop: '4px' }}>
            {totals.due.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {PAYMENT_FILTER_TABS.map(tab => {
            const active = paymentFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPaymentFilter(tab.key)}
                className={`btn btn-sm ${active ? 'btn-brand' : 'btn-secondary'}`}
                style={{ minHeight: '36px' }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div style={{ position: 'relative' }}>
          <Search
            size={15}
            style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }}
          />
          <input
            type="text"
            className="input"
            style={{ paddingLeft: '36px' }}
            placeholder="Search by patient name, test name, or category..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Orders List */}
      {isLoadingData && (!diagnosticOrders || diagnosticOrders.length === 0) ? (
        <SkeletonLoader height="140px" />
      ) : filteredOrders.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredOrders.map(ord => {
            const isFullyPaid = ord.payment_status === 'fully_paid' && Number(ord.due_amount) === 0;
            const hasDue = Number(ord.due_amount) > 0 && ord.order_status !== 'cancelled';

            return (
              <div key={ord.id} className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                        {ord.test_name}
                      </h2>
                      <span className="badge badge-neutral">{ord.test_category}</span>
                      <span className="badge badge-neutral">
                        {ord.source_type === 'walk_in_manual'
                          ? 'Walk-In'
                          : ord.source_type === 'patient_selected_referral'
                          ? 'Patient Selected Referral'
                          : 'Doctor Referral'}
                      </span>
                      <StatusBadge status={ord.payment_status} size="sm" />
                      <StatusBadge status={ord.order_status} size="sm" />
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '5px' }}>
                      <strong>Patient:</strong> {ord.patientName || 'Patient'}
                      {ord.doctor && ` • Referred by ${ord.doctor.professionalTitle || ''} ${ord.doctor.fullName}`}
                      {' • '}
                      <strong>Created:</strong> {formatDisplayDate(ord.created_at?.slice(0, 10))}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {hasDue && (
                      <button
                        type="button"
                        onClick={() => handleOpenPayModal(ord)}
                        className="btn btn-brand btn-sm"
                        style={{ gap: '6px' }}
                      >
                        <DollarSign size={14} />
                        <span>Record Payment</span>
                      </button>
                    )}

                    {isFullyPaid && !ord.medical_report_id && ord.order_status !== 'cancelled' && (
                      <button
                        type="button"
                        onClick={() => navigate(`/diagnostic-center/reports?orderId=${encodeURIComponent(ord.id)}`)}
                        className="btn btn-brand btn-sm"
                        style={{ gap: '6px' }}
                      >
                        <FileUp size={14} />
                        <span>Upload Report</span>
                      </button>
                    )}

                    {!isFullyPaid && ord.order_status !== 'cancelled' && (
                      <span
                        className="badge badge-danger"
                        style={{ gap: '5px', padding: '6px 10px' }}
                        title="Full payment is required before diagnostic report upload is unlocked."
                      >
                        <Lock size={12} />
                        <span>Report Locked (Due {Number(ord.due_amount).toFixed(2)})</span>
                      </span>
                    )}

                    {ord.medical_report_id && (
                      <span className="badge badge-normal" style={{ gap: '5px' }}>
                        <CheckCircle2 size={13} />
                        Report Uploaded
                      </span>
                    )}
                  </div>
                </div>

                {/* Clear Arithmetic Breakdown */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                    gap: '10px',
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--warm-white)',
                    border: '1px solid var(--cream-border)'
                  }}
                >
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--dark-muted)', fontWeight: 600 }}>Total Price</div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--black)' }}>
                      {Number(ord.total_price).toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--dark-muted)', fontWeight: 600 }}>Paid Amount</div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--green-dark)' }}>
                      {Number(ord.paid_amount).toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--dark-muted)', fontWeight: 600 }}>Due Balance</div>
                    <div style={{ fontSize: '15px', fontWeight: 800, color: Number(ord.due_amount) > 0 ? 'var(--orange-deep)' : 'var(--green-dark)' }}>
                      {Number(ord.due_amount).toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Per-order transaction pills */}
                {ord.transactions && ord.transactions.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--dark-muted)' }}>
                      Recorded Receipts ({ord.transactions.length})
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {ord.transactions.map(tx => (
                        <span
                          key={tx.id}
                          style={{
                            fontSize: '11.5px',
                            padding: '4px 9px',
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--cream)',
                            border: '1px solid var(--cream-border)',
                            color: 'var(--charcoal)'
                          }}
                        >
                          <strong style={{ fontFamily: 'var(--font-mono)' }}>{tx.receipt_number}</strong> •{' '}
                          {Number(tx.amount).toFixed(2)} ({tx.payment_method.replace(/_/g, ' ')}) •{' '}
                          Due {Number(tx.balance_before).toFixed(2)} {'->'} {Number(tx.balance_after).toFixed(2)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card" style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <CreditCard size={32} style={{ margin: '0 auto 10px auto' }} />
          <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', marginBottom: '4px' }}>
            No diagnostic orders match this view
          </div>
          <p style={{ fontSize: '13px', maxWidth: '460px', margin: '0 auto 14px auto' }}>
            Create a walk-in manual test order or confirm a doctor referral to track charges, installment payments, and due balances.
          </p>
          <button type="button" onClick={openWalkInModal} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
            <Plus size={14} />
            <span>Create Walk-In Test Order</span>
          </button>
        </div>
      )}

      {/* Immutable Payment History Ledger Table */}
      <div className="card" style={{ padding: '18px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Receipt size={16} color="var(--orange)" />
          <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
            Complete Payment History Ledger ({(paymentHistory || []).length})
          </h2>
        </div>

        {paymentHistory && paymentHistory.length > 0 ? (
          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--cream-border)', textAlign: 'left', color: 'var(--dark-muted)' }}>
                  <th style={{ padding: '8px' }}>Receipt #</th>
                  <th style={{ padding: '8px' }}>Date</th>
                  <th style={{ padding: '8px' }}>Patient</th>
                  <th style={{ padding: '8px' }}>Method</th>
                  <th style={{ padding: '8px' }}>Ref</th>
                  <th style={{ padding: '8px' }}>Before</th>
                  <th style={{ padding: '8px' }}>Paid</th>
                  <th style={{ padding: '8px' }}>Remaining Due</th>
                </tr>
              </thead>
              <tbody>
                {paymentHistory.map(tx => (
                  <tr key={tx.id} style={{ borderBottom: '1px solid var(--cream-light)' }}>
                    <td style={{ padding: '8px', fontFamily: 'var(--font-mono)', fontSize: '11.5px' }}>{tx.receipt_number}</td>
                    <td style={{ padding: '8px' }}>{formatDisplayDate(tx.paid_at?.slice(0, 10))}</td>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{tx.patientName || 'Patient'}</td>
                    <td style={{ padding: '8px' }}>{tx.payment_method.replace(/_/g, ' ')}</td>
                    <td style={{ padding: '8px', color: 'var(--dark-muted)' }}>{tx.transaction_reference || '—'}</td>
                    <td style={{ padding: '8px' }}>{Number(tx.balance_before).toFixed(2)}</td>
                    <td style={{ padding: '8px', fontWeight: 700, color: 'var(--green-dark)' }}>{Number(tx.amount).toFixed(2)}</td>
                    <td style={{ padding: '8px', fontWeight: 700 }}>{Number(tx.balance_after).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
            No payment receipts recorded yet. Every installment or full payment appears permanently in this audit ledger.
          </p>
        )}
      </div>

      {/* Create Walk-In Manual Order Modal */}
      <Modal
        isOpen={isOrderModalOpen}
        onClose={() => {
          setIsOrderModalOpen(false);
          setSearchParams({});
        }}
        title="Create Walk-In Diagnostic Test Order"
        maxWidth="580px"
      >
        <form onSubmit={handleCreateWalkInOrder} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
              <label htmlFor="walkin-pat-select" style={{ fontSize: '12px', fontWeight: 600 }}>
                Select Patient *
              </label>
              <Link to="/diagnostic-center/patients" style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--orange)' }}>
                Register New Walk-In Patient
              </Link>
            </div>
            <div style={{ display: 'flex', gap: '6px', marginBottom: '6px' }}>
              <input
                type="text"
                className="input"
                placeholder="Filter patients by name or email..."
                value={patientFilterText}
                onChange={(e) => {
                  const val = e.target.value;
                  setPatientFilterText(val);
                  if (patientSearchTimerRef.current) clearTimeout(patientSearchTimerRef.current);
                  patientSearchTimerRef.current = setTimeout(() => {
                    loadPatientDirectory(val);
                  }, 250);
                }}
              />
            </div>
            <select
              id="walkin-pat-select"
              required
              className="input"
              value={selectedPatientId}
              onChange={(e) => setSelectedPatientId(e.target.value)}
            >
              <option value="">Select patient...</option>
              {patientOptions.map(p => (
                <option key={p.id} value={p.id}>
                  {p.fullName} {p.phone ? `(${p.phone})` : ''} {p.bloodGroup ? `— ${p.bloodGroup}` : ''}
                </option>
              ))}
            </select>
          </div>

          {activeCatalog.length > 0 && (
            <div>
              <label htmlFor="walkin-cat-item" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Select From Center Catalog (Optional)
              </label>
              <select
                id="walkin-cat-item"
                className="input"
                value={selectedCatalogId}
                onChange={(e) => handleCatalogSelect(e.target.value)}
              >
                <option value="">Manual custom test entry</option>
                {activeCatalog.map(item => (
                  <option key={item.id} value={item.id}>
                    {item.test_name} ({item.test_category}) — {Number(item.base_price).toFixed(2)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid-2">
            <div>
              <label htmlFor="walkin-test-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Test Name *
              </label>
              <input
                id="walkin-test-name"
                type="text"
                required
                className="input"
                placeholder="e.g. Complete Blood Count (CBC)"
                value={orderTestName}
                onChange={(e) => setOrderTestName(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="walkin-test-cat" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Category
              </label>
              <select
                id="walkin-test-cat"
                className="input"
                value={orderTestCategory}
                onChange={(e) => setOrderTestCategory(e.target.value)}
              >
                {TEST_CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid-3-col-responsive" style={{ gap: '10px' }}>
            <div>
              <label htmlFor="walkin-total-price" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Total Price *
              </label>
              <input
                id="walkin-total-price"
                type="number"
                step="0.01"
                min="0.01"
                required
                className="input"
                placeholder="0.00"
                value={orderTotalPrice}
                onChange={(e) => setOrderTotalPrice(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="walkin-init-paid" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Initial Payment
              </label>
              <input
                id="walkin-init-paid"
                type="number"
                step="0.01"
                min="0"
                className="input"
                value={orderInitialPaid}
                onChange={(e) => setOrderInitialPaid(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="walkin-method" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Method
              </label>
              <select
                id="walkin-method"
                className="input"
                value={orderPayMethod}
                onChange={(e) => setOrderPayMethod(e.target.value)}
              >
                {PAYMENT_METHODS.map(pm => (
                  <option key={pm.value} value={pm.value}>{pm.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--cream-light)',
              border: '1px solid var(--cream-border)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '8px',
              fontSize: '12.5px'
            }}
          >
            <span>
              Due Balance = <strong>{walkInTotalNum.toFixed(2)}</strong> - <strong>{walkInPaidNum.toFixed(2)}</strong> ={' '}
              <strong style={{ color: walkInDueNum > 0 ? 'var(--orange-deep)' : 'var(--green-dark)' }}>
                {walkInDueNum.toFixed(2)}
              </strong>
            </span>
            {walkInTotalNum > 0 && (
              <button
                type="button"
                onClick={() => setOrderInitialPaid(walkInTotalNum.toFixed(2))}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '11.5px', padding: '4px 10px', minHeight: '28px' }}
              >
                Mark Fully Paid Now
              </button>
            )}
          </div>

          {walkInPaidNum > 0 && (
            <div>
              <label htmlFor="walkin-ref" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Payment Reference (Optional)
              </label>
              <input
                id="walkin-ref"
                type="text"
                className="input"
                placeholder="Card / transaction receipt code"
                value={orderPayRef}
                onChange={(e) => setOrderPayRef(e.target.value)}
              />
            </div>
          )}

          <div>
            <label htmlFor="walkin-notes" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Clinical / Intake Notes (Optional)
            </label>
            <input
              id="walkin-notes"
              type="text"
              className="input"
              placeholder="Sample source or special instructions"
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
            <button
              type="button"
              onClick={() => {
                setIsOrderModalOpen(false);
                setSearchParams({});
              }}
              className="btn btn-secondary btn-sm"
            >
              Cancel
            </button>
            <button type="submit" disabled={isSubmittingOrder} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
              {isSubmittingOrder ? <LoadingSpinner size="xs" color="#fff" /> : <Plus size={14} />}
              <span>{isSubmittingOrder ? 'Saving Order...' : 'Create Test Order'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        isOpen={Boolean(payingOrder)}
        onClose={() => {
          setPayingOrder(null);
          setSearchParams({});
        }}
        title="Record Diagnostic Payment"
        maxWidth="500px"
      >
        {payingOrder && (
          <form onSubmit={handleSubmitPayment} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                padding: '12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--cream-light)',
                border: '1px solid var(--cream-border)',
                fontSize: '13px'
              }}
            >
              <div style={{ fontWeight: 800, color: 'var(--black)' }}>
                {payingOrder.test_name} — {payingOrder.patientName}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                Total Price: <strong>{Number(payingOrder.total_price).toFixed(2)}</strong> • Already Paid:{' '}
                <strong>{Number(payingOrder.paid_amount).toFixed(2)}</strong> • Remaining Due:{' '}
                <strong style={{ color: 'var(--orange-deep)' }}>{payingDueNum.toFixed(2)}</strong>
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label htmlFor="pay-amount-input" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Payment Amount *
                </label>
                <input
                  id="pay-amount-input"
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={payingDueNum.toFixed(2)}
                  required
                  className="input"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="pay-method-select" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Payment Method
                </label>
                <select
                  id="pay-method-select"
                  className="input"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value)}
                >
                  {PAYMENT_METHODS.map(pm => (
                    <option key={pm.value} value={pm.value}>{pm.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setPayAmount(payingDueNum.toFixed(2))}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '11.5px', minHeight: '30px' }}
              >
                Full Due ({payingDueNum.toFixed(2)})
              </button>
              <button
                type="button"
                onClick={() => setPayAmount((payingDueNum * 0.5).toFixed(2))}
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '11.5px', minHeight: '30px' }}
              >
                50% Partial ({(payingDueNum * 0.5).toFixed(2)})
              </button>
            </div>

            <div>
              <label htmlFor="pay-ref-input" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Transaction Reference (Optional)
              </label>
              <input
                id="pay-ref-input"
                type="text"
                className="input"
                placeholder="POS auth code / bKash / bank ref"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="pay-notes-input" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Receipt Note (Optional)
              </label>
              <input
                id="pay-notes-input"
                type="text"
                className="input"
                placeholder="Installment note or counter cashier reference"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
              />
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: postPayDueNum === 0 ? '#F1F8F3' : 'var(--warm-white)',
                border: '1px solid var(--cream-border)',
                fontSize: '12.5px'
              }}
            >
              Remaining Due After Payment:{' '}
              <strong style={{ color: postPayDueNum === 0 ? 'var(--green-dark)' : 'var(--orange-deep)' }}>
                {postPayDueNum.toFixed(2)}
              </strong>{' '}
              ({postPayDueNum === 0 ? 'Unlocks Report Upload Immediately' : 'Remains Partially Paid — Report Stay Locked'})
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button
                type="button"
                onClick={() => {
                  setPayingOrder(null);
                  setSearchParams({});
                }}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button type="submit" disabled={isRecordingPayment} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
                {isRecordingPayment ? <LoadingSpinner size="xs" color="#fff" /> : <CheckCircle2 size={14} />}
                <span>{isRecordingPayment ? 'Recording...' : 'Confirm Payment Receipt'}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Diagnostic Test Catalog Manager Modal */}
      <Modal
        isOpen={isCatalogOpen}
        onClose={() => setIsCatalogOpen(false)}
        title="Center Test Catalog & Standard Pricing"
        maxWidth="620px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <form onSubmit={handleSaveCatalogItem} style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '12px', border: '1px solid var(--cream-border)', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--warm-white)' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)' }}>Add New Standard Test</div>
            <div className="grid-2">
              <input
                type="text"
                required
                className="input"
                placeholder="Test Name (e.g. Lipid Panel)"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
              />
              <select
                className="input"
                value={catCategory}
                onChange={(e) => setCatCategory(e.target.value)}
              >
                {TEST_CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="grid-3-col-responsive" style={{ gap: '8px' }}>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                className="input"
                placeholder="Standard Price"
                value={catPrice}
                onChange={(e) => setCatPrice(e.target.value)}
              />
              <input
                type="number"
                min="1"
                className="input"
                placeholder="Turnaround hrs (24)"
                value={catHours}
                onChange={(e) => setCatHours(e.target.value)}
              />
              <input
                type="text"
                className="input"
                placeholder="Prep (e.g. 12h fasting)"
                value={catPrep}
                onChange={(e) => setCatPrep(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={isSavingCatalog} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
                {isSavingCatalog ? <LoadingSpinner size="xs" color="#fff" /> : <Plus size={14} />}
                <span>Add to Catalog</span>
              </button>
            </div>
          </form>

          {activeCatalog.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '260px', overflowY: 'auto' }}>
              {activeCatalog.map(item => (
                <div
                  key={item.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--cream-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--black)' }}>
                      {item.test_name} <span className="badge badge-neutral" style={{ marginLeft: '6px' }}>{item.test_category}</span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      Fee: <strong>{Number(item.base_price).toFixed(2)}</strong> • Turnaround: {item.turnaround_hours}h
                      {item.preparation_notes ? ` • ${item.preparation_notes}` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCatalogItem(item.id)}
                    className="btn btn-secondary btn-sm"
                    aria-label={`Remove ${item.test_name}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
              No catalog tests configured yet. Add standardized fees above for quick billing.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
