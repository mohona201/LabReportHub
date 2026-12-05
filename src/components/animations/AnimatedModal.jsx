import React, { useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, AlertTriangle } from 'lucide-react';
import { modalBackdropVariants, modalContentVariants } from './variants';

export default function AnimatedModal({
  isOpen,
  onClose,
  title,
  children,
  primaryText,
  onPrimary,
  onPrimaryClick,
  secondaryText,
  isDanger = false,
  maxWidth = '480px'
}) {
  const shouldReduceMotion = useReducedMotion();
  const resolvedSecondaryText = secondaryText !== undefined ? secondaryText : (primaryText ? 'Cancel' : '');
  const handlePrimaryAction = onPrimary || onPrimaryClick;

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

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="modal-backdrop"
          initial="hidden"
          animate="visible"
          exit="exit"
          variants={shouldReduceMotion ? { hidden: { opacity: 0 }, visible: { opacity: 1 }, exit: { opacity: 0 } } : modalBackdropVariants}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(23, 23, 23, 0.65)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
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
          <motion.div
            className="card modal-content"
            initial="hidden"
            animate="visible"
            exit="exit"
            variants={shouldReduceMotion ? { hidden: { opacity: 0 }, visible: { opacity: 1 }, exit: { opacity: 0 } } : modalContentVariants}
            style={{
              width: '100%',
              maxWidth,
              maxHeight: '90vh',
              overflowY: 'auto',
              backgroundColor: 'var(--white)',
              borderRadius: 'var(--radius-xl)',
              boxShadow: 'var(--shadow-floating)',
              padding: '24px',
              border: isDanger ? '1px solid rgba(212, 106, 31, 0.35)' : '1px solid var(--cream-border)',
              boxSizing: 'border-box'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '18px',
                borderBottom: '1px solid var(--cream-dark)',
                paddingBottom: '14px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {isDanger && (
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: 'var(--radius-full)',
                      backgroundColor: 'rgba(212, 106, 31, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--orange)'
                    }}
                  >
                    <AlertTriangle size={18} strokeWidth={2.4} />
                  </div>
                )}
                <h3
                  id="modal-title"
                  style={{
                    fontSize: '17px',
                    fontWeight: 700,
                    color: isDanger ? 'var(--orange-dark)' : 'var(--dark-black)',
                    letterSpacing: '-0.01em',
                    margin: 0
                  }}
                >
                  {title}
                </h3>
              </div>
              <button
                onClick={onClose}
                aria-label="Close modal"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: 'var(--dark-muted)',
                  cursor: 'pointer',
                  padding: '6px',
                  borderRadius: 'var(--radius-sm)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'background-color 0.15s ease'
                }}
                onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--cream)')}
                onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ marginBottom: '24px', fontSize: '14px', color: 'var(--graphite)', lineHeight: 1.6 }}>
              {children}
            </div>

            {/* Modal Actions */}
            {(primaryText || resolvedSecondaryText) && (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'flex-end',
                  gap: '10px',
                  borderTop: '1px solid var(--cream-dark)',
                  paddingTop: '16px'
                }}
              >
                {resolvedSecondaryText && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn btn-secondary"
                    style={{ minHeight: '38px', padding: '8px 16px', fontSize: '13px', fontWeight: 600 }}
                  >
                    {resolvedSecondaryText}
                  </button>
                )}
                {primaryText && (
                  <button
                    type="button"
                    onClick={handlePrimaryAction}
                    className={`btn ${isDanger ? 'btn-danger' : 'btn-primary'}`}
                    style={{
                      minHeight: '38px',
                      padding: '8px 18px',
                      fontSize: '13px',
                      fontWeight: 600,
                      backgroundColor: isDanger ? 'var(--orange-dark)' : 'var(--orange)'
                    }}
                  >
                    {primaryText}
                  </button>
                )}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

