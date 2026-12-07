import React from 'react';
import { Download, ExternalLink, FileText, AlertCircle } from 'lucide-react';
import Modal from './Modal';
import LoadingSpinner from './animations/LoadingSpinner';

export default function DocumentPreviewModal({
  isOpen,
  onClose,
  title = 'Document Preview',
  subtitle = '',
  signedUrl = null,
  downloadUrl = null,
  fileType = 'PDF',
  fileName = 'document',
  isLoading = false,
  error = null
}) {
  const isPdf = String(fileType).toLowerCase() === 'pdf' || String(fileName).toLowerCase().endsWith('.pdf');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth="820px" secondaryText="Close">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {subtitle && (
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: 0 }}>{subtitle}</p>
        )}

        {isLoading ? (
          <div style={{ padding: '48px 16px', textAlign: 'center' }}>
            <LoadingSpinner size="md" centered label="Generating secure short-lived access link..." />
          </div>
        ) : error ? (
          <div
            style={{
              padding: '20px',
              backgroundColor: '#FDECE8',
              border: '1px solid #E8B4A6',
              borderRadius: 'var(--radius-md)',
              color: '#8A2A1A',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              fontSize: '13px'
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        ) : signedUrl ? (
          <>
            <div
              style={{
                border: '1px solid var(--cream-border)',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--warm-white)',
                overflow: 'hidden',
                minHeight: '340px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              {isPdf ? (
                <iframe
                  src={signedUrl}
                  title={title}
                  style={{ width: '100%', height: '480px', border: 'none' }}
                />
              ) : (
                <img
                  src={signedUrl}
                  alt={fileName}
                  style={{ maxWidth: '100%', maxHeight: '520px', objectFit: 'contain', display: 'block' }}
                />
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                <FileText size={14} />
                <span>{fileName}</span>
                <span>•</span>
                <span>Short-lived private link (3 min)</span>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <a
                  href={signedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ gap: '6px' }}
                >
                  <ExternalLink size={14} />
                  <span>Open in New Tab</span>
                </a>
                <a
                  href={downloadUrl || signedUrl}
                  download={fileName}
                  className="btn btn-brand btn-sm"
                  style={{ gap: '6px' }}
                >
                  <Download size={14} />
                  <span>Download</span>
                </a>
              </div>
            </div>
          </>
        ) : (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
            Document file is unavailable.
          </div>
        )}
      </div>
    </Modal>
  );
}
