import React, { useState } from 'react';
import {
  Stethoscope,
  Search,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  UserPlus,
  Building2,
  Globe,
  Phone,
  AlertTriangle,
  Eye,
  ShieldAlert
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import connectionsService from '../services/connectionsService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

const CONSENT_ITEMS = [
  'View your existing medical reports and original laboratory documents',
  'View extracted test parameters and historical comparison results',
  'View your vaccine and immunization records',
  'View prescriptions and medical test referrals they issue for you',
  'View medical reports you submit for their test referrals',
  'Upload prescriptions directly to your Prescriptions folder',
  'Create structured medical test referrals for you'
];

export default function PatientDoctorsPage() {
  const { connections, refreshCareData, showToast, isLoadingData, isSupabaseConfigured } = useApp();

  // Method B: Connect by Doctor Code
  const [doctorCodeInput, setDoctorCodeInput] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);
  const [lookedUpDoctor, setLookedUpDoctor] = useState(null);
  const [lookupError, setLookupError] = useState(null);
  const [consentChecked, setConsentChecked] = useState(false);
  const [requestNote, setRequestNote] = useState('');
  const [isRequesting, setIsRequesting] = useState(false);

  // Modals for Method A consent, Revoke, and View Doctor
  const [approveModalConn, setApproveModalConn] = useState(null);
  const [approveConsentChecked, setApproveConsentChecked] = useState(false);
  const [revokeModalConn, setRevokeModalConn] = useState(null);
  const [revokeReason, setRevokeReason] = useState('');
  const [viewDoctorConn, setViewDoctorConn] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);

  const pendingIncoming = (connections || []).filter(c => c.status === 'pending' && c.requestedBy === 'doctor');
  const pendingOutgoing = (connections || []).filter(c => c.status === 'pending' && c.requestedBy === 'patient');
  const activeConnections = (connections || []).filter(c => c.status === 'active');
  const pastConnections = (connections || []).filter(c => ['rejected', 'revoked', 'expired'].includes(c.status));

  const handleLookupDoctor = async (e) => {
    e.preventDefault();
    setLookupError(null);
    setLookedUpDoctor(null);
    setConsentChecked(false);

    if (!doctorCodeInput.trim()) {
      showToast('Please enter a doctor identification code (e.g. DR-XXXXXXXX).', 'warning');
      return;
    }

    if (!isSupabaseConfigured) {
      setLookupError('Supabase backend configuration is required to look up verified doctors.');
      return;
    }

    setIsLookingUp(true);
    try {
      const doctor = await connectionsService.lookupDoctorByCode(doctorCodeInput.trim());
      setLookedUpDoctor(doctor);
    } catch (err) {
      setLookupError(err.message || 'Could not find a verified doctor with that code.');
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleSendCodeRequest = async () => {
    if (!lookedUpDoctor) return;
    if (!consentChecked) {
      showToast('Please review and check the consent confirmation before sending your request.', 'warning');
      return;
    }

    setIsRequesting(true);
    try {
      await connectionsService.requestByCode(lookedUpDoctor.doctorCode, true, requestNote);
      await refreshCareData();
      showToast(`Connection request sent to ${lookedUpDoctor.professionalTitle} ${lookedUpDoctor.fullName}.`, 'success');
      setLookedUpDoctor(null);
      setDoctorCodeInput('');
      setConsentChecked(false);
      setRequestNote('');
    } catch (err) {
      showToast(err.message || 'Failed to send connection request.', 'error');
    } finally {
      setIsRequesting(false);
    }
  };

  const handleRespondToInvite = async (conn, decision) => {
    if (decision === 'accept' && !approveConsentChecked) {
      showToast('Please explicitly check the authorization consent box to approve.', 'warning');
      return;
    }

    setActionLoadingId(conn.id);
    try {
      await connectionsService.respond(conn.id, decision, decision === 'accept');
      await refreshCareData();
      setApproveModalConn(null);
      setApproveConsentChecked(false);
      showToast(
        decision === 'accept'
          ? 'Doctor connection authorized and activated.'
          : 'Doctor invitation declined.',
        decision === 'accept' ? 'success' : 'info'
      );
    } catch (err) {
      showToast(err.message || 'Failed to process invitation.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeModalConn) return;
    setActionLoadingId(revokeModalConn.id);
    try {
      await connectionsService.revoke(revokeModalConn.id, revokeReason);
      await refreshCareData();
      setRevokeModalConn(null);
      setRevokeReason('');
      showToast('Doctor access revoked immediately.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to revoke access.', 'error');
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div style={{ maxWidth: '980px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
          My Doctors & Care Connections
        </h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Authorize verified clinicians to review your health history, write prescriptions, and request laboratory tests. You can revoke access at any time.
        </p>
      </div>

      {/* Privacy Notice */}
      <div className="disclaimer-banner" style={{ margin: 0 }}>
        <ShieldCheck size={16} color="var(--green)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Explicit Patient Consent:</strong> Doctors never gain access to your LabReportHub records automatically. Only verified doctors with an active connection you approved can view your records, and revocation takes effect immediately across database and private storage.
        </span>
      </div>

      {/* Connect with Doctor by Unique Doctor Code */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <UserPlus size={18} color="var(--orange)" />
          <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
            Connect with a Verified Doctor
          </h2>
        </div>
        <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginBottom: '14px' }}>
          Enter the unique Doctor Code shared by your physician (for example, <code style={{ backgroundColor: 'var(--cream)', padding: '1px 5px', borderRadius: '4px' }}>DR-XXXXXXXX</code>) to preview their verified profile and authorize care.
        </p>

        <form onSubmit={handleLookupDoctor} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '200px', position: 'relative' }}>
            <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="input-field"
              placeholder="Enter Doctor Code (e.g. DR-7K4M9P2X)"
              value={doctorCodeInput}
              onChange={(e) => setDoctorCodeInput(e.target.value.toUpperCase())}
              style={{ paddingLeft: '36px', fontFamily: 'var(--font-mono)', fontWeight: 600 }}
            />
          </div>
          <button
            type="submit"
            disabled={isLookingUp}
            className="btn btn-brand"
            style={{ minHeight: '44px', gap: '6px' }}
          >
            {isLookingUp ? <LoadingSpinner size="xs" color="#fff" /> : <Search size={15} />}
            <span>{isLookingUp ? 'Searching...' : 'Look Up Doctor'}</span>
          </button>
        </form>

        {lookupError && (
          <div
            style={{
              marginTop: '14px',
              padding: '10px 14px',
              backgroundColor: '#FDECE8',
              border: '1px solid #E8B4A6',
              borderRadius: 'var(--radius-md)',
              color: '#8A2A1A',
              fontSize: '12.5px'
            }}
          >
            {lookupError}
          </div>
        )}

        {lookedUpDoctor && (
          <div
            style={{
              marginTop: '18px',
              padding: '18px',
              backgroundColor: 'var(--cream-light)',
              border: '1.5px solid var(--orange)',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              flexDirection: 'column',
              gap: '14px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                {lookedUpDoctor.avatarUrl ? (
                  <img
                    src={lookedUpDoctor.avatarUrl}
                    alt={lookedUpDoctor.fullName}
                    style={{ width: 52, height: 52, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--cream-border)' }}
                  />
                ) : (
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: '50%',
                      backgroundColor: 'var(--charcoal)',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: '17px'
                    }}
                  >
                    <Stethoscope size={22} />
                  </div>
                )}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)' }}>
                      {lookedUpDoctor.professionalTitle} {lookedUpDoctor.fullName}
                    </span>
                    <StatusBadge status="approved" />
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--graphite)', marginTop: '2px' }}>
                    {lookedUpDoctor.specialization} {lookedUpDoctor.institution ? `• ${lookedUpDoctor.institution}` : ''} • {lookedUpDoctor.countryOfPractice}
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--dark-muted)', marginTop: '2px' }}>
                    Code: <strong>{lookedUpDoctor.doctorCode}</strong> • Contact: {lookedUpDoctor.professionalContact}
                  </div>
                </div>
              </div>
            </div>

            <div style={{ backgroundColor: 'var(--white)', padding: '14px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--black)', marginBottom: '8px' }}>
                Permission Scope When Connected:
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: 'var(--graphite)', lineHeight: 1.6 }}>
                {CONSENT_ITEMS.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="code-req-note">Optional Note to Doctor</label>
              <input
                id="code-req-note"
                type="text"
                className="input-field"
                placeholder="e.g. Scheduling follow-up review"
                value={requestNote}
                onChange={(e) => setRequestNote(e.target.value)}
              />
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontSize: '12.5px', color: 'var(--black)' }}>
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                style={{ width: '17px', height: '17px', marginTop: '2px', accentColor: 'var(--orange)' }}
              />
              <span>
                I explicitly authorize <strong>{lookedUpDoctor.professionalTitle} {lookedUpDoctor.fullName}</strong> to access my medical records under the permission scope listed above once they accept this request.
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setLookedUpDoctor(null);
                  setConsentChecked(false);
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isRequesting || !consentChecked}
                onClick={handleSendCodeRequest}
                className="btn btn-brand btn-sm"
                style={{ gap: '6px' }}
              >
                {isRequesting ? <LoadingSpinner size="xs" color="#fff" /> : <CheckCircle2 size={14} />}
                <span>{isRequesting ? 'Sending Request...' : 'Confirm & Request Connection'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pending Doctor Invitations (Method A) */}
      {pendingIncoming.length > 0 && (
        <div className="card" style={{ padding: '20px', border: '1.5px solid var(--orange)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={18} color="var(--orange)" />
              <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                Pending Doctor Invitations ({pendingIncoming.length})
              </h2>
            </div>
            <span className="badge badge-attention">Action Required</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {pendingIncoming.map((conn) => (
              <div
                key={conn.id}
                style={{
                  padding: '14px 16px',
                  backgroundColor: 'var(--cream-light)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--cream-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: 'var(--black)' }}>
                    {conn.doctor ? `${conn.doctor.professionalTitle} ${conn.doctor.fullName}` : 'Verified Doctor'}
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--graphite)', marginTop: '2px' }}>
                    {conn.doctor?.specialization} {conn.doctor?.institution ? `• ${conn.doctor.institution}` : ''} • Code: {conn.doctor?.doctorCode}
                  </div>
                  {conn.requestNote && (
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      Note: "{conn.requestNote}"
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={actionLoadingId === conn.id}
                    onClick={() => handleRespondToInvite(conn, 'reject')}
                    className="btn btn-secondary btn-sm"
                    style={{ color: '#8A2A1A', gap: '5px' }}
                  >
                    <XCircle size={14} />
                    <span>Reject</span>
                  </button>
                  <button
                    type="button"
                    disabled={actionLoadingId === conn.id}
                    onClick={() => {
                      setApproveConsentChecked(false);
                      setApproveModalConn(conn);
                    }}
                    className="btn btn-brand btn-sm"
                    style={{ gap: '5px' }}
                  >
                    <CheckCircle2 size={14} />
                    <span>Review & Approve</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Outgoing Patient Requests */}
      {pendingOutgoing.length > 0 && (
        <div className="card" style={{ padding: '20px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--black)', marginBottom: '12px' }}>
            Requests Awaiting Doctor Acceptance ({pendingOutgoing.length})
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {pendingOutgoing.map((conn) => (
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
                  flexWrap: 'wrap',
                  gap: '10px'
                }}
              >
                <div>
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--black)' }}>
                    {conn.doctor ? `${conn.doctor.professionalTitle} ${conn.doctor.fullName}` : 'Doctor'}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {conn.doctor?.specialization} • Sent {formatDisplayDate(conn.createdAt?.slice(0, 10))}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <StatusBadge status="pending" />
                  <button
                    type="button"
                    onClick={() => setRevokeModalConn(conn)}
                    className="btn btn-secondary btn-sm"
                    style={{ color: '#8A2A1A' }}
                  >
                    Cancel Request
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Connected Doctors */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Connected Doctors ({activeConnections.length})
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
              Doctors currently authorized to view your records and submit prescriptions or referrals
            </p>
          </div>
        </div>

        {isLoadingData ? (
          <SkeletonLoader type="list" count={2} />
        ) : activeConnections.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '14px' }}>
            {activeConnections.map((conn) => (
              <div
                key={conn.id}
                className="card"
                style={{
                  padding: '16px',
                  backgroundColor: 'var(--warm-white)',
                  border: '1px solid var(--cream-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                      {conn.doctor?.avatarUrl ? (
                        <img
                          src={conn.doctor.avatarUrl}
                          alt={conn.doctor.fullName}
                          style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 42,
                            height: 42,
                            borderRadius: '50%',
                            backgroundColor: 'var(--charcoal)',
                            color: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          <Stethoscope size={18} />
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '14.5px', fontWeight: 800, color: 'var(--black)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {conn.doctor ? `${conn.doctor.professionalTitle} ${conn.doctor.fullName}` : 'Doctor'}
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                          {conn.doctor?.specialization || 'Medical Practitioner'}
                        </div>
                      </div>
                    </div>
                    <StatusBadge status="active" />
                  </div>

                  <div style={{ marginTop: '10px', fontSize: '12px', color: 'var(--graphite)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {conn.doctor?.institution && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Building2 size={13} color="var(--dark-muted)" />
                        <span>{conn.doctor.institution}</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Globe size={13} color="var(--dark-muted)" />
                      <span>{conn.doctor?.countryOfPractice || '—'}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--dark-muted)', marginTop: '2px' }}>
                      Connected on {formatDisplayDate((conn.activatedAt || conn.createdAt)?.slice(0, 10))}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', paddingTop: '8px', borderTop: '1px solid var(--cream-border)' }}>
                  <button
                    type="button"
                    onClick={() => setViewDoctorConn(conn)}
                    className="btn btn-secondary btn-sm"
                    style={{ gap: '5px', flex: 1 }}
                  >
                    <Eye size={13} />
                    <span>View Profile</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRevokeModalConn(conn)}
                    className="btn btn-secondary btn-sm"
                    style={{ gap: '5px', color: '#8A2A1A', flex: 1 }}
                  >
                    <ShieldAlert size={13} />
                    <span>Revoke Access</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
            <Stethoscope size={32} color="var(--text-muted)" style={{ margin: '0 auto 10px auto' }} />
            <div style={{ fontWeight: 700, color: 'var(--black)', marginBottom: '4px' }}>
              No connected doctors yet
            </div>
            <p style={{ margin: 0 }}>
              Use a doctor's unique identification code above, or approve an invitation from your physician.
            </p>
          </div>
        )}
      </div>

      {/* Past / Revoked Connections */}
      {pastConnections.length > 0 && (
        <div className="card" style={{ padding: '20px' }}>
          <h3 style={{ fontSize: '14.5px', fontWeight: 800, color: 'var(--black)', marginBottom: '12px' }}>
            Connection History ({pastConnections.length})
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {pastConnections.map((conn) => (
              <div
                key={conn.id}
                style={{
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--cream-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                  fontSize: '12.5px'
                }}
              >
                <div>
                  <strong>{conn.doctor ? `${conn.doctor.professionalTitle} ${conn.doctor.fullName}` : 'Doctor'}</strong>
                  <span style={{ color: 'var(--text-secondary)', marginLeft: '8px' }}>
                    {conn.doctor?.specialization}
                  </span>
                </div>
                <StatusBadge status={conn.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Consent & Approval Modal (Method A) */}
      <Modal
        isOpen={Boolean(approveModalConn)}
        onClose={() => setApproveModalConn(null)}
        title="Authorize Doctor Access"
        maxWidth="520px"
      >
        {approveModalConn && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div>
              <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--black)' }}>
                {approveModalConn.doctor
                  ? `${approveModalConn.doctor.professionalTitle} ${approveModalConn.doctor.fullName}`
                  : 'Verified Doctor'}
              </div>
              <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                {approveModalConn.doctor?.specialization} {approveModalConn.doctor?.institution ? `• ${approveModalConn.doctor.institution}` : ''} • Code: {approveModalConn.doctor?.doctorCode}
              </div>
            </div>

            <div style={{ padding: '12px', backgroundColor: 'var(--cream-light)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)' }}>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--black)', marginBottom: '6px' }}>
                By approving, this doctor will be able to:
              </div>
              <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: 'var(--graphite)', lineHeight: 1.55 }}>
                {CONSENT_ITEMS.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontSize: '12.5px', color: 'var(--black)' }}>
              <input
                type="checkbox"
                checked={approveConsentChecked}
                onChange={(e) => setApproveConsentChecked(e.target.checked)}
                style={{ width: '17px', height: '17px', marginTop: '2px', accentColor: 'var(--orange)' }}
              />
              <span>
                I explicitly consent to grant this doctor access to my medical records as described above. I understand I can revoke this access at any time.
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setApproveModalConn(null)}>
                Cancel
              </button>
              <button
                type="button"
                disabled={!approveConsentChecked || actionLoadingId === approveModalConn.id}
                onClick={() => handleRespondToInvite(approveModalConn, 'accept')}
                className="btn btn-brand btn-sm"
                style={{ gap: '6px' }}
              >
                {actionLoadingId === approveModalConn.id ? <LoadingSpinner size="xs" color="#fff" /> : <CheckCircle2 size={14} />}
                <span>Approve & Activate</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* View Doctor Profile Modal */}
      <Modal
        isOpen={Boolean(viewDoctorConn)}
        onClose={() => setViewDoctorConn(null)}
        title="Doctor Professional Profile"
        maxWidth="480px"
        secondaryText="Close"
      >
        {viewDoctorConn?.doctor && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              {viewDoctorConn.doctor.avatarUrl ? (
                <img
                  src={viewDoctorConn.doctor.avatarUrl}
                  alt={viewDoctorConn.doctor.fullName}
                  style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover' }}
                />
              ) : (
                <div style={{ width: 56, height: 56, borderRadius: '50%', backgroundColor: 'var(--charcoal)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Stethoscope size={24} />
                </div>
              )}
              <div>
                <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)' }}>
                  {viewDoctorConn.doctor.professionalTitle} {viewDoctorConn.doctor.fullName}
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>{viewDoctorConn.doctor.specialization}</div>
                <span className="badge badge-neutral" style={{ marginTop: '4px', fontSize: '11px' }}>
                  Code: {viewDoctorConn.doctor.doctorCode}
                </span>
              </div>
            </div>

            <div style={{ padding: '12px', backgroundColor: 'var(--warm-white)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div><strong>Institution:</strong> {viewDoctorConn.doctor.institution || 'Independent Practice'}</div>
              <div><strong>Country:</strong> {viewDoctorConn.doctor.countryOfPractice}</div>
              <div><strong>Professional Contact:</strong> {viewDoctorConn.doctor.professionalContact}</div>
              {viewDoctorConn.doctor.bio && <div><strong>Practice Summary:</strong> {viewDoctorConn.doctor.bio}</div>}
              <div><strong>Authorized Since:</strong> {formatDisplayDate((viewDoctorConn.activatedAt || viewDoctorConn.createdAt)?.slice(0, 10))}</div>
            </div>
          </div>
        )}
      </Modal>

      {/* Revoke Access Confirmation Modal */}
      <Modal
        isOpen={Boolean(revokeModalConn)}
        onClose={() => setRevokeModalConn(null)}
        title="Revoke Doctor Access"
        isDanger
        maxWidth="460px"
      >
        {revokeModalConn && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ fontSize: '13px', color: 'var(--graphite)', margin: 0, lineHeight: 1.5 }}>
              Revoking access for <strong>{revokeModalConn.doctor ? `${revokeModalConn.doctor.professionalTitle} ${revokeModalConn.doctor.fullName}` : 'this doctor'}</strong> takes effect immediately. They will no longer be able to view your reports, download documents, upload prescriptions, or create test referrals.
            </p>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="revoke-reason">Reason (Optional)</label>
              <input
                id="revoke-reason"
                type="text"
                className="input-field"
                placeholder="e.g. Consultation completed"
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setRevokeModalConn(null)}>
                Cancel
              </button>
              <button
                type="button"
                disabled={actionLoadingId === revokeModalConn.id}
                onClick={handleConfirmRevoke}
                className="btn btn-sm"
                style={{ backgroundColor: '#B83220', color: '#FFFFFF', border: 'none', gap: '6px' }}
              >
                {actionLoadingId === revokeModalConn.id ? <LoadingSpinner size="xs" color="#fff" /> : <AlertTriangle size={14} />}
                <span>Revoke Immediately</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
