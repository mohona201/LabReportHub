import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  ShieldAlert,
  RefreshCw,
  Stethoscope
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import adminService from '../services/adminService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

export default function AdminDoctorsPage() {
  const { showToast, isSupabaseConfigured } = useApp();
  const [statusFilter, setStatusFilter] = useState('pending_verification');
  const [doctors, setDoctors] = useState([]);
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [actionModal, setActionModal] = useState(null); // { doctor, action: 'approve'|'reject'|'suspend' }
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchDoctors = async (filter = statusFilter) => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await adminService.listDoctors(filter);
      setDoctors(data.doctors || []);
      setLogs(data.verificationLogs || []);
    } catch (err) {
      showToast(err.message || 'Failed to load doctor applications.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors(statusFilter);
  }, [statusFilter, isSupabaseConfigured]);

  const handleConfirmAction = async (e) => {
    e.preventDefault();
    if (!actionModal) return;

    if ((actionModal.action === 'reject' || actionModal.action === 'suspend') && !notes.trim()) {
      showToast('Please provide a clear administrative reason.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      await adminService.verifyDoctor({
        doctorUserId: actionModal.doctor.user_id,
        action: actionModal.action,
        notes: notes.trim()
      });
      showToast(`Doctor ${actionModal.doctor.full_name} updated (${actionModal.action}).`, 'success');
      setActionModal(null);
      setNotes('');
      await fetchDoctors(statusFilter);
    } catch (err) {
      showToast(err.message || 'Verification action failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Doctor Verification Administration
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Review submitted medical credentials, approve qualified doctors, reject incomplete applications, or suspend accounts.
          </p>
        </div>
        <button type="button" onClick={() => fetchDoctors(statusFilter)} className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
          <RefreshCw size={14} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="tab-strip-scroll">
        {[
          { id: 'pending_verification', label: 'Pending Verification' },
          { id: 'approved', label: 'Approved' },
          { id: 'rejected', label: 'Rejected' },
          { id: 'suspended', label: 'Suspended' },
          { id: 'all', label: 'All Applications' }
        ].map(tab => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`btn btn-sm ${statusFilter === tab.id ? 'btn-primary' : 'btn-secondary'}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Applications List */}
      <div className="card" style={{ padding: '20px' }}>
        {isLoading ? (
          <SkeletonLoader type="list" count={3} />
        ) : doctors.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {doctors.map(doc => (
              <div
                key={doc.id}
                style={{
                  padding: '16px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--cream-border)',
                  backgroundColor: 'var(--warm-white)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <Stethoscope size={16} color="var(--orange)" />
                      <span style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)' }}>
                        {doc.professional_title} {doc.full_name}
                      </span>
                      <StatusBadge status={doc.verification_status} />
                      <span className="badge badge-neutral" style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>
                        {doc.doctor_code}
                      </span>
                    </div>
                    <div style={{ fontSize: '13px', color: 'var(--graphite)', marginTop: '4px' }}>
                      <strong>Specialization:</strong> {doc.specialization} • <strong>License #:</strong> {doc.license_number} • <strong>Country:</strong> {doc.country_of_practice}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      Institution: {doc.institution || 'Independent'} • Contact: {doc.professional_contact} • Applied: {formatDisplayDate(doc.created_at?.slice(0, 10))}
                    </div>
                    {doc.verification_notes && (
                      <div style={{ fontSize: '12px', color: 'var(--orange-deep)', marginTop: '4px' }}>
                        <strong>Admin Note:</strong> {doc.verification_notes}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {doc.verification_status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotes('');
                          setActionModal({ doctor: doc, action: 'approve' });
                        }}
                        className="btn btn-success btn-sm"
                        style={{ gap: '5px', minHeight: '40px' }}
                      >
                        <CheckCircle2 size={14} />
                        <span>Approve</span>
                      </button>
                    )}
                    {doc.verification_status === 'pending_verification' && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotes('');
                          setActionModal({ doctor: doc, action: 'reject' });
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#8A2A1A', gap: '5px', minHeight: '40px' }}
                      >
                        <XCircle size={14} />
                        <span>Reject</span>
                      </button>
                    )}
                    {doc.verification_status === 'approved' && (
                      <button
                        type="button"
                        onClick={() => {
                          setNotes('');
                          setActionModal({ doctor: doc, action: 'suspend' });
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#8A2A1A', gap: '5px', minHeight: '40px' }}
                      >
                        <ShieldAlert size={14} />
                        <span>Suspend</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ padding: '40px 16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <ShieldCheck size={32} color="var(--text-muted)" style={{ margin: '0 auto 10px auto' }} />
            <div style={{ fontWeight: 700, color: 'var(--black)' }}>No doctor records in this status</div>
          </div>
        )}
      </div>

      {/* Audit History */}
      {logs.length > 0 && (
        <div className="card" style={{ padding: '20px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 800, color: 'var(--black)', marginBottom: '12px' }}>
            Recent Verification Audit Events
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12.5px' }}>
            {logs.slice(0, 12).map(log => (
              <div key={log.id} style={{ padding: '8px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                <span>
                  <strong>{log.action.replace(/_/g, ' ').toUpperCase()}</strong> • Doctor ID: {log.doctor_id}
                  {log.metadata?.notes ? ` — "${log.metadata.notes}"` : ''}
                </span>
                <span style={{ color: 'var(--text-muted)' }}>{new Date(log.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal
        isOpen={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={
          actionModal?.action === 'approve'
            ? 'Approve Doctor Credentials'
            : actionModal?.action === 'reject'
              ? 'Reject Doctor Application'
              : 'Suspend Doctor Account'
        }
        isDanger={actionModal?.action !== 'approve'}
        maxWidth="460px"
      >
        {actionModal && (
          <form onSubmit={handleConfirmAction} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ fontSize: '13px', color: 'var(--graphite)', margin: 0 }}>
              Confirm <strong>{actionModal.action}</strong> for{' '}
              <strong>{actionModal.doctor.professional_title} {actionModal.doctor.full_name}</strong> ({actionModal.doctor.license_number}).
            </p>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="admin-verif-notes">
                {actionModal.action === 'approve' ? 'Verification Note (Optional)' : 'Reason *'}
              </label>
              <input
                id="admin-verif-notes"
                type="text"
                className="input-field"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                required={actionModal.action !== 'approve'}
                placeholder={actionModal.action === 'approve' ? 'e.g. Verified registration' : 'Provide clear reason'}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActionModal(null)}>
                Cancel
              </button>
              <button type="submit" disabled={isSubmitting} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
                {isSubmitting && <LoadingSpinner size="xs" color="#fff" />}
                <span>Confirm</span>
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
