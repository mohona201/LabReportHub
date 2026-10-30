import React from 'react';

const sizeMap = {
  xs: 14,
  sm: 18,
  md: 24,
  lg: 36,
  xl: 48
};

export default function LoadingSpinner({
  size = 'md',
  color = 'var(--orange)',
  trackColor = 'rgba(212, 106, 31, 0.18)',
  label = null,
  centered = false,
  className = '',
  style = {}
}) {
  const pixelSize = typeof size === 'number' ? size : (sizeMap[size] || 24);
  const strokeWidth = pixelSize <= 18 ? 2.5 : pixelSize <= 32 ? 3 : 3.5;

  const spinner = (
    <div
      className={className}
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        ...style
      }}
      role="status"
      aria-live="polite"
    >
      <svg
        width={pixelSize}
        height={pixelSize}
        viewBox="0 0 38 38"
        xmlns="http://www.w3.org/2000/svg"
        style={{
          animation: 'spin 0.75s linear infinite',
          transformOrigin: 'center center'
        }}
      >
        <circle
          cx="19"
          cy="19"
          r="16"
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx="19"
          cy="19"
          r="16"
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray="75 100"
          strokeLinecap="round"
        />
      </svg>
      {label && (
        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)' }}>
          {label}
        </span>
      )}
      <span className="sr-only" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden' }}>
        {label || 'Loading...'}
      </span>
    </div>
  );

  if (centered) {
    return (
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '48px 16px',
          boxSizing: 'border-box'
        }}
      >
        {spinner}
      </div>
    );
  }

  return spinner;
}

