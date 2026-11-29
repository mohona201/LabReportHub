import React from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  Users,
  FlaskConical,
  CreditCard,
  FileUp,
  Clock,
  ShieldCheck,
  ShieldAlert,
  XCircle,
  Copy,
  ArrowRight,
  Activity,
  Plus
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

export default function DiagnosticCenterDashboardPage() {
  const {
    diagnosticCenterProfile,
    diagnosticCenterOverview,
    centerReferrals,
    diagnosticOrders,
    paymentHistory,
    isLoadingData,
    showToast
  } = useApp();

  const verificationStatus = diagnosticCenterProfile?.verification_status || 'pending_verification';
  const isApproved = verificationStatus === 'approved';

  const handleCopyCode = async () => {
    if (!diagnosticCenterProfile?.center_code) return;
    try {
      await navigator.clipboard.writeText(diagnosticCenterProfile.center_code);
      showToast(`Center code ${diagnosticCenterProfile.center_code} copied.`, 'success');
    } catch {
      showToast(`Your center code is ${diagnosticCenterProfile.center_code}`, 'info');
    }
  };

  if (isLoadingData && !diagnosticCenterProfile) {
    return (
      <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <SkeletonLoader height="96px" />
        <SkeletonLoader height="220px" />
      </div>
    );
  }

  if (!isApproved) {
    const isRejected = verificationStatus === 'rejected';
    const isSuspended = verificationStatus === 'suspended';
    const StatusIcon = isRejected ? XCircle : isSuspended ? ShieldAlert : Clock;
    const toneBg = isRejected || isSuspended ? '#FDECE8' : '#FFF7E6';
    const toneBorder = isRejected || isSuspended ? '#E8B4A6' : '#E7D19A';
    const toneText = isRejected || isSuspended ? '#8A2A1A' : '#855800';

    return (
      <div style={{ maxWidth: '880px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div
          className="card"
          style={{
            padding: '28px',
            border: `1px solid ${toneBorder}`,
            backgroundColor: toneBg
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                backgroundColor: '#FFFFFF',
                border: `1px solid ${toneBorder}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: toneText,
                flexShrink: 0
              }}
            >
              <StatusIcon size={24} />
            </div>

            <div style={{ flex: 1, minWidth: '240px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '8px' }}>
                <h1 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                  {isRejected
                    ? 'Diagnostic Center Verification Rejected'
                    : isSuspended
                      ? 'Diagnostic Center Account Suspended'
                      : 'Diagnostic Center Pending Verification'}
                </h1>
                <StatusBadge status={verificationStatus} />
              </div>

              <p style={{ fontSize: '14px', color: toneText, lineHeight: 1.55, margin: '0 0 14px 0' }}>
                {isRejected
                  ? 'Your diagnostic facility registration could not be approved at this time. Patient access, billing, and report publication remain locked.'
                  : isSuspended
                    ? 'Operational access for this diagnostic center has been suspended by an administrator.'
                    : 'Your diagnostic center credentials have been securely submitted. Patient lookup, doctor referrals, payment collection, and report upload unlock automatically once verified by an administrator.'}
              </p>

              {(diagnosticCenterProfile?.verification_notes || diagnosticCenterProfile?.rejected_at || diagnosticCenterProfile?.suspended_at) && (
                <div
                  style={{
                    backgroundColor: '#FFFFFF',
                    border: `1px solid ${toneBorder}`,
                    borderRadius: 'var(--radius-md)',
                    padding: '12px 14px',
                    marginBottom: '16px',
                    fontSize: '13px',
                    color: 'var(--text-primary)'
                  }}
                >
                  <strong>Administrative Note:</strong>{' '}
                  {diagnosticCenterProfile.verification_notes || 'Please contact support for details.'}
                </div>
              )}

              <Link to="/diagnostic-center/profile" className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
                <Building2 size={14} />
                <span>Review Center Profile</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const outstandingOrders = (diagnosticOrders || []).filter(
    o => o.order_status !== 'cancelled' && o.payment_status !== 'fully_paid'
  );
  const openReferrals = (centerReferrals || []).filter(r => ['pending', 'accepted', 'in_progress'].includes(r.status));
  const readyUploads = (diagnosticOrders || []).filter(
    o => o.payment_status === 'fully_paid' && !o.medical_report_id && o.order_status !== 'cancelled'
  );

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h1 style={{ fontSize: '25px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
              {diagnosticCenterProfile?.center_name || 'Diagnostic Center Overview'}
            </h1>
            <StatusBadge status="approved" size="sm" />
            {diagnosticCenterProfile?.center_code && (
              <button
                type="button"
                onClick={handleCopyCode}
                className="badge badge-neutral"
                style={{ fontFamily: 'var(--font-mono)', fontSize: '11.5px', cursor: 'pointer', gap: '5px', border: '1px solid var(--cream-border)' }}
                title="Copy center code"
              >
                <span>{diagnosticCenterProfile.center_code}</span>
                <Copy size={11} />
              </button>
            )}
          </div>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Manage referred & walk-in diagnostic tests, installment payments, and verified report uploads.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/diagnostic-center/patients" className="btn btn-secondary btn-sm" style={{ gap: '6px', minHeight: '40px' }}>
            <Users size={14} />
            <span>Patients</span>
          </Link>
          <Link to="/diagnostic-center/orders" className="btn btn-brand btn-sm" style={{ gap: '6px', minHeight: '40px' }}>
            <Plus size={14} />
            <span>New Test / Payment</span>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="stat-grid-responsive" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
        <StatCard
          title="Center Patients"
          value={diagnosticCenterOverview?.linkedPatientsCount || 0}
          subtitle="Authorized patient associations"
          icon={Users}
          iconBg="var(--cream)"
          iconColor="var(--charcoal)"
          badgeText="Scoped"
          badgeType="neutral"
          isLoading={isLoadingData}
        />
        <StatCard
          title="Open Referrals"
          value={openReferrals.length}
          subtitle="Pending or in progress"
          icon={FlaskConical}
          iconBg="var(--orange-soft)"
          iconColor="var(--orange)"
          badgeText="Queue"
          badgeType="orange"
          isLoading={isLoadingData}
        />
        <StatCard
          title="Outstanding Dues"
          value={(diagnosticCenterOverview?.totalDueAmount || 0).toFixed(2)}
          subtitle={`${outstandingOrders.length} unpaid / partial orders`}
          icon={CreditCard}
          iconBg="var(--yellow-soft)"
          iconColor="var(--yellow-dark)"
          badgeText="Receivable"
          badgeType="attention"
          isLoading={isLoadingData}
        />
        <StatCard
          title="Reports Published"
          value={diagnosticCenterOverview?.uploadedReportsCount || 0}
          subtitle={`${readyUploads.length} paid & ready for upload`}
          icon={FileUp}
          iconBg="var(--green-soft)"
          iconColor="var(--green)"
          badgeText={`Collected ${(diagnosticCenterOverview?.totalCollectedAmount || 0).toFixed(2)}`}
          badgeType="normal"
          isLoading={isLoadingData}
        />
      </div>

      {/* Main Workspace Panels */}
      <div className="grid-2" style={{ gap: '16px', alignItems: 'start' }}>
        {/* Incoming Doctor Referrals */}
        <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Incoming Doctor Referrals ({openReferrals.length})
            </h2>
            <Link to="/diagnostic-center/referrals" style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--orange)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span>Manage All</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {openReferrals.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {openReferrals.slice(0, 5).map(ref => (
                <div
                  key={ref.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--cream-border)',
                    backgroundColor: 'var(--warm-white)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--black)' }}>{ref.test_name}</div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      Patient: {ref.patientName} • Referred by {ref.doctor ? `${ref.doctor.professionalTitle} ${ref.doctor.fullName}` : 'Doctor'}
                    </div>
                  </div>
                  <StatusBadge status={ref.status} size="sm" />
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
              No pending referrals assigned to your center right now.
            </p>
          )}
        </div>

        {/* Outstanding Dues & Payment Queue */}
        <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Outstanding Balances ({outstandingOrders.length})
            </h2>
            <Link to="/diagnostic-center/orders" style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--orange)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span>Collect Payment</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {outstandingOrders.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {outstandingOrders.slice(0, 5).map(ord => (
                <div
                  key={ord.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--cream-border)',
                    backgroundColor: 'var(--warm-white)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '10px'
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--black)' }}>
                      {ord.test_name} — {ord.patientName}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                      Total: {Number(ord.total_price).toFixed(2)} • Paid: {Number(ord.paid_amount).toFixed(2)} •{' '}
                      <strong style={{ color: 'var(--orange-deep)' }}>Due: {Number(ord.due_amount).toFixed(2)}</strong>
                    </div>
                  </div>
                  <StatusBadge status={ord.payment_status} size="sm" />
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
              All active diagnostic orders are settled.
            </p>
          )}
        </div>
      </div>

      {/* Recent Payment Receipts */}
      {paymentHistory && paymentHistory.length > 0 && (
        <div className="card" style={{ padding: '18px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Activity size={16} color="var(--orange)" />
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Recent Payment Collections
            </h2>
          </div>
          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--cream-border)', textAlign: 'left', color: 'var(--dark-muted)' }}>
                  <th style={{ padding: '8px' }}>Receipt</th>
                  <th style={{ padding: '8px' }}>Patient</th>
                  <th style={{ padding: '8px' }}>Method</th>
                  <th style={{ padding: '8px' }}>Amount</th>
                  <th style={{ padding: '8px' }}>Date</th>
                </tr>
              </thead>
              <tbody>
                {paymentHistory.slice(0, 6).map(tx => (
                  <tr key={tx.id} style={{ borderBottom: '1px solid var(--cream-light)' }}>
                    <td style={{ padding: '8px', fontFamily: 'var(--font-mono)', fontSize: '12px' }}>{tx.receipt_number}</td>
                    <td style={{ padding: '8px', fontWeight: 600 }}>{tx.patientName || 'Patient'}</td>
                    <td style={{ padding: '8px' }}>{tx.payment_method.replace(/_/g, ' ')}</td>
                    <td style={{ padding: '8px', fontWeight: 700, color: 'var(--green-dark)' }}>{Number(tx.amount).toFixed(2)}</td>
                    <td style={{ padding: '8px', color: 'var(--dark-muted)' }}>{formatDisplayDate(tx.paid_at?.slice(0, 10))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
