import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Toast({ toast, onClose }) {
  if (!toast) return null;

  const isSuccess = toast.type === 'success';
  const isWarning = toast.type === 'warning';
  const isError = toast.type === 'error';

  const bgColor = isSuccess ? 'var(--light-green)' : isWarning ? 'var(--soft-yellow)' : isError ? 'var(--orange-light)' : 'var(--soft-cream)';
  const borderColor = isSuccess ? 'var(--green-border)' : isWarning ? 'var(--yellow-border)' : isError ? '#FDCFA7' : 'var(--border-neutral)';
  const textColor = isSuccess ? 'var(--green-dark)' : isWarning ? '#8C6709' : isError ? 'var(--deep-orange)' : 'var(--dark-black)';
  const Icon = isSuccess ? CheckCircle2 : (isWarning || isError) ? AlertCircle : Info;

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '24px',
        right: '24px',
        zIndex: 1100,
        backgroundColor: bgColor,
        border: `1px solid ${borderColor}`,
        borderRadius: 'var(--radius-md)',
        padding: '12px 16px',
        boxShadow: 'var(--shadow-lg)',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        maxWidth: '420px',
        animation: 'fadeIn 0.25s ease-out'
      }}
    >
      <Icon size={18} color={textColor} strokeWidth={2.4} style={{ flexShrink: 0 }} />
      <span style={{ fontSize: '13.5px', fontWeight: 600, color: textColor, flex: 1 }}>
        {toast.message}
      </span>
      <button
        onClick={onClose}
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
    </div>
  );
}
