import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FlaskConical,
  Search,
  CheckCircle2,
  CreditCard,
  FileUp,
  Clock,
  Play,
  Receipt
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import diagnosticOrdersService from '../services/diagnosticOrdersService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

const STATUS_TABS = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Pending' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'result_uploaded', label: 'Report Uploaded' },
  { key: 'completed', label: 'Completed' }
];

const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card / POS' },
  { value: 'mobile_banking', label: 'Mobile Banking' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'online_gateway', label: 'Online Gateway' },
  { value: 'other', label: 'Other' }
];

export default function DiagnosticCenterReferralsPage() {
  const navigate = useNavigate();
  const {
    centerReferrals,
    diagnosticCatalog,
    diagnosticCenterProfile,
    isLoadingData,
    refreshCareData,
    showToast
  } = useApp();

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyReferralId, setBusyReferralId] = useState(null);

  // Confirm & Create Billing Order Modal
  const [orderModalRef, setOrderModalRef] = useState(null);
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [testName, setTestName] = useState('');
  const [testCategory, setTestCategory] = useState('General');
  const [totalPrice, setTotalPrice] = useState('');
  const [initialPaidAmount, setInitialPaidAmount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [transactionReference, setTransactionReference] = useState('');
  const [patientNotes, setPatientNotes] = useState('');
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);

  const isApproved = diagnosticCenterProfile?.verification_status === 'approved';
  const activeCatalog = useMemo(
    () => (diagnosticCatalog || []).filter(item => item.is_active !== false),
    [diagnosticCatalog]
  );

  const countsByStatus = useMemo(() => {
    const counts = { all: (centerReferrals || []).length };
    (centerReferrals || []).forEach(ref => {
      counts[ref.status] = (counts[ref.status] || 0) + 1;
    });
    return counts;
  }, [centerReferrals]);

  const filteredReferrals = useMemo(() => {
    const term = searchQuery.trim().toLowerCase();
    return (centerReferrals || []).filter(ref => {
      if (statusFilter !== 'all' && ref.status !== statusFilter) return false;
      if (!term) return true;
      const docName = ref.doctor ? `${ref.doctor.professionalTitle || ''} ${ref.doctor.fullName || ''}`.toLowerCase() : '';
      return (
        (ref.test_name || '').toLowerCase().includes(term) ||
        (ref.test_category || '').toLowerCase().includes(term) ||
        (ref.patientName || '').toLowerCase().includes(term) ||
        docName.includes(term)
      );
    });
  }, [centerReferrals, statusFilter, searchQuery]);

  const handleUpdateReferralStatus = async (referralId, nextStatus) => {
    setBusyReferralId(referralId);
    try {
      await diagnosticOrdersService.acceptReferral({ referralId, status: nextStatus });
      await refreshCareData();
      showToast(
        nextStatus === 'accepted'
          ? 'Doctor referral accepted.'
          : 'Referral marked as In Progress.',
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Unable to update referral status.', 'error');
    } finally {
      setBusyReferralId(null);
    }
  };

  const openOrderModal = (ref) => {
    const matchedCatalog = activeCatalog.find(
      c => c.test_name.toLowerCase() === (ref.test_name || '').toLowerCase()
    );
    setOrderModalRef(ref);
    setSelectedCatalogId(matchedCatalog ? matchedCatalog.id : '');
    setTestName(ref.test_name || '');
    setTestCategory(ref.test_category || 'General');
    setTotalPrice(matchedCatalog ? String(Number(matchedCatalog.base_price).toFixed(2)) : '');
    setInitialPaidAmount('0');
    setPaymentMethod('cash');
    setTransactionReference('');
    setPatientNotes(ref.instructions || '');
  };

  const handleCatalogPick = (catalogId) => {
    setSelectedCatalogId(catalogId);
    const item = activeCatalog.find(c => c.id === catalogId);
    if (item) {
      setTotalPrice(String(Number(item.base_price).toFixed(2)));
      if (!testCategory || testCategory === 'General') {
        setTestCategory(item.test_category || 'General');
      }
    }
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (!orderModalRef) return;

    const totalNum = Number(totalPrice);
    const initialNum = Number(initialPaidAmount || 0);

    if (!Number.isFinite(totalNum) || totalNum <= 0) {
      showToast('Enter a valid total price greater than zero.', 'warning');
      return;
    }
    if (!Number.isFinite(initialNum) || initialNum < 0) {
      showToast('Initial payment amount cannot be negative.', 'warning');
      return;
    }
    if (initialNum > totalNum) {
      showToast('Initial payment cannot exceed total test price.', 'warning');
      return;
    }

    setIsCreatingOrder(true);
    try {
      await diagnosticOrdersService.createOrder({
        referralId: orderModalRef.id,
        patientId: orderModalRef.patient_id,
        catalogTestId: selectedCatalogId || null,
        testName: testName.trim() || orderModalRef.test_name,
        testCategory: testCategory || orderModalRef.test_category || 'General',
        totalPrice: totalNum,
        initialPaidAmount: initialNum,
        paymentMethod,
        transactionReference: transactionReference.trim(),
        clinicalNotes: orderModalRef.doctor_notes || '',
        patientNotes: patientNotes.trim()
      });
      await refreshCareData();
      setOrderModalRef(null);
      showToast('Billing order created for this referral.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not create diagnostic order.', 'error');
    } finally {
      setIsCreatingOrder(false);
    }
  };

  if (!isApproved && !isLoadingData) {
    return (
      <div className="card" style={{ maxWidth: '720px', margin: '0 auto', padding: '24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 8px 0' }}>Center Verification Required</h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
          Doctor referrals unlock once your diagnostic center is approved by an administrator.
        </p>
      </div>
    );
  }

  const parsedTotal = Number(totalPrice) || 0;
  const parsedPaid = Number(initialPaidAmount) || 0;
  const previewDue = Math.max(0, parsedTotal - parsedPaid);

  return (
    <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Doctor-Directed Referrals
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Review physician test referrals assigned to your center, confirm orders with pricing, and track fulfillment.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/diagnostic-center/orders')}
          className="btn btn-secondary btn-sm"
          style={{ gap: '6px', minHeight: '40px' }}
        >
          <CreditCard size={14} />
          <span>Orders & Payment Ledger</span>
        </button>
      </div>

      {/* Filter Tabs + Search */}
      <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {STATUS_TABS.map(tab => {
            const active = statusFilter === tab.key;
            const count = countsByStatus[tab.key] || 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`btn btn-sm ${active ? 'btn-brand' : 'btn-secondary'}`}
                style={{ minHeight: '36px' }}
              >
                <span>{tab.label}</span>
                <span style={{ opacity: active ? 0.9 : 0.7, fontSize: '11.5px' }}>({count})</span>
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
            placeholder="Filter by test name, patient, category, or referring doctor..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Referral Cards */}
      {isLoadingData && (!centerReferrals || centerReferrals.length === 0) ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <SkeletonLoader height="120px" />
          <SkeletonLoader height="120px" />
        </div>
      ) : filteredReferrals.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredReferrals.map(ref => {
            const ord = ref.order;
            const isFullyPaid = ord && ord.payment_status === 'fully_paid' && Number(ord.due_amount) === 0;
            const isBusy = busyReferralId === ref.id;

            return (
              <div
                key={ref.id}
                className="card"
                style={{
                  padding: '18px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                        {ref.test_name}
                      </h2>
                      <span className="badge badge-neutral">{ref.test_category || 'General'}</span>
                      {ref.priority === 'urgent' && <span className="badge badge-danger">Urgent</span>}
                      {ref.center_selected_at ? (
                        <span className="badge badge-attention">Patient Selected Center</span>
                      ) : (
                        <span className="badge badge-orange">Doctor Assigned</span>
                      )}
                      <StatusBadge status={ref.status} size="sm" />
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '5px' }}>
                      <strong>Patient:</strong> {ref.patientName || 'Patient'}
                      {ref.patientBloodGroup ? ` (${ref.patientBloodGroup})` : ''}
                      {' • '}
                      <strong>Referring Doctor:</strong>{' '}
                      {ref.doctor
                        ? `${ref.doctor.professionalTitle || ''} ${ref.doctor.fullName || 'Doctor'}`
                        : 'Assigned Physician'}
                      {' • '}
                      <strong>Date:</strong> {formatDisplayDate(ref.referral_date)}
                    </div>
                  </div>
                </div>

                {(ref.instructions || ref.doctor_notes) && (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--warm-white)',
                      border: '1px solid var(--cream-border)',
                      fontSize: '12.5px',
                      color: 'var(--graphite)'
                    }}
                  >
                    {ref.instructions && (
                      <div>
                        <strong>Preparation / Instructions:</strong> {ref.instructions}
                      </div>
                    )}
                    {ref.doctor_notes && (
                      <div style={{ marginTop: ref.instructions ? '4px' : 0 }}>
                        <strong>Physician Notes:</strong> {ref.doctor_notes}
                      </div>
                    )}
                  </div>
                )}

                {ord ? (
                  <div
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--cream-border)',
                      backgroundColor: isFullyPaid ? '#F1F8F3' : 'var(--cream-light)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px'
                    }}
                  >
                    <div style={{ fontSize: '13px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '3px' }}>
                        <strong>Billing Order Active</strong>
                        <StatusBadge status={ord.payment_status} size="sm" />
                        <StatusBadge status={ord.order_status} size="sm" />
                      </div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: '12.5px' }}>
                        Total: <strong>{Number(ord.total_price).toFixed(2)}</strong> • Paid:{' '}
                        <strong>{Number(ord.paid_amount).toFixed(2)}</strong> • Due:{' '}
                        <strong style={{ color: Number(ord.due_amount) > 0 ? 'var(--orange-deep)' : 'var(--green-dark)' }}>
                          {Number(ord.due_amount).toFixed(2)}
                        </strong>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {Number(ord.due_amount) > 0 && ord.order_status !== 'cancelled' && (
                        <button
                          type="button"
                          onClick={() => navigate(`/diagnostic-center/orders?orderId=${encodeURIComponent(ord.id)}`)}
                          className="btn btn-brand btn-sm"
                          style={{ gap: '6px' }}
                        >
                          <CreditCard size={14} />
                          <span>Collect Payment</span>
                        </button>
                      )}

                      {isFullyPaid && !ord.medical_report_id && (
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

                      {ord.medical_report_id && (
                        <span className="badge badge-normal" style={{ gap: '5px' }}>
                          <CheckCircle2 size={13} />
                          Report Published
                        </span>
                      )}
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    {ref.status === 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateReferralStatus(ref.id, 'accepted')}
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '6px' }}
                      >
                        <Clock size={14} />
                        <span>{isBusy ? 'Updating...' : 'Accept Request'}</span>
                      </button>
                    )}

                    {['pending', 'accepted'].includes(ref.status) && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleUpdateReferralStatus(ref.id, 'in_progress')}
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '6px' }}
                      >
                        <Play size={14} />
                        <span>Mark In Progress</span>
                      </button>
                    )}

                    {!['completed', 'cancelled', 'result_uploaded'].includes(ref.status) && (
                      <button
                        type="button"
                        onClick={() => openOrderModal(ref)}
                        className="btn btn-brand btn-sm"
                        style={{ gap: '6px' }}
                      >
                        <Receipt size={14} />
                        <span>Confirm & Create Billing Order</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card" style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <FlaskConical size={32} style={{ margin: '0 auto 10px auto' }} />
          <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', marginBottom: '4px' }}>
            No matching referrals found
          </div>
          <p style={{ fontSize: '13px', maxWidth: '460px', margin: '0 auto' }}>
            When doctors assign tests directly to your facility or patients select your center for unassigned referrals, they will appear here automatically.
          </p>
        </div>
      )}

      {/* Create Billing Order from Referral Modal */}
      <Modal
        isOpen={Boolean(orderModalRef)}
        onClose={() => setOrderModalRef(null)}
        title="Confirm Referral & Create Test Order"
        maxWidth="560px"
      >
        {orderModalRef && (
          <form onSubmit={handleSubmitOrder} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--cream-light)',
                border: '1px solid var(--cream-border)',
                fontSize: '12.5px'
              }}
            >
              <div>
                <strong>Patient:</strong> {orderModalRef.patientName}
              </div>
              <div>
                <strong>Referred Test:</strong> {orderModalRef.test_name} ({orderModalRef.test_category})
              </div>
            </div>

            {activeCatalog.length > 0 && (
              <div>
                <label htmlFor="ref-catalog-pick" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Match Test Catalog Item (Optional Auto-Pricing)
                </label>
                <select
                  id="ref-catalog-pick"
                  className="input"
                  value={selectedCatalogId}
                  onChange={(e) => handleCatalogPick(e.target.value)}
                >
                  <option value="">Custom pricing for this referral</option>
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
                <label htmlFor="ref-order-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Order Test Name *
                </label>
                <input
                  id="ref-order-name"
                  type="text"
                  required
                  className="input"
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="ref-order-price" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Total Test Price *
                </label>
                <input
                  id="ref-order-price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  className="input"
                  placeholder="e.g. 1200.00"
                  value={totalPrice}
                  onChange={(e) => setTotalPrice(e.target.value)}
                />
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label htmlFor="ref-init-paid" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Initial Payment Collected (Optional)
                </label>
                <input
                  id="ref-init-paid"
                  type="number"
                  step="0.01"
                  min="0"
                  className="input"
                  value={initialPaidAmount}
                  onChange={(e) => setInitialPaidAmount(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="ref-pay-method" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Payment Method
                </label>
                <select
                  id="ref-pay-method"
                  className="input"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  {PAYMENT_METHODS.map(pm => (
                    <option key={pm.value} value={pm.value}>{pm.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {parsedPaid > 0 && (
              <div>
                <label htmlFor="ref-pay-ref" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Transaction / Receipt Reference (Optional)
                </label>
                <input
                  id="ref-pay-ref"
                  type="text"
                  className="input"
                  placeholder="e.g. TXN-94012"
                  value={transactionReference}
                  onChange={(e) => setTransactionReference(e.target.value)}
                />
              </div>
            )}

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--warm-white)',
                border: '1px solid var(--cream-border)',
                fontSize: '12.5px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '8px'
              }}
            >
              <span>
                Total: <strong>{parsedTotal.toFixed(2)}</strong> • Paid: <strong>{parsedPaid.toFixed(2)}</strong> •{' '}
                Remaining Due: <strong>{previewDue.toFixed(2)}</strong>
              </span>
              {parsedTotal > 0 && (
                <button
                  type="button"
                  onClick={() => setInitialPaidAmount(parsedTotal.toFixed(2))}
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '11.5px', padding: '4px 10px', minHeight: '28px' }}
                >
                  Collect Full Amount
                </button>
              )}
            </div>

            <div>
              <label htmlFor="ref-patient-notes" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Order Notes (Optional)
              </label>
              <input
                id="ref-patient-notes"
                type="text"
                className="input"
                placeholder="Fasting, sample timing, etc."
                value={patientNotes}
                onChange={(e) => setPatientNotes(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
              <button type="button" onClick={() => setOrderModalRef(null)} className="btn btn-secondary btn-sm">
                Cancel
              </button>
              <button type="submit" disabled={isCreatingOrder} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
                {isCreatingOrder ? <LoadingSpinner size="xs" color="#fff" /> : <CheckCircle2 size={14} />}
                <span>{isCreatingOrder ? 'Creating Order...' : 'Confirm & Create Order'}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
