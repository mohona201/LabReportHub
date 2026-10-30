import React, { useEffect } from 'react';
import { X, AlertTriangle } from 'lucide-react';

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  primaryText,
  onPrimary,
  secondaryText = "Cancel",
  isDanger = false,
  maxWidth = '480px'
}) {
  // Lock body scroll when modal is active
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow || 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(23, 23, 23, 0.55)',
        backdropFilter: 'blur(3px)',
        WebkitBackdropFilter: 'blur(3px)',
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        boxSizing: 'border-box'
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="card modal-content"
        style={{
          width: '100%',
          maxWidth: maxWidth,
          maxHeight: 'calc(100dvh - 32px)',
          boxShadow: 'var(--shadow-floating)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          animation: 'fadeIn 0.2s ease-out',
          margin: 'auto'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div
          className="card-header modal-header"
          style={{
            padding: '16px 20px',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: '1px solid var(--border-subtle)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {isDanger && (
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--orange-light, #FDECE8)',
                  color: 'var(--deep-orange, #B83220)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <AlertTriangle size={18} strokeWidth={2.2} />
              </div>
            )}
            <h3 id="modal-title" style={{ fontSize: '16.5px', fontWeight: 700, color: 'var(--dark-black)', margin: 0 }}>
              {title}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="icon-btn"
            style={{ width: 36, height: 36, minHeight: '36px', minWidth: '36px', border: 'none' }}
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body with internal scrolling */}
        <div
          className="card-body modal-body"
          style={{
            padding: '20px',
            fontSize: '14px',
            color: 'var(--charcoal)',
            lineHeight: 1.5,
            overflowY: 'auto',
            flex: 1,
            WebkitOverflowScrolling: 'touch'
          }}
        >
          {children}
        </div>

        {/* Modal Footer */}
        <div
          className="modal-footer"
          style={{
            padding: '14px 20px',
            backgroundColor: 'var(--warm-white)',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '10px',
            flexShrink: 0,
            flexWrap: 'wrap'
          }}
        >
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            style={{ minHeight: '40px' }}
          >
            {secondaryText}
          </button>
          {primaryText && (
            <button
              type="button"
              className={`btn btn-sm ${isDanger ? 'btn-primary' : 'btn-primary'}`}
              style={{
                minHeight: '40px',
                ...(isDanger ? { backgroundColor: '#C85A0A', borderColor: '#C85A0A' } : {})
              }}
              onClick={onPrimary}
            >
              {primaryText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
