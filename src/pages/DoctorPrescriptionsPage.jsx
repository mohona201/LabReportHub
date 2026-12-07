import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  FilePlus2,
  Search,
  Eye,
  Download,
  Calendar,
  FileText,
  Plus
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import storageService from '../services/storageService';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import UploadPrescriptionModal from '../components/doctor/UploadPrescriptionModal';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

export default function DoctorPrescriptionsPage() {
  const {
    user,
    connections,
    prescriptions,
    refreshCareData,
    isLoadingData,
    showToast
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [patientFilter, setPatientFilter] = useState('all');
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const [previewState, setPreviewState] = useState({
    isOpen: false,
    title: '',
    subtitle: '',
    signedUrl: null,
    downloadUrl: null,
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

  const filteredPrescriptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (prescriptions || []).filter((rx) => {
      if (patientFilter !== 'all' && rx.patient_id !== patientFilter) return false;
      if (!q) return true;
      return (
        (rx.title || '').toLowerCase().includes(q) ||
        (rx.patientName || '').toLowerCase().includes(q) ||
        (rx.notes || '').toLowerCase().includes(q)
      );
    });
  }, [prescriptions, patientFilter, searchQuery]);

  const handleOpenPreview = async (rx) => {
    setPreviewState({
      isOpen: true,
      title: rx.title || 'Medical Prescription',
      subtitle: `${rx.patientName || 'Connected Patient'} • Issued ${formatDisplayDate(rx.prescription_date)}`,
      signedUrl: null,
      downloadUrl: null,
      fileType: rx.file_type || 'PDF',
      fileName: rx.file_name || 'prescription',
      isLoading: true,
      error: null
    });

    try {
      const { signedUrl, downloadUrl } = await storageService.getAuthorizedSignedUrls(rx.storage_path, {
        kind: 'prescription',
        downloadFileName: rx.file_name || 'prescription'
      });
      if (!signedUrl) throw new Error('Unable to generate secure prescription access link.');
      setPreviewState(prev => ({ ...prev, signedUrl, downloadUrl, isLoading: false }));
    } catch (err) {
      setPreviewState(prev => ({ ...prev, isLoading: false, error: err.message }));
    }
  };

  const handleDownload = async (rx) => {
    try {
      const { downloadUrl, signedUrl } = await storageService.getAuthorizedSignedUrls(rx.storage_path, {
        kind: 'prescription',
        downloadFileName: rx.file_name || 'prescription'
      });
      const targetUrl = downloadUrl || signedUrl;
      if (!targetUrl) throw new Error('Unable to access prescription file.');
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message || 'Download failed.', 'error');
    }
  };

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Issued Prescriptions
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Upload immutable prescription PDFs or images directly to connected patients&apos; charts.
          </p>
        </div>

        <button
          type="button"
          disabled={activePatients.length === 0}
          onClick={() => setIsUploadOpen(true)}
          className="btn btn-primary btn-sm"
          style={{ minHeight: '42px', gap: '6px' }}
          title={activePatients.length === 0 ? 'Connect a patient first' : 'Upload prescription'}
        >
          <Plus size={15} />
          <span>Upload Prescription</span>
        </button>
      </div>

      {/* Filters */}
      {(prescriptions || []).length > 0 && (
        <div className="card" style={{ padding: '14px 16px' }}>
          <div className="grid-2">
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
                placeholder="Search by title, patient name, or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: '36px' }}
                aria-label="Search prescriptions"
              />
            </div>

            <select
              className="input"
              value={patientFilter}
              onChange={(e) => setPatientFilter(e.target.value)}
              aria-label="Filter prescriptions by patient"
            >
              <option value="all">All Connected Patients</option>
              {activePatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* List */}
      {isLoadingData && (prescriptions || []).length === 0 ? (
        <SkeletonLoader height="180px" />
      ) : filteredPrescriptions.length === 0 ? (
        <div className="card" style={{ padding: '44px 24px', textAlign: 'center' }}>
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              backgroundColor: 'var(--cream)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              marginBottom: '12px'
            }}
          >
            <FilePlus2 size={24} />
          </div>
          <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--black)', margin: '0 0 6px 0' }}>
            {(prescriptions || []).length === 0 ? 'No prescriptions uploaded yet' : 'No matching prescriptions'}
          </h2>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '0 auto 16px auto', maxWidth: '460px' }}>
            {activePatients.length === 0
              ? 'Once a patient establishes an active connection with you, you can upload prescriptions directly to their care history.'
              : 'Use the Upload Prescription button above to issue a signed document to a connected patient.'}
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredPrescriptions.map((rx) => (
            <div
              key={rx.id}
              className="card"
              style={{
                padding: '18px 20px',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '14px'
              }}
            >
              <div style={{ flex: 1, minWidth: '220px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: '16.5px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                    {rx.title || 'Medical Prescription'}
                  </h2>
                  <Link
                    to={`/doctor/patients/${rx.patient_id}?tab=prescriptions`}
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
                    {rx.patientName || 'Patient'}
                  </Link>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '6px' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Calendar size={13} /> Prescribed: {formatDisplayDate(rx.prescription_date)}
                  </span>
                  {rx.follow_up_date && (
                    <span>Follow-up: {formatDisplayDate(rx.follow_up_date)}</span>
                  )}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <FileText size={13} /> {rx.file_type || 'PDF'} ({rx.file_size || 'Document'})
                  </span>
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
                  onClick={() => handleOpenPreview(rx)}
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: '40px', gap: '6px' }}
                >
                  <Eye size={14} />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(rx)}
                  className="btn btn-primary btn-sm"
                  style={{ minHeight: '40px', gap: '6px' }}
                >
                  <Download size={14} />
                  <span>Download</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <UploadPrescriptionModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        doctorId={user?.id}
        patients={activePatients}
        showToast={showToast}
        onSuccess={refreshCareData}
      />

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
