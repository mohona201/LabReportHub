import React from 'react';

export default function StatCard({ title, value, subtitle, icon: Icon, iconBg = 'var(--soft-cream)', iconColor = 'var(--primary-orange)', badgeText, badgeType = 'normal' }) {
  return (
    <div
      className="card"
      style={{
        padding: '14px 18px',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', letterSpacing: '0.01em' }}>
          {title}
        </span>
        {Icon && (
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 'var(--radius-md)',
              backgroundColor: iconBg,
              color: iconColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid var(--cream-dark)'
            }}
          >
            <Icon size={17} strokeWidth={2.2} />
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
        <span
          style={{
            fontSize: '25px',
            fontWeight: 800,
            letterSpacing: '-0.03em',
            color: 'var(--dark-black)',
            lineHeight: 1
          }}
        >
          {value}
        </span>
        {badgeText && (
          <span className={`badge badge-${badgeType}`} style={{ fontSize: '10.5px', padding: '2px 6px' }}>
            {badgeText}
          </span>
        )}
      </div>

      {subtitle && (
        <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '1px' }}>
          {subtitle}
        </span>
      )}
    </div>
  );
}
