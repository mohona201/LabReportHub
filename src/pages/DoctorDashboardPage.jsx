import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Users,
  UserPlus,
  ClipboardList,
  FileCheck2,
  Clock,
  ShieldCheck,
  ShieldAlert,
  XCircle,
  Copy,
  FilePlus2,
  ArrowRight,
  Activity,
  Eye
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatusBadge from '../components/StatusBadge';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

const ACTIVITY_LABELS = {
  doctor_registered: 'Submitted doctor registration application',
  doctor_approved: 'Doctor credentials verified and approved',
  doctor_rejected: 'Doctor verification application rejected',
  doctor_suspended: 'Doctor clinical access suspended',
  connection_requested: 'Connection invitation sent',
  connection_activated: 'Patient authorized care connection',
  connection_rejected: 'Connection request declined',
  connection_revoked: 'Patient care connection revoked',
  prescription_uploaded: 'Uploaded prescription',
  referral_created: 'Created medical test referral',
  referral_result_submitted: 'Patient submitted test result for referral',
  referral_reviewed: 'Completed review of medical test referral',
  referral_cancelled: 'Cancelled medical test referral',
  diagnostic_order_created: 'Diagnostic test order created',
  diagnostic_payment_recorded: 'Diagnostic payment recorded',
  diagnostic_report_uploaded: 'Diagnostic center published verified report',
  diagnostic_center_selected: 'Patient assigned diagnostic center to referral',
  diagnostic_center_registered: 'Diagnostic center registered for review',
  diagnostic_center_approved: 'Diagnostic center approved',
  diagnostic_center_rejected: 'Diagnostic center application rejected',
  diagnostic_center_suspended: 'Diagnostic center access suspended',
  doctor_profile_updated: 'Updated professional practitioner profile',
  signed_url_issued: 'Authorized document preview'
};

