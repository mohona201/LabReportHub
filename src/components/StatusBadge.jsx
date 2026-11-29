import React from 'react';
import { CheckCircle2, AlertCircle, Clock, FileText, XCircle, ShieldAlert } from 'lucide-react';

export default function StatusBadge({ status = 'Normal', size = 'sm' }) {
  const norm = String(status).toLowerCase();
  let displayLabel = String(status)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());

  if (norm === 'result_uploaded' || norm === 'result uploaded') {
    displayLabel = 'Report Uploaded';
  }

  let type = 'normal';
  let Icon = CheckCircle2;

  if (
    norm === 'normal' ||
    norm === 'available' ||
    norm === 'verified' ||
    norm === 'success' ||
    norm === 'approved' ||
    norm === 'active' ||
    norm === 'completed' ||
    norm === 'fully_paid' ||
    norm === 'fully paid'
  ) {
    type = 'normal';
    Icon = CheckCircle2;
  } else if (
    norm.includes('borderline') ||
    norm.includes('insufficient') ||
    norm.includes('attention') ||
    norm.includes('low') ||
    norm.includes('pending') ||
    norm === 'partially_paid' ||
    norm === 'partially paid' ||
    norm === 'accepted' ||
    norm === 'in_progress' ||
    norm === 'in progress'
  ) {
    type = 'attention';
    Icon = Clock;
  } else if (norm === 'result_uploaded' || norm === 'result uploaded' || norm === 'report_uploaded' || norm === 'report uploaded') {
    type = 'orange';
    Icon = FileText;
  } else if (
    norm.includes('high') ||
    norm.includes('critical') ||
    norm.includes('failed') ||
    norm.includes('error') ||
    norm === 'unpaid' ||
    norm === 'rejected' ||
    norm === 'suspended' ||
    norm === 'revoked' ||
    norm === 'cancelled'
  ) {
    type = 'orange';
    Icon = norm === 'suspended' ? ShieldAlert : norm === 'rejected' || norm === 'revoked' || norm === 'cancelled' ? XCircle : AlertCircle;
  } else if (norm === 'expired') {
    type = 'neutral';
    Icon = Clock;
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
        gap: '5px',
        whiteSpace: 'nowrap'
      }}
    >
      <Icon size={isSmall ? 12 : 14} strokeWidth={2.3} />
      <span>{displayLabel}</span>
    </span>
  );
}
