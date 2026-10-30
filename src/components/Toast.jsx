import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  const isSuccess = toast?.type === 'success';
  const isWarning = toast?.type === 'warning';
  const isError = toast?.type === 'error';

  const bgColor = isSuccess ? 'var(--light-green)' : isWarning ? 'var(--soft-yellow)' : isError ? 'var(--orange-soft)' : 'var(--soft-cream)';
  const borderColor = isSuccess ? 'var(--green-border)' : isWarning ? 'var(--yellow-border)' : isError ? 'rgba(212, 106, 31, 0.4)' : 'var(--border-neutral)';
  const textColor = isSuccess ? 'var(--green-dark)' : isWarning ? '#8C6709' : isError ? 'var(--deep-orange)' : 'var(--dark-black)';
  const Icon = isSuccess ? CheckCircle2 : (isWarning || isError) ? AlertCircle : Info;

  return (
    <AnimatePresence>
      {toast && (
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.95, transition: { duration: 0.15 } }}
          transition={{ type: 'spring', damping: 25, stiffness: 350 }}
          style={{
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            zIndex: 1100,
            backgroundColor: bgColor,
            border: `1px solid ${borderColor}`,
            borderRadius: 'var(--radius-md)',
            padding: '12px 16px',
            boxShadow: 'var(--shadow-floating)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            maxWidth: '420px',
            boxSizing: 'border-box'
          }}
          role="status"
          aria-live="polite"
        >
          <Icon size={18} color={textColor} strokeWidth={2.4} style={{ flexShrink: 0 }} />
          <span style={{ fontSize: '13.5px', fontWeight: 600, color: textColor, flex: 1 }}>
            {toast.message}
          </span>
          <button
            onClick={onClose}
            aria-label="Close notification"
            style={{
              background: 'transparent',
              border: 'none',
              color: textColor,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              padding: '2px',
              opacity: 0.8
            }}
          >
            <X size={15} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
