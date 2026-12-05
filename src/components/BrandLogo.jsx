import React from 'react';
import { Link } from 'react-router-dom';

export default function BrandLogo({ size = 'medium', clickable = true, to = '/dashboard', subtitle = false, theme = 'light' }) {
  // size can be 'small', 'medium', 'large'
  const isSmall = size === 'small';
  const isLarge = size === 'large';
  const isDark = theme === 'dark';

  const iconDim = isLarge ? 48 : isSmall ? 28 : 34;
  const textSize = isLarge ? '26px' : isSmall ? '16px' : '20px';

  const content = (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: isLarge ? '14px' : '10px' }}>
      {/* Formal Medical Document & Heartbeat Pulse Icon */}
      <svg
        width={iconDim}
        height={iconDim}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ flexShrink: 0 }}
      >
        {/* Document base with subtle border */}
        <rect
          x="4"
          y="3"
          width="32"
          height="34"
          rx="7"
          fill={isDark ? '#1D1D1D' : '#F5F1E9'}
          stroke={isDark ? '#383838' : '#1D1D1D'}
          strokeWidth="2.2"
        />
        {/* Document header line */}
        <path
          d="M10 11H22"
          stroke={isDark ? '#D46A1F' : '#1D1D1D'}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        {/* Medical Cross / Pulse glyph inside document */}
        <path
          d="M10 18H15.5L18 23L21.5 15L24 20H30"
          stroke="#39735A"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Subtle burnt orange accent dot */}
        <circle cx="28" cy="28" r="3" fill="#D46A1F" />
        <path
          d="M10 28H21"
          stroke={isDark ? '#292929' : '#E8E1D7'}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>

      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1px' }}>
          <span
            style={{
              fontFamily: 'var(--font-family)',
              fontWeight: 800,
              fontSize: textSize,
              letterSpacing: '-0.025em',
              color: isDark ? '#FFFFFF' : '#0F0F0F'
            }}
          >
            LabReport
          </span>
          <span
            style={{
              fontFamily: 'var(--font-family)',
              fontWeight: 800,
              fontSize: textSize,
              letterSpacing: '-0.025em',
              color: '#D46A1F'
            }}
          >
            Hub
          </span>
        </div>
        {subtitle && (
          <span
            style={{
              fontSize: isLarge ? '13px' : '11px',
              color: isDark ? '#A8A8A8' : 'var(--text-secondary)',
              fontWeight: 500,
              letterSpacing: '0.01em',
              marginTop: '3px'
            }}
          >
            Medical Report Management & Comparison
          </span>
        )}
      </div>
    </div>
  );

  if (clickable) {
    return (
      <Link to={to} style={{ textDecoration: 'none', display: 'inline-flex' }}>
        {content}
      </Link>
    );
  }

  return content;
}
