import React, { useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FilePlus2,
  Eye,
  Download,
  Calendar,
  Stethoscope,
  Search,
  FileText
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import storageService from '../services/storageService';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

export default function PatientPrescriptionsPage() {
  const [searchParams] = useSearchParams();
  const highlightId = searchParams.get('highlight');
  const { prescriptions, isLoadingData, showToast } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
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

  const filteredPrescriptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (prescriptions || []).filter(rx => {
      if (!q) return true;
      return (
        (rx.title || '').toLowerCase().includes(q) ||
        (rx.doctor?.fullName || '').toLowerCase().includes(q) ||
        (rx.doctor?.specialization || '').toLowerCase().includes(q) ||
        (rx.notes || '').toLowerCase().includes(q)
      );
    });
  }, [prescriptions, searchQuery]);

  const handleOpenPreview = async (rx) => {
    setPreviewState({
      isOpen: true,
      title: rx.title || 'Medical Prescription',
      subtitle: `${rx.doctor ? `${rx.doctor.professionalTitle} ${rx.doctor.fullName} (${rx.doctor.specialization})` : 'Doctor'} • Prescribed ${formatDisplayDate(rx.prescription_date)}`,
      signedUrl: null,
      fileType: rx.file_type || 'PDF',
      fileName: rx.file_name || 'prescription',
      isLoading: true,
      error: null
    });

    try {
      const signedUrl = await storageService.getAuthorizedSignedUrl(rx.storage_path, {
        kind: 'prescription'
      });
      if (!signedUrl) throw new Error('Unable to generate secure prescription link.');
      setPreviewState(prev => ({ ...prev, signedUrl, isLoading: false }));
    } catch (err) {
      setPreviewState(prev => ({ ...prev, isLoading: false, error: err.message }));
    }
  };

  const handleDownload = async (rx) => {
    try {
      const signedUrl = await storageService.getAuthorizedSignedUrl(rx.storage_path, {
        kind: 'prescription',
        downloadFileName: rx.file_name || 'prescription'
      });
      if (!signedUrl) throw new Error('Unable to access prescription file.');
      window.open(signedUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      showToast(err.message || 'Download failed.', 'error');
    }
  };

  return (
    <div style={{ maxWidth: '940px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            My Prescriptions
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Chronological repository of immutable prescriptions uploaded by your connected doctors.
          </p>
        </div>
      </div>

      {/* Search */}
      {(prescriptions || []).length > 0 && (
        <div className="card" style={{ padding: '14px 18px' }}>
          <div style={{ position: 'relative' }}>
            <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-field"
              placeholder="Search prescriptions by title, doctor name, or specialization..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{ paddingLeft: '36px' }}
            />
          </div>
        </div>
      )}

      {/* List */}
      {isLoadingData ? (
        <SkeletonLoader type="list" count={3} />
      ) : filteredPrescriptions.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {filteredPrescriptions.map((rx) => {
            const isHighlighted = highlightId === rx.id;
            return (
              <div
                key={rx.id}
                className="card"
                style={{
                  padding: '18px 20px',
                  border: isHighlighted ? '2px solid var(--orange)' : '1px solid var(--cream-dark)',
                  backgroundColor: isHighlighted ? 'var(--orange-subtle)' : 'var(--white)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
                    <div
                      style={{
                        width: 42,
                        height: 42,
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: 'var(--green-soft)',
                        color: 'var(--green-dark)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      <FilePlus2 size={20} />
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <h3 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                          {rx.title || 'Medical Prescription'}
                        </h3>
                        <span className="badge badge-neutral" style={{ fontSize: '10.5px' }}>
                          {rx.file_type} {rx.file_size ? `• ${rx.file_size}` : ''}
                        </span>
                      </div>

                      <div style={{ fontSize: '13px', color: 'var(--graphite)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
                          <Stethoscope size={13} color="var(--orange)" />
                          {rx.doctor ? `${rx.doctor.professionalTitle} ${rx.doctor.fullName}` : 'Attending Doctor'}
                        </span>
                        {rx.doctor?.specialization && <span>• {rx.doctor.specialization}</span>}
                        {rx.doctor?.institution && <span>• {rx.doctor.institution}</span>}
                      </div>

                      <div style={{ fontSize: '12px', color: 'var(--dark-muted)', marginTop: '4px', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Calendar size={12} />
                          Prescribed: <strong>{formatDisplayDate(rx.prescription_date)}</strong>
                        </span>
                        <span>Uploaded: {formatDisplayDate(rx.created_at?.slice(0, 10))}</span>
                        {rx.follow_up_date && (
                          <span style={{ color: 'var(--orange-deep)', fontWeight: 600 }}>
                            Follow-up: {formatDisplayDate(rx.follow_up_date)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleOpenPreview(rx)}
                      className="btn btn-secondary btn-sm"
                      style={{ gap: '5px', minHeight: '44px' }}
                    >
                      <Eye size={14} />
                      <span>Preview</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(rx)}
                      className="btn btn-brand btn-sm"
                      style={{ gap: '5px', minHeight: '44px' }}
                    >
                      <Download size={14} />
                      <span>Download</span>
                    </button>
                  </div>
                </div>

                {rx.notes && (
                  <div
                    style={{
                      padding: '10px 14px',
                      backgroundColor: 'var(--warm-white)',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--cream-border)',
                      fontSize: '12.5px',
                      color: 'var(--graphite)'
                    }}
                  >
                    <strong>Doctor's Notes:</strong> {rx.notes}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="card" style={{ padding: '52px 24px', textAlign: 'center' }}>
          <FileText size={36} color="var(--text-muted)" style={{ margin: '0 auto 12px auto' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--black)', marginBottom: '6px' }}>
            {(prescriptions || []).length === 0 ? 'No Prescriptions Yet' : 'No Matching Prescriptions'}
          </h2>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', maxWidth: '420px', margin: '0 auto' }}>
            {(prescriptions || []).length === 0
              ? 'When your connected doctors upload prescriptions for your care, they will appear here permanently for viewing and download.'
              : 'Try adjusting your search filter.'}
          </p>
        </div>
      )}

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
