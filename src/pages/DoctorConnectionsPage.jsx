import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  UserPlus,
  ShieldCheck,
  Copy,
  Mail,
  CheckCircle2,
  XCircle,
  Users,
  Clock,
  ShieldAlert
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import connectionsService from '../services/connectionsService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

export default function DoctorConnectionsPage() {
  const {
    doctorProfile,
    connections,
    refreshCareData,
    showToast,
    isLoadingData,
    isSupabaseConfigured
  } = useApp();

  const [patientEmail, setPatientEmail] = useState('');
  const [requestNote, setRequestNote] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revokeReason, setRevokeReason] = useState('');

  const incomingRequests = (connections || []).filter(
    c => c.status === 'pending' && c.requestedBy === 'patient'
  );
  const outgoingInvites = (connections || []).filter(
    c => c.status === 'pending' && c.requestedBy === 'doctor'
  );
  const activeConnections = (connections || []).filter(c => c.status === 'active');
  const pastConnections = (connections || []).filter(
    c => ['rejected', 'revoked', 'expired'].includes(c.status)
  );

  const handleCopyCode = async () => {
    if (!doctorProfile?.doctor_code) return;
    try {
      await navigator.clipboard.writeText(doctorProfile.doctor_code);
      showToast(`Copied identification code: ${doctorProfile.doctor_code}`, 'success');
    } catch {
      showToast(`Your identification code is ${doctorProfile.doctor_code}`, 'info');
    }
  };

  const handleSendEmailInvite = async (e) => {
    e.preventDefault();
    if (!patientEmail.trim()) {
      showToast('Please enter the patient email address.', 'warning');
      return;
    }
    if (!isSupabaseConfigured) {
      showToast('Supabase backend configuration is required to send invitations.', 'error');
      return;
    }

    setIsSending(true);
    try {
      const res = await connectionsService.requestByEmail(patientEmail.trim(), requestNote.trim());
      await refreshCareData();
      setPatientEmail('');
      setRequestNote('');
      showToast(res.message || 'If an account matches this email, an authorization invitation has been queued.', 'success', 4500);
    } catch (err) {
      showToast(err.message || 'Could not process connection request.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  const handleRespond = async (connectionId, decision) => {
    setActionLoadingId(connectionId);
    try {
      await connectionsService.respond(connectionId, decision, decision === 'accept');
      await refreshCareData();
      showToast(
        decision === 'accept'
          ? 'Patient care connection accepted.'
          : 'Connection request declined.',
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Failed to respond to connection request.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    setActionLoadingId(revokeTarget.id);
    try {
      await connectionsService.revoke(revokeTarget.id, revokeReason.trim());
      await refreshCareData();
      setRevokeTarget(null);
      setRevokeReason('');
      showToast('Patient connection ended. Access has been immediately removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not end connection.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
          Patient Connections &amp; Invitations
        </h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Establish patient-authorized care relationships either by sending an email invitation or accepting requests made with your doctor code.
        </p>
      </div>

      {/* Method B Code Card + Method A Invite Form */}
      <div className="grid-2" style={{ alignItems: 'start' }}>
        {/* Shareable Doctor Code */}
        <section className="card" style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={18} style={{ color: '#1E6F38' }} />
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Your Doctor Identification Code
            </h2>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.5 }}>
            Share this non-sensitive identification code with your patients. They can enter it in their{' '}
            <strong>My Doctors</strong> page to review your public profile and authorize your access.
          </p>

          <div
            style={{
              padding: '14px 16px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--warm-white)',
              border: '1px solid var(--cream-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap'
            }}
          >
            <span style={{ fontFamily: 'monospace', fontSize: '20px', fontWeight: 800, color: 'var(--black)', letterSpacing: '0.06em' }}>
              {doctorProfile?.doctor_code || 'DR-PENDING'}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!doctorProfile?.doctor_code}
              className="btn btn-secondary btn-sm"
              style={{ gap: '6px', minHeight: '40px' }}
            >
              <Copy size={14} />
              <span>Copy Code</span>
            </button>
          </div>
        </section>

        {/* Method A: Invite Patient by Email */}
        <section className="card" style={{ padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Mail size={18} style={{ color: 'var(--accent-warm)' }} />
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Invite Patient by Email
            </h2>
          </div>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.45 }}>
            For privacy protection, LabReportHub returns a uniform response and never discloses whether an unregistered email belongs to an account.
          </p>

          <form onSubmit={handleSendEmailInvite} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label htmlFor="invite-patient-email" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                Patient Email Address *
              </label>
              <input
                id="invite-patient-email"
                type="email"
                required
                className="input"
                placeholder="patient@example.com"
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="invite-patient-note" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                Optional Message for Patient
              </label>
              <textarea
                id="invite-patient-note"
                rows={2}
                className="input"
                placeholder="e.g., Follow-up cardiology consultation access"
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
                style={{ minHeight: '64px', paddingTop: '8px' }}
              />
            </div>

            <button
              type="submit"
              disabled={isSending}
              className="btn btn-primary"
              style={{ alignSelf: 'flex-start', minHeight: '44px', gap: '8px' }}
            >
              {isSending ? <LoadingSpinner size="sm" /> : <UserPlus size={15} />}
              <span>{isSending ? 'Submitting...' : 'Send Connection Invitation'}</span>
            </button>
          </form>
        </section>
      </div>

      {isLoadingData && (connections || []).length === 0 ? (
        <SkeletonLoader height="180px" />
      ) : (
        <>
          {/* Incoming Patient-Initiated Requests */}
          {incomingRequests.length > 0 && (
            <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={17} style={{ color: '#9A6300' }} />
                <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                  Incoming Patient Requests ({incomingRequests.length})
                </h2>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {incomingRequests.map((conn) => (
                  <div
                    key={conn.id}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid #E7D19A',
                      backgroundColor: '#FFFDF7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)' }}>
                          {conn.patient?.fullName || 'Patient'}
                        </span>
                        <StatusBadge status={conn.status} />
                      </div>
                      <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
                        Patient initiated via your doctor code and consented to sharing health records • {formatDisplayDate(conn.createdAt)}
                      </p>
                      {conn.requestNote && (
                        <p style={{ fontSize: '12.5px', color: 'var(--text-primary)', margin: '6px 0 0 0' }}>
                          &ldquo;{conn.requestNote}&rdquo;
                        </p>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={actionLoadingId === conn.id}
                        onClick={() => handleRespond(conn.id, 'reject')}
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: '40px', gap: '5px' }}
                      >
                        <XCircle size={14} />
                        <span>Decline</span>
                      </button>
                      <button
                        type="button"
                        disabled={actionLoadingId === conn.id}
                        onClick={() => handleRespond(conn.id, 'accept')}
                        className="btn btn-primary btn-sm"
                        style={{ minHeight: '40px', gap: '5px' }}
                      >
                        {actionLoadingId === conn.id ? <LoadingSpinner size="sm" /> : <CheckCircle2 size={14} />}
                        <span>Accept Patient</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Outgoing Doctor Invitations */}
          {outgoingInvites.length > 0 && (
            <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                Outgoing Pending Invitations ({outgoingInvites.length})
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {outgoingInvites.map((conn) => (
                  <div
                    key={conn.id}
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
                      <span style={{ fontSize: '13.5px', fontWeight: 600, color: 'var(--black)' }}>
                        {conn.pendingLabel || 'Invitation pending patient consent'}
                      </span>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                        Sent {formatDisplayDate(conn.createdAt)}
                        {conn.requestNote ? ` • Note: ${conn.requestNote}` : ''}
                      </div>
                    </div>
                    <StatusBadge status={conn.status} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Active Authorized Connections */}
          <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Users size={17} style={{ color: '#1E6F38' }} />
              <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                Active Patient Connections ({activeConnections.length})
              </h2>
            </div>

            {activeConnections.length === 0 ? (
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
                No active connected patients yet. Use email invitation or share your doctor code above.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {activeConnections.map((conn) => (
                  <div
                    key={conn.id}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--cream-border)',
                      backgroundColor: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '12px',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)' }}>
                          {conn.patient?.fullName || 'Connected Patient'}
                        </span>
                        <StatusBadge status={conn.status} />
                        {conn.patient?.bloodGroup && (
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
                            {conn.patient.bloodGroup}
                          </span>
                        )}
                      </div>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
                        Connected since {formatDisplayDate(conn.activatedAt || conn.createdAt)}
                      </p>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {conn.patient?.id && (
                        <Link
                          to={`/doctor/patients/${conn.patient.id}`}
                          className="btn btn-primary btn-sm"
                          style={{ textDecoration: 'none', minHeight: '40px' }}
                        >
                          <span>View Medical Profile</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => setRevokeTarget(conn)}
                        className="btn btn-secondary btn-sm"
                        style={{ minHeight: '40px', color: '#8A2A1A' }}
                      >
                        <ShieldAlert size={14} />
                        <span>End Connection</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Past / Revoked / Rejected Connections */}
          {pastConnections.length > 0 && (
            <section className="card" style={{ padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                Connection History ({pastConnections.length})
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {pastConnections.map((conn) => (
                  <div
                    key={conn.id}
                    style={{
                      padding: '10px 14px',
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
                    <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                      <strong style={{ color: 'var(--black)' }}>
                        {conn.patient?.fullName || conn.pendingLabel || 'Former Connection'}
                      </strong>{' '}
                      • Updated {formatDisplayDate(conn.revokedAt || conn.rejectedAt || conn.createdAt)}
                    </div>
                    <StatusBadge status={conn.status} />
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Revoke Confirmation Modal */}
      <Modal
        isOpen={Boolean(revokeTarget)}
        onClose={() => {
          setRevokeTarget(null);
          setRevokeReason('');
        }}
        title="End Patient Connection"
        secondaryText="Cancel"
        primaryText={actionLoadingId === revokeTarget?.id ? 'Ending...' : 'Confirm End Connection'}
        onPrimaryClick={handleRevoke}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <p style={{ fontSize: '13.5px', color: 'var(--text-primary)', margin: 0, lineHeight: 1.5 }}>
            Ending this connection immediately revokes your clinical access to{' '}
            <strong>{revokeTarget?.patient?.fullName || 'this patient'}</strong>&apos;s medical reports, vaccines, and test referrals.
          </p>
          <div>
            <label htmlFor="doc-revoke-reason" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Reason (Optional)
            </label>
            <textarea
              id="doc-revoke-reason"
              rows={2}
              className="input"
              placeholder="e.g., Episode of care completed"
              value={revokeReason}
              onChange={(e) => setRevokeReason(e.target.value)}
              style={{ minHeight: '64px', paddingTop: '8px' }}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
