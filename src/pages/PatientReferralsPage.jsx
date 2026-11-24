import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Upload,
  Link2,
  Calendar,
  Building2,
  Stethoscope,
  CheckCircle2,
  Eye,
  MessageSquare,
  FileCheck2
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
  const { referrals, reports, refreshCareData, isLoadingData, showToast } = useApp();

  const [statusFilter, setStatusFilter] = useState('pending');
  const [selectedReferral, setSelectedReferral] = useState(null);
  const [submitModalReferral, setSubmitModalReferral] = useState(null);
  const [selectedExistingReportId, setSelectedExistingReportId] = useState('');
  const [attachNote, setAttachNote] = useState('');
  const [isAttaching, setIsAttaching] = useState(false);

  const counts = useMemo(() => {
    const list = referrals || [];
    return {
      all: list.length,
      pending: list.filter(r => r.status === 'pending').length,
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

  const availableReportsToAttach = useMemo(() => {
    if (!submitModalReferral) return [];
    const attachedIds = new Set(
      (submitModalReferral.referral_reports || []).map(rr => rr.medical_report_id)
    );
    return (reports || []).filter(rep => !attachedIds.has(rep.id));
  }, [submitModalReferral, reports]);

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
    <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
          Requested Medical Tests
        </h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Review diagnostic tests ordered by your doctors, follow preparation instructions, and upload or link your verified lab reports.
        </p>
      </div>

      {/* Filter Tabs */}
      <div className="tab-strip-scroll">
        {[
          { id: 'pending', label: `Pending (${counts.pending})` },
          { id: 'result_uploaded', label: `Results Uploaded (${counts.result_uploaded})` },
          { id: 'completed', label: `Completed (${counts.completed})` },
          { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
          { id: 'all', label: `All (${counts.all})` }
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
            const canSubmitResult = ref.status === 'pending' || ref.status === 'result_uploaded';
            const attached = ref.referral_reports || [];
            const reviewNotes = ref.referral_review_notes || [];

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
                      {ref.diagnostic_center && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Building2 size={12} />
                          Preferred Lab: <strong>{ref.diagnostic_center}</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => setSelectedReferral(ref)}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: '5px', minHeight: '44px' }}
                    >
                      <Eye size={14} />
                      <span>Details</span>
                    </button>
                    {canSubmitResult && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedExistingReportId('');
                          setAttachNote('');
                          setSubmitModalReferral(ref);
                        }}
                        className="btn btn-brand btn-sm"
                        style={{ gap: '5px', minHeight: '44px' }}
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
            When a connected doctor requests a blood panel or diagnostic test for you, it will appear here with preparation details and result upload options.
          </p>
        </div>
      )}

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
              <div><strong>Preferred Laboratory:</strong> {selectedReferral.diagnostic_center || 'Any accredited diagnostic lab'}</div>
              <div><strong>Instructions:</strong> {selectedReferral.instructions || 'None specified'}</div>
              {selectedReferral.doctor_notes && <div><strong>Doctor Notes:</strong> {selectedReferral.doctor_notes}</div>}
              {selectedReferral.cancellation_reason && <div><strong>Cancellation Reason:</strong> {selectedReferral.cancellation_reason}</div>}
            </div>
          </div>
        )}
      </Modal>

      {/* Upload or Attach Result Modal */}
      <Modal
        isOpen={Boolean(submitModalReferral)}
        onClose={() => setSubmitModalReferral(null)}
        title={`Submit Result: ${submitModalReferral?.test_name || ''}`}
        maxWidth="560px"
      >
        {submitModalReferral && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Option 1: Upload New Report via existing OCR pipeline */}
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

            {/* Option 2: Attach Existing Report without duplication */}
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
