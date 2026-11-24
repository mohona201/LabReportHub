import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ClipboardList,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  ArrowRight,
  Eye
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import referralsService from '../services/referralsService';
import storageService from '../services/storageService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import CreateReferralModal from '../components/doctor/CreateReferralModal';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import { formatDisplayDate } from '../utils/dateUtils';

export default function DoctorReferralsPage() {
  const {
    connections,
    referrals,
    refreshCareData,
    isLoadingData,
    showToast
  } = useApp();

  const [statusFilter, setStatusFilter] = useState('result_uploaded');
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [markCompleted, setMarkCompleted] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const [previewState, setPreviewState] = useState({
    isOpen: false,
    title: '',
    subtitle: '',
    signedUrl: null,
    fileType: 'PDF',
    fileName: '',
    isLoading: false,
    error: null
  });

  const activePatients = useMemo(() => {
    return (connections || [])
      .filter(c => c.status === 'active' && c.patient)
      .map(c => c.patient);
  }, [connections]);

  const counts = useMemo(() => {
    const list = referrals || [];
    return {
      all: list.length,
      result_uploaded: list.filter(r => r.status === 'result_uploaded').length,
      pending: list.filter(r => r.status === 'pending').length,
      completed: list.filter(r => r.status === 'completed').length,
      cancelled: list.filter(r => r.status === 'cancelled').length
    };
  }, [referrals]);

  const filteredReferrals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (referrals || []).filter((ref) => {
      if (statusFilter !== 'all' && ref.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (ref.test_name || '').toLowerCase().includes(q) ||
        (ref.patientName || '').toLowerCase().includes(q) ||
        (ref.test_category || '').toLowerCase().includes(q)
      );
    });
  }, [referrals, statusFilter, searchQuery]);

  const handleOpenPreview = async (rep, testName) => {
    if (!rep?.file_path) return;
    setPreviewState({
      isOpen: true,
      title: rep.test_name || 'Attached Report',
      subtitle: `For referral: ${testName} • ${formatDisplayDate(rep.test_date)}`,
      signedUrl: null,
      fileType: rep.file_type || 'PDF',
      fileName: `${rep.test_name || 'report'}.${String(rep.file_type).toLowerCase() === 'pdf' ? 'pdf' : 'jpg'}`,
      isLoading: true,
      error: null
    });

    try {
      const signedUrl = await storageService.getAuthorizedSignedUrl(rep.file_path, { kind: 'report' });
      if (!signedUrl) throw new Error('Unable to generate signed document URL.');
      setPreviewState(prev => ({ ...prev, signedUrl, isLoading: false }));
    } catch (err) {
      setPreviewState(prev => ({ ...prev, isLoading: false, error: err.message }));
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewTarget) return;
    setIsSubmitting(true);
    try {
      await referralsService.reviewAndComplete({
        referralId: reviewTarget.id,
        reviewNote: reviewNote.trim(),
        markCompleted
      });
      setReviewTarget(null);
      setReviewNote('');
      await refreshCareData();
      showToast(
        markCompleted ? 'Test referral marked as completed and patient notified.' : 'Clinical note saved.',
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Review submission failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setIsSubmitting(true);
    try {
      await referralsService.cancelReferral({
        referralId: cancelTarget.id,
        reason: cancelReason.trim()
      });
      setCancelTarget(null);
      setCancelReason('');
      await refreshCareData();
      showToast('Medical test referral cancelled.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not cancel referral.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '1060px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Medical Test Referrals
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Order structured diagnostic tests, monitor patient submissions, review OCR-verified findings, and mark referrals completed.
          </p>
        </div>

        <button
          type="button"
          disabled={activePatients.length === 0}
          onClick={() => setIsCreateOpen(true)}
          className="btn btn-primary btn-sm"
          style={{ minHeight: '42px', gap: '6px' }}
          title={activePatients.length === 0 ? 'Connect a patient first' : 'Create test referral'}
        >
          <Plus size={15} />
          <span>Request Medical Test</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="tab-strip-scroll">
        {[
          { id: 'result_uploaded', label: `Needs Review (${counts.result_uploaded})` },
          { id: 'pending', label: `Pending Patient Upload (${counts.pending})` },
          { id: 'completed', label: `Completed (${counts.completed})` },
          { id: 'cancelled', label: `Cancelled (${counts.cancelled})` },
          { id: 'all', label: `All (${counts.all})` }
        ].map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              style={{
                padding: '9px 15px',
                borderRadius: '999px',
                border: active ? '1px solid var(--black)' : '1px solid var(--cream-border)',
                backgroundColor: active ? 'var(--black)' : '#FFFFFF',
                color: active ? '#FFFFFF' : 'var(--text-primary)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                minHeight: '40px'
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search */}
      {(referrals || []).length > 0 && (
        <div className="card" style={{ padding: '12px 16px' }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)'
              }}
            />
            <input
              type="text"
              className="input"
              placeholder="Search referrals by test name, patient name, or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '36px' }}
              aria-label="Search referrals"
            />
          </div>
        </div>
      )}

      {/* List */}
      {isLoadingData && (referrals || []).length === 0 ? (
        <SkeletonLoader height="200px" />
      ) : filteredReferrals.length === 0 ? (
        <div className="card" style={{ padding: '44px 24px', textAlign: 'center' }}>
          <ClipboardList size={30} style={{ color: 'var(--text-secondary)', marginBottom: '10px' }} />
          <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--black)', margin: '0 0 6px 0' }}>
            No referrals in this view
          </h2>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '0 auto', maxWidth: '460px' }}>
            {activePatients.length === 0
              ? 'Establish an active patient connection before creating test referrals.'
              : 'Switch filter tabs above or request a new diagnostic test.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredReferrals.map((ref) => {
            const attached = ref.referral_reports || [];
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
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h2 style={{ fontSize: '16.5px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                        {ref.test_name}
                      </h2>
                      <StatusBadge status={ref.status} />
                      <Link
                        to={`/doctor/patients/${ref.patient_id}?tab=referrals&referralId=${ref.id}`}
                        style={{
                          fontSize: '12px',
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          backgroundColor: 'var(--cream)',
                          color: 'var(--black)',
                          textDecoration: 'none'
                        }}
                      >
                        {ref.patientName || 'Patient'}
                      </Link>
                    </div>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '5px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      <span>Referred: {formatDisplayDate(ref.referral_date)}</span>
                      {ref.recommended_date && <span>• Recommended by: {formatDisplayDate(ref.recommended_date)}</span>}
                      {ref.test_category && <span>• {ref.test_category}</span>}
                      {ref.diagnostic_center && <span>• Preferred Lab: {ref.diagnostic_center}</span>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <Link
                      to={`/doctor/patients/${ref.patient_id}?tab=referrals&referralId=${ref.id}`}
                      className="btn btn-secondary btn-sm"
                      style={{ textDecoration: 'none', minHeight: '40px', gap: '5px' }}
                    >
                      <span>Open Patient Chart</span>
                      <ArrowRight size={13} />
                    </Link>
                    {['pending', 'result_uploaded'].includes(ref.status) && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setReviewTarget(ref);
                            setMarkCompleted(true);
                            setReviewNote('');
                          }}
                          className="btn btn-primary btn-sm"
                          style={{ minHeight: '40px', gap: '5px' }}
                        >
                          <CheckCircle2 size={14} />
                          <span>Review</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCancelTarget(ref);
                            setCancelReason('');
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: '40px', color: '#8A2A1A' }}
                        >
                          <XCircle size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {attached.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {attached.map((att) => (
                      <div
                        key={att.id}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: 'var(--warm-white)',
                          border: '1px solid var(--cream-border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          flexWrap: 'wrap',
                          gap: '8px'
                        }}
                      >
                        <div style={{ fontSize: '12.5px', color: 'var(--text-primary)' }}>
                          <strong>{att.medical_reports?.test_name || 'Attached Report'}</strong>
                          {att.medical_reports?.test_date ? ` (${formatDisplayDate(att.medical_reports.test_date)})` : ''}
                          {att.patient_note ? ` — "${att.patient_note}"` : ''}
                        </div>
                        {att.medical_reports?.file_path && (
                          <button
                            type="button"
                            onClick={() => handleOpenPreview(att.medical_reports, ref.test_name)}
                            className="btn btn-secondary btn-sm"
                            style={{ minHeight: '34px', gap: '5px' }}
                          >
                            <Eye size={13} />
                            <span>Inspect</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CreateReferralModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        patients={activePatients}
        showToast={showToast}
        onSuccess={refreshCareData}
      />

      <Modal
        isOpen={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title={`Clinical Review: ${reviewTarget?.test_name || ''}`}
        secondaryText="Cancel"
      >
        <form onSubmit={handleSubmitReview} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label htmlFor="ref-global-review-note" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Review Note for {reviewTarget?.patientName || 'Patient'}
            </label>
            <textarea
              id="ref-global-review-note"
              rows={3}
              className="input"
              placeholder="Summary of clinical review or next steps..."
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              style={{ minHeight: '84px', paddingTop: '8px' }}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '13.5px', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={markCompleted}
              onChange={(e) => setMarkCompleted(e.target.checked)}
              style={{ width: '18px', height: '18px' }}
            />
            <span>Mark referral as Completed</span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-primary"
              style={{ minHeight: '44px', gap: '8px' }}
            >
              {isSubmitting ? <LoadingSpinner size="sm" /> : <CheckCircle2 size={15} />}
              <span>{isSubmitting ? 'Saving...' : (markCompleted ? 'Save & Mark Completed' : 'Save Review Note')}</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Medical Test Referral"
        secondaryText="Keep"
        primaryText={isSubmitting ? 'Cancelling...' : 'Confirm Cancel'}
        onPrimaryClick={handleConfirmCancel}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ fontSize: '13.5px', color: 'var(--text-primary)', margin: 0 }}>
            Cancel <strong>{cancelTarget?.test_name}</strong> for {cancelTarget?.patientName || 'this patient'}?
          </p>
          <input
            type="text"
            className="input"
            placeholder="Reason for cancellation (optional)"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
        </div>
      </Modal>

      <DocumentPreviewModal
        isOpen={previewState.isOpen}
        onClose={() => setPreviewState(prev => ({ ...prev, isOpen: false }))}
        title={previewState.title}
        subtitle={previewState.subtitle}
        signedUrl={previewState.signedUrl}
        fileType={previewState.fileType}
        fileName={previewState.fileName}
        isLoading={previewState.isLoading}
        error={previewState.error}
      />
    </div>
  );
}