export default function DoctorDashboardPage() {
  const navigate = useNavigate();
  const {
    user,
    doctorProfile,
    doctorOverview,
    connections,
    prescriptions,
    referrals,
    isLoadingData,
    showToast
  } = useApp();

  const verificationStatus = doctorProfile?.verification_status || 'pending_verification';
  const isApproved = verificationStatus === 'approved';

  const handleCopyCode = async () => {
    if (!doctorProfile?.doctor_code) return;
    try {
      await navigator.clipboard.writeText(doctorProfile.doctor_code);
      showToast(`Doctor code ${doctorProfile.doctor_code} copied to clipboard.`, 'success');
    } catch {
      showToast(`Your doctor code is ${doctorProfile.doctor_code}`, 'info');
    }
  };

  if (isLoadingData && !doctorProfile) {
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
                    ? 'Doctor Verification Application Rejected'
                    : isSuspended
                      ? 'Doctor Account Suspended'
                      : 'Doctor Account Pending Verification'}
                </h1>
                <StatusBadge status={verificationStatus} />
              </div>

              <p style={{ fontSize: '14px', color: toneText, lineHeight: 1.55, margin: '0 0 14px 0' }}>
                {isRejected
                  ? 'Your submitted medical practitioner credentials could not be approved at this time. Clinical tools remain disabled.'
                  : isSuspended
                    ? 'Clinical access for this practitioner account has been suspended by an administrator. Patient records, prescription uploads, and test referrals are blocked.'
                    : 'Your professional credentials have been securely received. To protect patient medical records, connecting with patients, viewing histories, uploading prescriptions, and creating test referrals remain locked until an authorized administrator approves your registration.'}
              </p>

              {(doctorProfile?.verification_notes || doctorProfile?.rejected_at || doctorProfile?.suspended_at) && (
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
                  {doctorProfile?.verification_notes && (
                    <p style={{ margin: '0 0 4px 0' }}>
                      <strong>Administrator Note:</strong> {doctorProfile.verification_notes}
                    </p>
                  )}
                  {doctorProfile?.rejected_at && (
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)' }}>
                      Updated on {formatDisplayDate(doctorProfile.rejected_at)}
                    </p>
                  )}
                  {doctorProfile?.suspended_at && (
                    <p style={{ margin: 0, fontSize: '12px', color: 'var(--text-secondary)' }}>
                      Suspended on {formatDisplayDate(doctorProfile.suspended_at)}
                    </p>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <Link to="/doctor/profile" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
                  <span>View Professional Profile</span>
                </Link>
                <Link to="/notifications" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
                  <span>Check Notifications</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '22px 24px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: '0 0 14px 0' }}>
            Submitted Practitioner Details
          </h2>
          <div className="grid-2" style={{ gap: '14px' }}>
            <div>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Practitioner
              </span>
              <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--black)', margin: '4px 0 0 0' }}>
                {doctorProfile
                  ? `${doctorProfile.professional_title || 'Dr.'} ${doctorProfile.full_name}`
                  : user?.name || 'Registered Practitioner'}
              </p>
            </div>
            <div>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Specialization
              </span>
              <p style={{ fontSize: '14px', fontWeight: 600, color: 'var(--black)', margin: '4px 0 0 0' }}>
                {doctorProfile?.specialization || 'Medical Practitioner'}
              </p>
            </div>
            <div>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Country &amp; Institution
              </span>
              <p style={{ fontSize: '14px', color: 'var(--text-primary)', margin: '4px 0 0 0' }}>
                {doctorProfile?.country_of_practice || '—'}
                {doctorProfile?.institution ? ` • ${doctorProfile.institution}` : ''}
              </p>
            </div>
            <div>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
                Submitted On
              </span>
              <p style={{ fontSize: '14px', color: 'var(--text-primary)', margin: '4px 0 0 0' }}>
                {doctorProfile?.created_at ? formatDisplayDate(doctorProfile.created_at) : 'Recently'}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const activeConnections = (connections || []).filter(c => c.status === 'active');
  const pendingIncomingRequests = (connections || []).filter(
    c => c.status === 'pending' && c.requestedBy === 'patient'
  );
  const pendingReferrals = (referrals || []).filter(r => r.status === 'pending');
  const uploadedResults = doctorOverview?.newlyUploadedResults ||
    (referrals || []).filter(r => r.status === 'result_uploaded').slice(0, 5);
  const recentPrescriptions = doctorOverview?.recentPrescriptions ||
    (prescriptions || []).slice(0, 5);
  const recentlyViewedPatients = doctorOverview?.recentlyViewedPatients || [];
  const recentActivity = doctorOverview?.recentActivity || [];

  const totalConnected = doctorOverview?.totalConnectedPatients ?? activeConnections.length;
  const pendingReqCount = doctorOverview?.pendingConnectionRequests ?? pendingIncomingRequests.length;
  const pendingRefCount = doctorOverview?.pendingReferralsCount ?? pendingReferrals.length;
  const uploadedCount = doctorOverview?.uploadedResultsCount ??
    (referrals || []).filter(r => r.status === 'result_uploaded').length;

  const kpis = [
    {
      label: 'Connected Patients',
      value: totalConnected,
      subtext: 'Explicitly authorized',
      icon: Users,
      path: '/doctor/patients',
      accentBg: '#ECF7EE',
      accentColor: '#1E6F38'
    },
    {
      label: 'Pending Requests',
      value: pendingReqCount,
      subtext: 'Awaiting your review',
      icon: UserPlus,
      path: '/doctor/connections',
      accentBg: '#FFF7E6',
      accentColor: '#9A6300'
    },
    {
      label: 'Pending Test Referrals',
      value: pendingRefCount,
      subtext: 'Awaiting patient upload',
      icon: ClipboardList,
      path: '/doctor/referrals',
      accentBg: '#EBF3FB',
      accentColor: '#1D5E9A'
    },
    {
      label: 'Newly Uploaded Results',
      value: uploadedCount,
      subtext: 'Ready for clinical review',
      icon: FileCheck2,
      path: '/doctor/referrals?status=result_uploaded',
      accentBg: '#FDF1ED',
      accentColor: '#C24127'
    }
  ];

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '22px' }}>
      {/* Header Banner */}
      <div
        className="card"
        style={{
          padding: '22px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px'
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '4px' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
              {doctorProfile?.professional_title ? `${doctorProfile.professional_title} ` : ''}
              {doctorProfile?.full_name || user?.name || 'Doctor Workspace'}
            </h1>
            <StatusBadge status="approved" />
          </div>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
            {doctorProfile?.specialization || 'Medical Practitioner'}
            {doctorProfile?.institution ? ` • ${doctorProfile.institution}` : ''}
            {doctorProfile?.country_of_practice ? ` • ${doctorProfile.country_of_practice}` : ''}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {doctorProfile?.doctor_code && (
            <button
              type="button"
              onClick={handleCopyCode}
              className="btn btn-secondary btn-sm"
              style={{ gap: '6px', minHeight: '40px' }}
              title="Copy your doctor identification code"
            >
              <ShieldCheck size={14} style={{ color: '#1E6F38' }} />
              <span style={{ fontFamily: 'monospace', fontWeight: 700 }}>{doctorProfile.doctor_code}</span>
              <Copy size={13} />
            </button>
          )}
          <Link to="/doctor/connections" className="btn btn-primary btn-sm" style={{ gap: '6px', textDecoration: 'none', minHeight: '40px' }}>
            <UserPlus size={14} />
            <span>Connect Patient</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => navigate(item.path)}
              className="card"
              style={{
                padding: '18px 20px',
                textAlign: 'left',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                border: '1px solid var(--cream-border)',
                backgroundColor: '#FFFFFF'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  {item.label}
                </span>
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '10px',
                    backgroundColor: item.accentBg,
                    color: item.accentColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <Icon size={17} />
                </div>
              </div>
              <div style={{ fontSize: '28px', fontWeight: 800, color: 'var(--black)', lineHeight: 1.1 }}>
                {item.value}
              </div>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>{item.subtext}</span>
            </button>
          );
        })}
      </div>

      {/* Primary Worklists */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Newly Uploaded Patient Test Results */}
        <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileCheck2 size={18} style={{ color: 'var(--accent-warm)' }} />
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                Newly Uploaded Test Results
              </h2>
            </div>
            <Link to="/doctor/referrals" style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--black)', textDecoration: 'none' }}>
              View all &rarr;
            </Link>
          </div>

          {uploadedResults.length === 0 ? (
            <div
              style={{
                padding: '22px 16px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--warm-white)',
                border: '1px dashed var(--cream-border)',
                textAlign: 'center'
              }}
            >
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                No unreviewed patient test results right now.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {uploadedResults.map((ref) => (
                <div
                  key={ref.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--cream-border)',
                    backgroundColor: 'var(--warm-white)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--black)' }}>
                      {ref.test_name}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {ref.patientName || 'Connected Patient'} • Submitted {formatDisplayDate(ref.result_submitted_at || ref.referral_date)}
                    </div>
                  </div>
                  <Link
                    to={`/doctor/patients/${ref.patient_id}?tab=referrals&referralId=${ref.id}`}
                    className="btn btn-primary btn-sm"
                    style={{ textDecoration: 'none', gap: '4px' }}
                  >
                    <span>Review</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recently Uploaded Prescriptions */}
        <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FilePlus2 size={18} style={{ color: 'var(--accent-warm)' }} />
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                Recently Uploaded Prescriptions
              </h2>
            </div>
            <Link to="/doctor/prescriptions" style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--black)', textDecoration: 'none' }}>
              View all &rarr;
            </Link>
          </div>

          {recentPrescriptions.length === 0 ? (
            <div
              style={{
                padding: '22px 16px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--warm-white)',
                border: '1px dashed var(--cream-border)',
                textAlign: 'center'
              }}
            >
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                Prescriptions issued to connected patients will appear here.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {recentPrescriptions.map((rx) => (
                <div
                  key={rx.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--cream-border)',
                    backgroundColor: 'var(--warm-white)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--black)' }}>
                      {rx.title || 'Medical Prescription'}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {rx.patientName || 'Connected Patient'} • {formatDisplayDate(rx.prescription_date)}
                    </div>
                  </div>
                  <Link
                    to={`/doctor/patients/${rx.patient_id}?tab=prescriptions`}
                    className="btn btn-secondary btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <span>Open Chart</span>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom Row: Recently Viewed Patients + Recent Activity */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Eye size={18} style={{ color: 'var(--text-secondary)' }} />
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                Recently Viewed Patients
              </h2>
            </div>
            <Link to="/doctor/patients" style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--black)', textDecoration: 'none' }}>
              All patients &rarr;
            </Link>
          </div>

          {recentlyViewedPatients.length === 0 ? (
            <div
              style={{
                padding: '22px 16px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--warm-white)',
                border: '1px dashed var(--cream-border)',
                textAlign: 'center'
              }}
            >
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                Open a connected patient&apos;s chart from My Patients to view their medical history.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {recentlyViewedPatients.map((p) => (
                <div
                  key={p.patientId}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--cream-border)',
                    backgroundColor: 'var(--warm-white)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    flexWrap: 'wrap'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--black)' }}>
                        {p.fullName}
                      </span>
                      {p.bloodGroup && (
                        <span
                          style={{
                            fontSize: '11px',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            backgroundColor: '#FDECE8',
                            color: '#8A2A1A'
                          }}
                        >
                          {p.bloodGroup}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      Last viewed {formatDisplayDate(p.lastViewedAt)}
                    </div>
                  </div>
                  <Link
                    to={`/doctor/patients/${p.patientId}`}
                    className="btn btn-secondary btn-sm"
                    style={{ textDecoration: 'none' }}
                  >
                    <span>Open Profile</span>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Activity size={18} style={{ color: 'var(--text-secondary)' }} />
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Recent Clinical Activity
            </h2>
          </div>

          {recentActivity.length === 0 ? (
            <div
              style={{
                padding: '22px 16px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--warm-white)',
                border: '1px dashed var(--cream-border)',
                textAlign: 'center'
              }}
            >
              <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
                Your connection updates, prescription uploads, and referral reviews are logged here.
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {recentActivity.map((act) => (
                <div
                  key={act.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--cream-border)',
                    backgroundColor: 'var(--warm-white)'
                  }}
                >
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--black)' }}>
                    {ACTIVITY_LABELS[act.action] || act.action}
                    {act.patientName ? ` — ${act.patientName}` : ''}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {formatDisplayDate(act.created_at)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
