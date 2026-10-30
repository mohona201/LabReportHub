import React from 'react';

export default function SkeletonLoader({
  type = 'card',
  count = 1,
  height,
  width = '100%',
  className = '',
  style = {}
}) {
  const shimmerStyle = {
    background: 'linear-gradient(90deg, #EFECE6 25%, #F8F5EF 50%, #EFECE6 75%)',
    backgroundSize: '200% 100%',
    animation: 'shimmer 1.5s infinite linear',
    borderRadius: 'var(--radius-sm)'
  };

  if (type === 'text') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width, ...style }}>
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className={className}
            style={{
              height: height || (i === count - 1 && count > 1 ? '14px' : '16px'),
              width: i === count - 1 && count > 1 ? '60%' : '100%',
              ...shimmerStyle
            }}
          />
        ))}
      </div>
    );
  }

  if (type === 'metrics') {
    return (
      <div
        className={`metrics-grid ${className}`}
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '16px',
          width: '100%',
          ...style
        }}
      >
        {Array.from({ length: count || 4 }).map((_, i) => (
          <div
            key={i}
            className="card"
            style={{
              padding: '16px 18px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ height: '14px', width: '55%', ...shimmerStyle }} />
              <div style={{ height: '32px', width: '32px', borderRadius: 'var(--radius-md)', ...shimmerStyle }} />
            </div>
            <div style={{ height: '28px', width: '40%', ...shimmerStyle }} />
            <div style={{ height: '12px', width: '70%', ...shimmerStyle }} />
          </div>
        ))}
      </div>
    );
  }

  if (type === 'table') {
    const rows = count || 5;
    return (
      <div className={`card ${className}`} style={{ padding: '0', overflow: 'hidden', width: '100%', ...style }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--cream-dark)', display: 'flex', gap: '16px' }}>
          <div style={{ height: '16px', width: '25%', ...shimmerStyle }} />
          <div style={{ height: '16px', width: '20%', ...shimmerStyle }} />
          <div style={{ height: '16px', width: '20%', ...shimmerStyle }} />
          <div style={{ height: '16px', width: '15%', ...shimmerStyle }} />
        </div>
        <div style={{ padding: '12px 20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <div style={{ height: '14px', width: '25%', ...shimmerStyle }} />
              <div style={{ height: '14px', width: '20%', ...shimmerStyle }} />
              <div style={{ height: '14px', width: '20%', ...shimmerStyle }} />
              <div style={{ height: '14px', width: '15%', ...shimmerStyle }} />
              <div style={{ height: '26px', width: '12%', borderRadius: 'var(--radius-sm)', ...shimmerStyle }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'list') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', width, ...style }}>
        {Array.from({ length: count || 3 }).map((_, i) => (
          <div
            key={i}
            className="card"
            style={{
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1 }}>
              <div style={{ height: '16px', width: '45%', ...shimmerStyle }} />
              <div style={{ height: '12px', width: '30%', ...shimmerStyle }} />
            </div>
            <div style={{ height: '24px', width: '70px', borderRadius: 'var(--radius-full)', ...shimmerStyle }} />
          </div>
        ))}
      </div>
    );
  }

  // Default card
  return (
    <div
      className={`card ${className}`}
      style={{
        padding: '20px',
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        height: height || 'auto',
        width,
        ...style
      }}
    >
      <div style={{ height: '18px', width: '50%', ...shimmerStyle }} />
      <div style={{ height: '14px', width: '85%', ...shimmerStyle }} />
      <div style={{ height: '14px', width: '70%', ...shimmerStyle }} />
      <div style={{ height: '36px', width: '100%', marginTop: '8px', borderRadius: 'var(--radius-md)', ...shimmerStyle }} />
    </div>
  );
}

