import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  FilePlus2,
  ClipboardList,
  FileText,
  Syringe,
  Eye,
  Download,
  CheckCircle2,
  MessageSquare,
  XCircle,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Droplets
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import doctorService from '../services/doctorService';
import storageService from '../services/storageService';
import referralsService from '../services/referralsService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import UploadPrescriptionModal from '../components/doctor/UploadPrescriptionModal';
import CreateReferralModal from '../components/doctor/CreateReferralModal';
import { formatDisplayDate } from '../utils/dateUtils';

export default function DoctorPatientDetailPage() {
  const { patientId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'reports';
  const focusReferralId = searchParams.get('referralId');

  const { user, refreshCareData, showToast, isSupabaseConfigured } = useApp();

  const [activeTab, setActiveTab] = useState(
    ['reports', 'vaccines', 'prescriptions', 'referrals'].includes(initialTab) ? initialTab : 'reports'
  );
  const [profileData, setProfileData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [accessError, setAccessError] = useState(null);
  const [expandedReportId, setExpandedReportId] = useState(null);

  // Modals
  const [isRxModalOpen, setIsRxModalOpen] = useState(false);
  const [isRefModalOpen, setIsRefModalOpen] = useState(false);
  const [reviewModalReferral, setReviewModalReferral] = useState(null);
  const [reviewNote, setReviewNote] = useState('');
  const [markCompleted, setMarkCompleted] = useState(true);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const [cancelModalReferral, setCancelModalReferral] = useState(null);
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

  const loadPatientChart = useCallback(async () => {
    if (!isSupabaseConfigured || !patientId) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setAccessError(null);
    try {
      const data = await doctorService.getPatientMedicalProfile(patientId);
      setProfileData(data);
    } catch (err) {
      setAccessError(err.message || 'You do not have active authorization to view this patient profile.');
    } finally {
      setIsLoading(false);
    }
  }, [isSupabaseConfigured, patientId]);

  useEffect(() => {
    loadPatientChart();
  }, [loadPatientChart]);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t && ['reports', 'vaccines', 'prescriptions', 'referrals'].includes(t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setSearchParams({ tab: tabId }, { replace: true });
  };

  const openDocumentPreview = async (filePath, { kind, title, subtitle, fileType, fileName }) => {
    if (!filePath) {
      showToast('No digital document file is attached to this record.', 'info');
      return;
    }

    setPreviewState({
      isOpen: true,
      title,
      subtitle,
      signedUrl: null,
      downloadUrl: null,
      fileType: fileType || 'PDF',
      fileName: fileName || 'document',
      isLoading: true,
      error: null
    });

    try {
      const { signedUrl, downloadUrl } = await storageService.getAuthorizedSignedUrls(filePath, {
        kind,
        downloadFileName: fileName || 'document'
      });
      if (!signedUrl) throw new Error('Unable to generate authorized access link.');
      setPreviewState(prev => ({ ...prev, signedUrl, downloadUrl, isLoading: false }));
    } catch (err) {
      setPreviewState(prev => ({ ...prev, isLoading: false, error: err.message }));
    }
  };

  const handleDownloadFile = async (filePath, kind, fileName) => {
    try {
      const signedUrl = await storageService.getAuthorizedSignedUrl(filePath, {
        kind,
        downloadFileName: fileName || 'document'
      });
      if (!signedUrl) throw new Error('Could not generate secure download link.');
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message || 'Download failed.', 'error');
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!reviewModalReferral) return;
    setIsSubmittingReview(true);
    try {
      await referralsService.reviewAndComplete({
        referralId: reviewModalReferral.id,
        reviewNote: reviewNote.trim(),
        markCompleted
      });
      setReviewModalReferral(null);
      setReviewNote('');
      await Promise.all([loadPatientChart(), refreshCareData()]);
      showToast(
        markCompleted ? 'Referral marked as completed and patient notified.' : 'Review note recorded.',
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Failed to submit clinical review.', 'error');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleConfirmCancelReferral = async () => {
    if (!cancelModalReferral) return;
    setIsSubmittingReview(true);
    try {
      await referralsService.cancelReferral({
        referralId: cancelModalReferral.id,
        reason: cancelReason.trim()
      });
      setCancelModalReferral(null);
      setCancelReason('');
      await Promise.all([loadPatientChart(), refreshCareData()]);
      showToast('Test referral cancelled.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to cancel referral.', 'error');
    } finally {
      setIsSubmittingReview(false);
    }
  };

  if (isLoading) {
    return (
      <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <SkeletonLoader height="110px" />
        <SkeletonLoader height="280px" />
      </div>
    );
  }

  if (accessError) {
    return (
      <div style={{ maxWidth: '760px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <Link to="/doctor/patients" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start', textDecoration: 'none', gap: '6px' }}>
          <ArrowLeft size={14} />
          <span>Back to My Patients</span>
        </Link>
        <div
          className="card"
          style={{
            padding: '28px',
            border: '1px solid #E8B4A6',
            backgroundColor: '#FDECE8',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '14px'
          }}
        >
          <ShieldAlert size={24} style={{ color: '#8A2A1A', flexShrink: 0 }} />
          <div>
            <h1 style={{ fontSize: '19px', fontWeight: 800, color: '#8A2A1A', margin: '0 0 6px 0' }}>
              Patient Access Unavailable
            </h1>
            <p style={{ fontSize: '13.5px', color: '#8A2A1A', margin: 0 }}>{accessError}</p>
          </div>
        </div>
      </div>
    );
  }

  const patient = profileData?.patient || { id: patientId, fullName: 'Connected Patient' };
  const connection = profileData?.connection || {};
  const reports = profileData?.reports || [];
  const vaccines = profileData?.vaccines || [];
  const prescriptions = profileData?.prescriptions || [];
  const referrals = profileData?.referrals || [];

  const patientOptions = [{ id: patient.id, fullName: patient.fullName, bloodGroup: patient.bloodGroup }];

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <Link to="/doctor/patients" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', textDecoration: 'none', marginBottom: '10px' }}>
          <ArrowLeft size={14} />
          <span>Back to Connected Patients</span>
        </Link>

        {/* Patient Header Card */}
        <div className="card" style={{ padding: '22px 24px', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                {patient.fullName}
              </h1>
              <StatusBadge status="active" />
              {patient.bloodGroup && (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    padding: '3px 8px',
                    borderRadius: '999px',
                    backgroundColor: '#FDECE8',
                    color: '#8A2A1A'
                  }}
                >
                  <Droplets size={11} />
                  {patient.bloodGroup}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '6px' }}>
              {patient.heightCm && <span>Height: {patient.heightCm} cm</span>}
              {patient.weightKg && <span>Weight: {patient.weightKg} kg</span>}
              {connection.activatedAt && <span>Authorized since {formatDisplayDate(connection.activatedAt)}</span>}
              <span>Read-only historical medical records</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setIsRxModalOpen(true)}
              className="btn btn-secondary btn-sm"
              style={{ minHeight: '42px', gap: '6px' }}
            >
              <FilePlus2 size={14} />
              <span>Upload Prescription</span>
            </button>
            <button
              type="button"
              onClick={() => setIsRefModalOpen(true)}
              className="btn btn-primary btn-sm"
              style={{ minHeight: '42px', gap: '6px' }}
            >
              <ClipboardList size={14} />
              <span>Refer Medical Test</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="tab-strip-scroll">
        {[
          { id: 'reports', label: `Medical Reports (${reports.length})` },
          { id: 'vaccines', label: `Vaccines (${vaccines.length})` },
          { id: 'prescriptions', label: `Prescriptions (${prescriptions.length})` },
          { id: 'referrals', label: `Test Referrals & Results (${referrals.length})` }
        ].map(tab => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchTab(tab.id)}
              style={{
                padding: '9px 16px',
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

      {/* TAB 1: Medical Reports */}
      {activeTab === 'reports' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {reports.length === 0 ? (
            <div className="card" style={{ padding: '36px 20px', textAlign: 'center' }}>
              <FileText size={28} style={{ color: 'var(--text-secondary)', marginBottom: '8px' }} />
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
                This patient has not uploaded any medical reports yet.
              </p>
            </div>
          ) : (
            reports.map((rep) => {
              const isExpanded = expandedReportId === rep.id;
              const results = rep.test_results || [];
              return (
                <div key={rep.id} className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                          {rep.test_name}
                        </h2>
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: '999px',
                            backgroundColor: 'var(--cream)',
                            color: 'var(--text-secondary)'
                          }}
                        >
                          {rep.category || 'General'}
                        </span>
                      </div>
                      <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <span>Test Date: {formatDisplayDate(rep.test_date)}</span>
                        {rep.diagnostic_center && <span>• Lab: {rep.diagnostic_center}</span>}
                        <span>• {results.length} parameter{results.length === 1 ? '' : 's'}</span>
                      </div>
                      {rep.notes && (
                        <p style={{ fontSize: '12.5px', color: 'var(--text-primary)', margin: '6px 0 0 0' }}>
                          {rep.notes}
                        </p>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {results.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setExpandedReportId(isExpanded ? null : rep.id)}
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: '40px', gap: '5px' }}
                        >
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          <span>{isExpanded ? 'Hide Parameters' : 'View Parameters'}</span>
                        </button>
                      )}
                      {rep.file_path && (
                        <button
                          type="button"
                          onClick={() => openDocumentPreview(rep.file_path, {
                            kind: 'report',
                            title: rep.test_name,
                            subtitle: `${rep.diagnostic_center || 'Medical Report'} • ${formatDisplayDate(rep.test_date)}`,
                            fileType: rep.file_type,
                            fileName: `${rep.test_name}.${String(rep.file_type).toLowerCase() === 'pdf' ? 'pdf' : 'jpg'}`
                          })}
                          className="btn btn-primary btn-sm"
                          style={{ minHeight: '40px', gap: '5px' }}
                        >
                          <Eye size={14} />
                          <span>Original File</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && results.length > 0 && (
                    <div style={{ overflowX: 'auto', border: '1px solid var(--cream-border)', borderRadius: 'var(--radius-md)' }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                        <thead>
                          <tr style={{ backgroundColor: 'var(--warm-white)', borderBottom: '1px solid var(--cream-border)' }}>
                            <th style={{ textAlign: 'left', padding: '10px 12px', fontWeight: 700 }}>Parameter</th>
                            <th style={{ textAlign: 'left', padding: '10px 12px', fontWeight: 700 }}>Value</th>
                            <th style={{ textAlign: 'left', padding: '10px 12px', fontWeight: 700 }}>Reference Range</th>
                            <th style={{ textAlign: 'left', padding: '10px 12px', fontWeight: 700 }}>Flag</th>
                          </tr>
                        </thead>
                        <tbody>
                          {results.map((param) => (
                            <tr key={param.id} style={{ borderBottom: '1px solid var(--cream-border)' }}>
                              <td style={{ padding: '9px 12px', fontWeight: 600 }}>{param.parameter_name}</td>
                              <td style={{ padding: '9px 12px' }}>
                                {param.result_value ?? param.value ?? '—'} {param.unit || ''}
                              </td>
                              <td style={{ padding: '9px 12px', color: 'var(--text-secondary)' }}>
                                {param.reference_range || '—'}
                              </td>
                              <td style={{ padding: '9px 12px' }}>
                                <StatusBadge status={param.status || 'Normal'} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: Vaccines */}
      {activeTab === 'vaccines' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {vaccines.length === 0 ? (
            <div className="card" style={{ padding: '36px 20px', textAlign: 'center' }}>
              <Syringe size={28} style={{ color: 'var(--text-secondary)', marginBottom: '8px' }} />
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
                No vaccine or immunization records found for this patient.
              </p>
            </div>
          ) : (
            vaccines.map((vac) => (
              <div
                key={vac.id}
                className="card"
                style={{
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                      {vac.vaccine_name}
                    </h2>
                    {vac.dose_label && (
                      <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                        ({vac.dose_label})
                      </span>
                    )}
                    <StatusBadge status={vac.status || 'completed'} />
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <span>Administered: {formatDisplayDate(vac.date_given)}</span>
                    {vac.next_due_date && <span>• Next due: {formatDisplayDate(vac.next_due_date)}</span>}
                    {vac.provider_center && <span>• Center: {vac.provider_center}</span>}
                  </div>
                  {vac.notes && (
                    <p style={{ fontSize: '12.5px', color: 'var(--text-primary)', margin: '6px 0 0 0' }}>
                      {vac.notes}
                    </p>
                  )}
                </div>

                {vac.attachment_path && (
                  <button
                    type="button"
                    onClick={() => openDocumentPreview(vac.attachment_path, {
                      kind: 'vaccine',
                      title: `${vac.vaccine_name} Certificate`,
                      subtitle: `Administered ${formatDisplayDate(vac.date_given)}`,
                      fileType: vac.attachment_path.toLowerCase().endsWith('.pdf') ? 'PDF' : 'Image',
                      fileName: 'vaccine_record'
                    })}
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: '40px', gap: '6px' }}
                  >
                    <Eye size={14} />
                    <span>View Certificate</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: Prescriptions */}
      {activeTab === 'prescriptions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => setIsRxModalOpen(true)}
              className="btn btn-primary btn-sm"
              style={{ minHeight: '40px', gap: '6px' }}
            >
              <FilePlus2 size={14} />
              <span>Upload New Prescription</span>
            </button>
          </div>

          {prescriptions.length === 0 ? (
            <div className="card" style={{ padding: '36px 20px', textAlign: 'center' }}>
              <FilePlus2 size={28} style={{ color: 'var(--text-secondary)', marginBottom: '8px' }} />
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
                You have not uploaded any prescriptions for {patient.fullName} yet.
              </p>
            </div>
          ) : (
            prescriptions.map((rx) => (
              <div
                key={rx.id}
                className="card"
                style={{
                  padding: '18px 20px',
                  display: 'flex',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                    {rx.title || 'Medical Prescription'}
                  </h2>
                  <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    <span>Issued: {formatDisplayDate(rx.prescription_date)}</span>
                    {rx.follow_up_date && <span>• Follow-up: {formatDisplayDate(rx.follow_up_date)}</span>}
                    <span>• {rx.file_type || 'PDF'} ({rx.file_size || 'Document'})</span>
                  </div>
                  {rx.notes && (
                    <p style={{ fontSize: '13px', color: 'var(--text-primary)', margin: '8px 0 0 0', lineHeight: 1.5 }}>
                      {rx.notes}
                    </p>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={() => openDocumentPreview(rx.storage_path, {
                      kind: 'prescription',
                      title: rx.title || 'Medical Prescription',
                      subtitle: `Issued to ${patient.fullName} • ${formatDisplayDate(rx.prescription_date)}`,
                      fileType: rx.file_type,
                      fileName: rx.file_name
                    })}
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: '40px', gap: '6px' }}
                  >
                    <Eye size={14} />
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadFile(rx.storage_path, 'prescription', rx.file_name)}
                    className="btn btn-primary btn-sm"
                    style={{ minHeight: '40px', gap: '6px' }}
                  >
                    <Download size={14} />
                    <span>Download</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: Test Referrals & Results */}
      {activeTab === 'referrals' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => setIsRefModalOpen(true)}
              className="btn btn-primary btn-sm"
              style={{ minHeight: '40px', gap: '6px' }}
            >
              <ClipboardList size={14} />
              <span>Request Additional Test</span>
            </button>
          </div>

          {referrals.length === 0 ? (
            <div className="card" style={{ padding: '36px 20px', textAlign: 'center' }}>
              <ClipboardList size={28} style={{ color: 'var(--text-secondary)', marginBottom: '8px' }} />
              <p style={{ fontSize: '14px', color: 'var(--text-secondary)', margin: 0 }}>
                No medical test referrals created for {patient.fullName} yet.
              </p>
            </div>
          ) : (
            referrals.map((ref) => {
              const isHighlighted = focusReferralId === ref.id;
              const attached = ref.referral_reports || [];
              const notesList = ref.referral_review_notes || [];

              return (
                <div
                  key={ref.id}
                  className="card"
                  style={{
                    padding: '18px 20px',
                    border: isHighlighted ? '2px solid var(--black)' : '1px solid var(--cream-border)',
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
                        {ref.test_category && (
                          <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            • {ref.test_category}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <span>Referred: {formatDisplayDate(ref.referral_date)}</span>
                        {ref.recommended_date && <span>• Recommended by: {formatDisplayDate(ref.recommended_date)}</span>}
                        {ref.diagnosticCenterInfo ? (
                          <span>
                            • Assigned Lab: <strong>{ref.diagnosticCenterInfo.centerName}</strong> ({ref.diagnosticCenterInfo.centerCode})
                          </span>
                        ) : ref.diagnostic_center ? (
                          <span>• Preferred Lab: {ref.diagnostic_center}</span>
                        ) : (
                          <span>• Diagnostic Center: Open for Patient Selection</span>
                        )}
                      </div>
                      {ref.diagnosticOrder && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                          <StatusBadge status={ref.diagnosticOrder.payment_status} size="sm" />
                          <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                            Total: {Number(ref.diagnosticOrder.total_price).toFixed(2)} • Due:{' '}
                            {Number(ref.diagnosticOrder.due_amount).toFixed(2)}
                          </span>
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {ref.status === 'result_uploaded' && (
                        <button
                          type="button"
                          onClick={() => {
                            setReviewModalReferral(ref);
                            setMarkCompleted(true);
                            setReviewNote('');
                          }}
                          className="btn btn-primary btn-sm"
                          style={{ minHeight: '40px', gap: '6px' }}
                        >
                          <CheckCircle2 size={14} />
                          <span>Review &amp; Complete</span>
                        </button>
                      )}
                      {['pending', 'accepted', 'in_progress', 'result_uploaded'].includes(ref.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelModalReferral(ref);
                            setCancelReason('');
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: '40px', color: '#8A2A1A', gap: '5px' }}
                        >
                          <XCircle size={14} />
                          <span>Cancel</span>
                        </button>
                      )}
                      {ref.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => setIsRxModalOpen(true)}
                          className="btn btn-secondary btn-sm"
                          style={{ minHeight: '40px', gap: '6px' }}
                        >
                          <FilePlus2 size={14} />
                          <span>Follow-up Prescription</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {(ref.instructions || ref.doctor_notes) && (
                    <div style={{ fontSize: '12.5px', color: 'var(--text-primary)', backgroundColor: 'var(--warm-white)', padding: '10px 12px', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)' }}>
                      {ref.instructions && <p style={{ margin: '0 0 4px 0' }}><strong>Preparation:</strong> {ref.instructions}</p>}
                      {ref.doctor_notes && <p style={{ margin: 0 }}><strong>Referral Notes:</strong> {ref.doctor_notes}</p>}
                    </div>
                  )}

                  {/* Attached Patient Reports */}
                  {attached.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--black)', textTransform: 'uppercase' }}>
                        Submitted Test Result Documents ({attached.length})
                      </span>
                      {attached.map((att) => {
                        const rep = att.medical_reports;
                        const params = rep?.test_results || [];
                        return (
                          <div
                            key={att.id}
                            style={{
                              padding: '12px 14px',
                              borderRadius: 'var(--radius-md)',
                              border: '1px solid var(--cream-border)',
                              backgroundColor: '#FFFFFF',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '10px'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                              <div>
                                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--black)' }}>
                                  {rep?.test_name || 'Attached Lab Report'}
                                </div>
                                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                                  {rep?.test_date ? `Report Date: ${formatDisplayDate(rep.test_date)}` : ''}
                                  {rep?.diagnostic_center ? ` • ${rep.diagnostic_center}` : ''}
                                  {att.created_at ? ` • Linked ${formatDisplayDate(att.created_at)}` : ''}
                                </div>
                                {att.patient_note && (
                                  <p style={{ fontSize: '12.5px', color: 'var(--text-primary)', margin: '4px 0 0 0' }}>
                                    <strong>Patient note:</strong> &ldquo;{att.patient_note}&rdquo;
                                  </p>
                                )}
                              </div>

                              {rep?.file_path && (
                                <button
                                  type="button"
                                  onClick={() => openDocumentPreview(rep.file_path, {
                                    kind: 'report',
                                    title: rep.test_name,
                                    subtitle: `Submitted for ${ref.test_name} • ${formatDisplayDate(rep.test_date)}`,
                                    fileType: rep.file_type,
                                    fileName: `${rep.test_name}.${String(rep.file_type).toLowerCase() === 'pdf' ? 'pdf' : 'jpg'}`
                                  })}
                                  className="btn btn-secondary btn-sm"
                                  style={{ minHeight: '38px', gap: '5px' }}
                                >
                                  <Eye size={13} />
                                  <span>Inspect Document</span>
                                </button>
                              )}
                            </div>

                            {params.length > 0 && (
                              <div style={{ overflowX: 'auto', border: '1px solid var(--cream-border)', borderRadius: 'var(--radius-md)' }}>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                                  <thead>
                                    <tr style={{ backgroundColor: 'var(--warm-white)', borderBottom: '1px solid var(--cream-border)' }}>
                                      <th style={{ textAlign: 'left', padding: '7px 10px' }}>Parameter</th>
                                      <th style={{ textAlign: 'left', padding: '7px 10px' }}>Value</th>
                                      <th style={{ textAlign: 'left', padding: '7px 10px' }}>Reference</th>
                                      <th style={{ textAlign: 'left', padding: '7px 10px' }}>Status</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {params.map(p => (
                                      <tr key={p.id} style={{ borderBottom: '1px solid var(--cream-border)' }}>
                                        <td style={{ padding: '7px 10px', fontWeight: 600 }}>{p.parameter_name}</td>
                                        <td style={{ padding: '7px 10px' }}>{p.result_value ?? p.value ?? '—'} {p.unit || ''}</td>
                                        <td style={{ padding: '7px 10px', color: 'var(--text-secondary)' }}>{p.reference_range || '—'}</td>
                                        <td style={{ padding: '7px 10px' }}><StatusBadge status={p.status || 'Normal'} /></td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Attributable Doctor Review Notes */}
                  {notesList.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--black)', textTransform: 'uppercase' }}>
                        Doctor Review Notes
                      </span>
                      {notesList.map((n) => (
                        <div
                          key={n.id}
                          style={{
                            padding: '10px 12px',
                            borderRadius: 'var(--radius-md)',
                            backgroundColor: '#ECF7EE',
                            border: '1px solid #B7DEC2',
                            display: 'flex',
                            gap: '8px',
                            alignItems: 'flex-start',
                            fontSize: '13px',
                            color: '#174B27'
                          }}
                        >
                          <MessageSquare size={14} style={{ flexShrink: 0, marginTop: '3px' }} />
                          <div>
                            <p style={{ margin: 0 }}>{n.note}</p>
                            <span style={{ fontSize: '11.5px', opacity: 0.85 }}>
                              Recorded {formatDisplayDate(n.created_at)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Upload Prescription Modal */}
      <UploadPrescriptionModal
        isOpen={isRxModalOpen}
        onClose={() => setIsRxModalOpen(false)}
        doctorId={user?.id}
        patients={patientOptions}
        fixedPatientId={patient.id}
        showToast={showToast}
        onSuccess={async () => {
          await Promise.all([loadPatientChart(), refreshCareData()]);
          switchTab('prescriptions');
        }}
      />

      {/* Create Referral Modal */}
      <CreateReferralModal
        isOpen={isRefModalOpen}
        onClose={() => setIsRefModalOpen(false)}
        patients={patientOptions}
        fixedPatientId={patient.id}
        showToast={showToast}
        onSuccess={async () => {
          await Promise.all([loadPatientChart(), refreshCareData()]);
          switchTab('referrals');
        }}
      />

      {/* Review & Complete Referral Modal */}
      <Modal
        isOpen={Boolean(reviewModalReferral)}
        onClose={() => setReviewModalReferral(null)}
        title={`Review: ${reviewModalReferral?.test_name || 'Test Referral'}`}
        secondaryText="Cancel"
      >
        <form onSubmit={handleSubmitReview} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label htmlFor="doc-review-note" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Clinical Review Note for Patient
            </label>
            <textarea
              id="doc-review-note"
              rows={3}
              className="input"
              placeholder="Summarize findings, next steps, or follow-up recommendations..."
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
            <span>Mark this test referral as Completed</span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="submit"
              disabled={isSubmittingReview}
              className="btn btn-primary"
              style={{ minHeight: '44px', gap: '8px' }}
            >
              {isSubmittingReview ? <LoadingSpinner size="sm" /> : <CheckCircle2 size={15} />}
              <span>{isSubmittingReview ? 'Saving...' : (markCompleted ? 'Save Note & Complete' : 'Save Review Note')}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Cancel Referral Modal */}
      <Modal
        isOpen={Boolean(cancelModalReferral)}
        onClose={() => setCancelModalReferral(null)}
        title="Cancel Test Referral"
        secondaryText="Keep Open"
        primaryText={isSubmittingReview ? 'Cancelling...' : 'Confirm Cancel Referral'}
        onPrimary={handleConfirmCancelReferral}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ fontSize: '13.5px', color: 'var(--text-primary)', margin: 0 }}>
            Cancel requested test <strong>{cancelModalReferral?.test_name}</strong> for {patient.fullName}?
          </p>
          <div>
            <label htmlFor="cancel-ref-reason" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Cancellation Reason (Optional)
            </label>
            <input
              id="cancel-ref-reason"
              type="text"
              className="input"
              placeholder="e.g., Replaced by updated panel"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </div>
        </div>
      </Modal>

      {/* Secure Document Preview Modal */}
      <DocumentPreviewModal
        isOpen={previewState.isOpen}
        onClose={() => setPreviewState(prev => ({ ...prev, isOpen: false }))}
        title={previewState.title}
        subtitle={previewState.subtitle}
        signedUrl={previewState.signedUrl}
        downloadUrl={previewState.downloadUrl}
        fileType={previewState.fileType}
        fileName={previewState.fileName}
        isLoading={previewState.isLoading}
        error={previewState.error}
      />
    </div>
  );
}
