import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Upload,
  Link2,
  Calendar,
  Building2,
  Stethoscope,
  Eye,
  MessageSquare,
  FileCheck2,
  CreditCard,
  MapPin,
  Phone
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import referralsService from '../services/referralsService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

export default function PatientReferralsPage() {
  const navigate = useNavigate();
  const {
    referrals,
    reports,
    diagnosticDirectory,
    diagnosticOrders,
    refreshCareData,
    isLoadingData,
    showToast
  } = useApp();

  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedReferral, setSelectedReferral] = useState(null);
  const [submitModalReferral, setSubmitModalReferral] = useState(null);
  const [selectedExistingReportId, setSelectedExistingReportId] = useState('');
  const [attachNote, setAttachNote] = useState('');
  const [isAttaching, setIsAttaching] = useState(false);

  // Scenario B: Select Diagnostic Center Modal
  const [centerModalReferral, setCenterModalReferral] = useState(null);
  const [chosenCenterId, setChosenCenterId] = useState('');
  const [isAssigningCenter, setIsAssigningCenter] = useState(false);

  const counts = useMemo(() => {
    const list = referrals || [];
    return {
      all: list.length,
      pending: list.filter(r => r.status === 'pending').length,
      accepted: list.filter(r => r.status === 'accepted').length,
      in_progress: list.filter(r => r.status === 'in_progress').length,
      result_uploaded: list.filter(r => r.status === 'result_uploaded').length,
      completed: list.filter(r => r.status === 'completed').length,
      cancelled: list.filter(r => r.status === 'cancelled').length
    };
  }, [referrals]);

  const filteredReferrals = useMemo(() => {
    const list = referrals || [];
    if (statusFilter === 'all') return list;
    return list.filter(r => r.status === statusFilter);
  }, [referrals, statusFilter]);

  const walkInOrders = useMemo(() => {
    return (diagnosticOrders || []).filter(o => !o.referral_id);
  }, [diagnosticOrders]);

  const availableReportsToAttach = useMemo(() => {
    if (!submitModalReferral) return [];
    const attachedIds = new Set(
      (submitModalReferral.referral_reports || []).map(rr => rr.medical_report_id)
    );
    return (reports || []).filter(rep => !attachedIds.has(rep.id));
  }, [submitModalReferral, reports]);

  const handleSelectCenterSubmit = async (e) => {
    e.preventDefault();
    if (!centerModalReferral || !chosenCenterId) {
      showToast('Please select an accredited diagnostic center.', 'warning');
      return;
    }

    setIsAssigningCenter(true);
    try {
      await referralsService.selectDiagnosticCenter({
        referralId: centerModalReferral.id,
        diagnosticCenterId: chosenCenterId
      });
      await refreshCareData();
      setCenterModalReferral(null);
      setChosenCenterId('');
      showToast('Diagnostic center assigned! Your request has been sent to the center.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not assign diagnostic center.', 'error');
    } finally {
      setIsAssigningCenter(false);
    }
  };

  const handleAttachExisting = async (e) => {
    e.preventDefault();
    if (!submitModalReferral || !selectedExistingReportId) {
      showToast('Please select an existing medical report to attach.', 'warning');
      return;
    }

    setIsAttaching(true);
    try {
      await referralsService.attachReport({
        referralId: submitModalReferral.id,
        medicalReportId: selectedExistingReportId,
        patientNote: attachNote.trim()
      });
      await refreshCareData();
      setSubmitModalReferral(null);
      setSelectedExistingReportId('');
      setAttachNote('');
      showToast('Medical report attached to referral and referring doctor notified.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to attach medical report.', 'error');
    } finally {
      setIsAttaching(false);
    }
  };

  return (
    <div style={{ maxWidth: '980px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
          Requested Medical Tests & Diagnostic Visits
        </h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Review doctor-ordered tests, choose an accredited Diagnostic Center if unassigned, track billing & payment receipts, and view published reports.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="tab-strip-scroll">
        {[
          { id: 'all', label: `All (${counts.all})` },
          { id: 'pending', label: `Pending (${counts.pending})` },
          { id: 'accepted', label: `Accepted (${counts.accepted})` },
          { id: 'in_progress', label: `In Progress (${counts.in_progress})` },
          { id: 'result_uploaded', label: `Report Uploaded (${counts.result_uploaded})` },
          { id: 'completed', label: `Completed (${counts.completed})` },
          { id: 'cancelled', label: `Cancelled (${counts.cancelled})` }
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`btn btn-sm ${statusFilter === tab.id ? 'btn-primary' : 'btn-secondary'}`}
            style={{ minHeight: '40px' }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Referrals List */}
      {isLoadingData ? (
        <SkeletonLoader type="list" count={3} />
      ) : filteredReferrals.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredReferrals.map((ref) => {
            const isPending = ref.status === 'pending';
            const canSelectCenter = isPending && !ref.diagnostic_center_id;
            const order = ref.diagnosticOrder;
            const hasUnpaidCenterOrder = Boolean(order && order.payment_status !== 'fully_paid');
            const canPatientUploadSelf = (ref.status === 'pending' || ref.status === 'result_uploaded') && !hasUnpaidCenterOrder;
            const attached = ref.referral_reports || [];
            const reviewNotes = ref.referral_review_notes || [];
            const assignedCenterName = ref.diagnosticCenterInfo?.centerName || ref.diagnostic_center;

            return (
              <div
                key={ref.id}
                className="card"
                style={{
                  padding: '18px 20px',
                  borderLeft: isPending ? '4px solid var(--orange)' : '1px solid var(--cream-dark)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '16.5px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                        {ref.test_name}
                      </h3>
                      {ref.test_category && (
                        <span className="badge badge-neutral" style={{ fontSize: '10.5px' }}>{ref.test_category}</span>
                      )}
                      <StatusBadge status={ref.status} />
                      {order && <StatusBadge status={order.payment_status} size="sm" />}
                    </div>

                    <div style={{ fontSize: '13px', color: 'var(--graphite)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                        <Stethoscope size={13} color="var(--orange)" />
                        {ref.doctor ? `${ref.doctor.professionalTitle} ${ref.doctor.fullName}` : 'Referring Doctor'}
                      </span>
                      {ref.doctor?.specialization && <span>• {ref.doctor.specialization}</span>}
                    </div>

                    <div style={{ fontSize: '12px', color: 'var(--dark-muted)', marginTop: '5px', display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={12} />
                        Referred: <strong>{formatDisplayDate(ref.referral_date)}</strong>
                      </span>
                      {ref.recommended_date && (
                        <span>Recommended by: <strong>{formatDisplayDate(ref.recommended_date)}</strong></span>
                      )}
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Building2 size={12} />
                        Center: <strong>{assignedCenterName || 'Unassigned — Select a Center'}</strong>
                      </span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedReferral(ref)}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: '5px', minHeight: '42px' }}
                    >
                      <Eye size={14} />
                      <span>Details</span>
                    </button>

                    {canSelectCenter && (
                      <button
                        type="button"
                        onClick={() => {
                          setChosenCenterId(diagnosticDirectory?.[0]?.userId || '');
                          setCenterModalReferral(ref);
                        }}
                        className="btn btn-primary btn-sm"
                        style={{ gap: '5px', minHeight: '42px' }}
                      >
                        <Building2 size={14} />
                        <span>Select Diagnostic Center</span>
                      </button>
                    )}

                    {canPatientUploadSelf && !ref.diagnostic_center_id && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExistingReportId('');
                          setAttachNote('');
                          setSubmitModalReferral(ref);
                        }}
                        className="btn btn-brand btn-sm"
                        style={{ gap: '5px', minHeight: '42px' }}
                      >
                        <Upload size={14} />
                        <span>{attached.length > 0 ? 'Add Another Result' : 'Upload Test Result'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {ref.instructions && (
                  <div style={{ padding: '10px 14px', backgroundColor: 'var(--cream-light)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)', fontSize: '12.5px', color: 'var(--black)' }}>
                    <strong>Preparation / Instructions:</strong> {ref.instructions}
                  </div>
                )}

                {order && (
                  <div
                    style={{
                      padding: '12px 14px',
                      backgroundColor: 'var(--warm-white)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--cream-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', fontWeight: 700, color: 'var(--black)' }}>
                        <CreditCard size={14} color="var(--orange)" />
                        <span>Diagnostic Billing & Payment Status</span>
                      </div>
                      <StatusBadge status={order.payment_status} size="sm" />
                    </div>
                    <div style={{ display: 'flex', gap: '18px', flexWrap: 'wrap', fontSize: '12.5px', color: 'var(--graphite)' }}>
                      <span>Total Price: <strong>{Number(order.total_price).toFixed(2)}</strong></span>
                      <span>Paid: <strong>{Number(order.paid_amount).toFixed(2)}</strong></span>
                      <span>Due: <strong style={{ color: Number(order.due_amount) > 0 ? 'var(--orange-deep)' : 'var(--green-dark)' }}>{Number(order.due_amount).toFixed(2)}</strong></span>
                    </div>
                    {Number(order.due_amount) > 0 && (
                      <div style={{ fontSize: '12px', color: 'var(--orange-deep)' }}>
                        Report publication unlocks automatically once the remaining balance is paid at {assignedCenterName}.
                      </div>
                    )}
                    {order.transactions && order.transactions.length > 0 && (
                      <div style={{ fontSize: '11.5px', color: 'var(--dark-muted)', borderTop: '1px solid var(--cream-border)', paddingTop: '6px' }}>
                        <strong>Receipts:</strong>{' '}
                        {order.transactions
                          .map(tx => `${tx.receipt_number} (${Number(tx.amount).toFixed(2)} via ${tx.payment_method.replace(/_/g, ' ')} on ${formatDisplayDate(tx.paid_at?.slice(0, 10))})`)
                          .join(' • ')}
                      </div>
                    )}
                  </div>
                )}

                {attached.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--green-dark)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <FileCheck2 size={14} />
                      <span>Submitted Result Reports ({attached.length})</span>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {attached.map((item) => (
                        <Link
                          key={item.id}
                          to={`/reports/${item.medical_report_id}`}
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '12px', gap: '5px' }}
                        >
                          <span>{item.medical_reports?.test_name || 'Medical Report'}</span>
                          <span style={{ color: 'var(--dark-muted)' }}>({formatDisplayDate(item.medical_reports?.test_date)})</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                {reviewNotes.length > 0 && (
                  <div style={{ padding: '10px 14px', backgroundColor: 'var(--green-pale)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--green-border)', fontSize: '12.5px', color: 'var(--green-dark)' }}>
                    <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
                      <MessageSquare size={13} />
                      <span>Doctor Review Note ({ref.doctor ? `${ref.doctor.professionalTitle} ${ref.doctor.fullName}` : 'Doctor'})</span>
                    </div>
                    {reviewNotes.map(n => (
                      <div key={n.id} style={{ marginTop: '2px' }}>
                        {n.note} <span style={{ fontSize: '11px', opacity: 0.8 }}>• {formatDisplayDate(n.created_at?.slice(0, 10))}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card" style={{ padding: '52px 24px', textAlign: 'center' }}>
          <ClipboardList size={36} color="var(--text-muted)" style={{ margin: '0 auto 12px auto' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--black)', marginBottom: '6px' }}>
            No {statusFilter === 'all' ? '' : statusFilter.replace(/_/g, ' ')} test referrals
          </h2>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', maxWidth: '420px', margin: '0 auto' }}>
            When a connected doctor requests a blood panel or diagnostic test for you, it will appear here with diagnostic center selection, billing receipts, and uploaded reports.
          </p>
        </div>
      )}

      {/* Walk-in Diagnostic Center Orders & Receipts (Scenario C) */}
      {walkInOrders.length > 0 && (
        <div className="card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CreditCard size={18} color="var(--orange)" />
            <h2 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Direct Diagnostic Center Tests & Billing ({walkInOrders.length})
            </h2>
          </div>
          {walkInOrders.map(ord => (
            <div
              key={ord.id}
              style={{
                padding: '14px 16px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--cream-border)',
                backgroundColor: 'var(--warm-white)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px'
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '15px', color: 'var(--black)' }}>{ord.test_name}</strong>
                  <StatusBadge status={ord.order_status} size="sm" />
                  <StatusBadge status={ord.payment_status} size="sm" />
                </div>
                <div style={{ fontSize: '12.5px', color: 'var(--graphite)', marginTop: '4px' }}>
                  Center: <strong>{ord.center?.centerName || 'Diagnostic Center'}</strong> • Total: <strong>{Number(ord.total_price).toFixed(2)}</strong> • Paid: <strong>{Number(ord.paid_amount).toFixed(2)}</strong> • Due: <strong>{Number(ord.due_amount).toFixed(2)}</strong>
                </div>
              </div>
              {ord.medical_report_id && (
                <Link to={`/reports/${ord.medical_report_id}`} className="btn btn-brand btn-sm" style={{ gap: '5px' }}>
                  <FileCheck2 size={14} />
                  <span>View Report</span>
                </Link>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Scenario B: Select Diagnostic Center Modal */}
      <Modal
        isOpen={Boolean(centerModalReferral)}
        onClose={() => setCenterModalReferral(null)}
        title={`Select Diagnostic Center: ${centerModalReferral?.test_name || ''}`}
        maxWidth="560px"
      >
        <form onSubmit={handleSelectCenterSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={{ fontSize: '13px', color: 'var(--graphite)', margin: 0 }}>
            Choose a verified Diagnostic Center to perform your test. Your request will appear directly in the selected center&apos;s workspace.
          </p>

          {(diagnosticDirectory || []).length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '320px', overflowY: 'auto' }}>
              {(diagnosticDirectory || []).map(center => {
                const selected = chosenCenterId === center.userId;
                return (
                  <label
                    key={center.userId}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-md)',
                      border: selected ? '2px solid var(--orange)' : '1px solid var(--cream-border)',
                      backgroundColor: selected ? 'var(--orange-subtle)' : 'var(--warm-white)',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <input
                          type="radio"
                          name="chosen-dc"
                          checked={selected}
                          onChange={() => setChosenCenterId(center.userId)}
                        />
                        <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--black)' }}>{center.centerName}</span>
                      </div>
                      <span className="badge badge-neutral" style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>
                        {center.centerCode}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', paddingLeft: '22px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <MapPin size={11} /> {center.address}{center.city ? `, ${center.city}` : ''}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Phone size={11} /> {center.phone}
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          ) : (
            <div style={{ padding: '14px', backgroundColor: 'var(--cream-light)', borderRadius: 'var(--radius-sm)', fontSize: '13px', color: 'var(--text-secondary)' }}>
              No approved diagnostic centers are currently registered in the directory.
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" onClick={() => setCenterModalReferral(null)} className="btn btn-secondary btn-sm">
              Cancel
            </button>
            <button
              type="submit"
              disabled={isAssigningCenter || !chosenCenterId}
              className="btn btn-brand btn-sm"
              style={{ gap: '6px' }}
            >
              {isAssigningCenter ? <LoadingSpinner size="xs" color="#fff" /> : <Building2 size={14} />}
              <span>{isAssigningCenter ? 'Assigning...' : 'Confirm Diagnostic Center'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Referral Instructions Detail Modal */}
      <Modal
        isOpen={Boolean(selectedReferral)}
        onClose={() => setSelectedReferral(null)}
        title={selectedReferral?.test_name || 'Referral Details'}
        maxWidth="540px"
        secondaryText="Close"
      >
        {selectedReferral && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontWeight: 700, color: 'var(--black)' }}>
                {selectedReferral.doctor
                  ? `${selectedReferral.doctor.professionalTitle} ${selectedReferral.doctor.fullName}`
                  : 'Referring Doctor'}
              </span>
              <StatusBadge status={selectedReferral.status} />
            </div>
            <div style={{ padding: '12px', backgroundColor: 'var(--warm-white)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div><strong>Referral Date:</strong> {formatDisplayDate(selectedReferral.referral_date)}</div>
              <div><strong>Recommended By:</strong> {selectedReferral.recommended_date ? formatDisplayDate(selectedReferral.recommended_date) : 'As soon as convenient'}</div>
              <div><strong>Category:</strong> {selectedReferral.test_category || 'General'}</div>
              <div><strong>Diagnostic Center:</strong> {selectedReferral.diagnosticCenterInfo?.centerName || selectedReferral.diagnostic_center || 'Unassigned'}</div>
              <div><strong>Instructions:</strong> {selectedReferral.instructions || 'None specified'}</div>
              {selectedReferral.doctor_notes && <div><strong>Doctor Notes:</strong> {selectedReferral.doctor_notes}</div>}
              {selectedReferral.cancellation_reason && <div><strong>Cancellation Reason:</strong> {selectedReferral.cancellation_reason}</div>}
            </div>
          </div>
        )}
      </Modal>

      {/* Upload or Attach Result Modal (Non-Center Referrals) */}
      <Modal
        isOpen={Boolean(submitModalReferral)}
        onClose={() => setSubmitModalReferral(null)}
        title={`Submit Result: ${submitModalReferral?.test_name || ''}`}
        maxWidth="560px"
      >
        {submitModalReferral && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              style={{
                padding: '14px 16px',
                backgroundColor: 'var(--cream-light)',
                border: '1px solid var(--orange)',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px'
              }}
            >
              <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--black)' }}>
                Option 1: Upload a New Report File (with In-Browser OCR)
              </div>
              <p style={{ fontSize: '12.5px', color: 'var(--graphite)', margin: 0, lineHeight: 1.45 }}>
                Upload a new PDF, JPG, or PNG lab report, review OCR-extracted values with mandatory verification, and link it automatically to this referral.
              </p>
              <button
                type="button"
                onClick={() => {
                  const id = submitModalReferral.id;
                  setSubmitModalReferral(null);
                  navigate(`/upload?referralId=${encodeURIComponent(id)}`);
                }}
                className="btn btn-brand btn-sm"
                style={{ alignSelf: 'flex-start', gap: '6px', minHeight: '42px' }}
              >
                <Upload size={14} />
                <span>Upload New Report & Run OCR</span>
              </button>
            </div>

            <form
              onSubmit={handleAttachExisting}
              style={{
                padding: '14px 16px',
                backgroundColor: 'var(--warm-white)',
                border: '1px solid var(--cream-border)',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--black)' }}>
                Option 2: Attach an Existing Report from My Vault
              </div>
              <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>
                Select a medical report you already uploaded to LabReportHub without creating duplicate records.
              </p>

              {availableReportsToAttach.length > 0 ? (
                <>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor="attach-existing-select">Select Report *</label>
                    <select
                      id="attach-existing-select"
                      className="select-field"
                      value={selectedExistingReportId}
                      onChange={(e) => setSelectedExistingReportId(e.target.value)}
                      required
                    >
                      <option value="">-- Choose an existing report --</option>
                      {availableReportsToAttach.map(rep => (
                        <option key={rep.id} value={rep.id}>
                          {rep.testName} • {formatDisplayDate(rep.isoDate || rep.date)} ({rep.diagnosticCenter})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor="attach-existing-note">Optional Note for Doctor</label>
                    <input
                      id="attach-existing-note"
                      type="text"
                      className="input-field"
                      placeholder="e.g. Completed at requested diagnostic center"
                      value={attachNote}
                      onChange={(e) => setAttachNote(e.target.value)}
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '4px' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSubmitModalReferral(null)}>
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isAttaching || !selectedExistingReportId}
                      className="btn btn-primary btn-sm"
                      style={{ gap: '6px' }}
                    >
                      {isAttaching ? <LoadingSpinner size="xs" color="#fff" /> : <Link2 size={14} />}
                      <span>{isAttaching ? 'Attaching...' : 'Attach Existing Report'}</span>
                    </button>
                  </div>
                </>
              ) : (
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                  No additional unattached reports available in your vault. Use Option 1 above to upload a new report.
                </div>
              )}
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}
