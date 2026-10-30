import React from 'react';
import { CheckCircle2, AlertCircle, Clock, Check, FileText } from 'lucide-react';

export default function StatusBadge({ status = 'Normal', size = 'sm' }) {
  const norm = String(status).toLowerCase();

  let type = 'normal';
  let Icon = CheckCircle2;

  if (norm.includes('normal') || norm.includes('available') || norm.includes('verified') || norm.includes('success')) {
    type = 'normal';
    Icon = CheckCircle2;
  } else if (norm.includes('borderline') || norm.includes('insufficient') || norm.includes('attention') || norm.includes('low') || norm.includes('pending')) {
    type = 'attention';
    Icon = AlertCircle;
  } else if (norm.includes('high') || norm.includes('critical') || norm.includes('failed') || norm.includes('error')) {
    type = 'orange';
    Icon = AlertCircle;
  } else {
    type = 'neutral';
    Icon = FileText;
  }

  const isSmall = size === 'sm';

  return (
    <span
      className={`badge badge-${type}`}
      style={{
        padding: isSmall ? '3px 8px' : '5px 12px',
        fontSize: isSmall ? '12px' : '13px',
        fontWeight: 600,
        gap: '5px'
      }}
    >
      <Icon size={isSmall ? 12 : 14} strokeWidth={2.3} />
      <span>{status}</span>
    </span>
  );
}
