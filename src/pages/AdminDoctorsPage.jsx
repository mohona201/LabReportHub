import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  ShieldAlert,
  RefreshCw,
  Stethoscope,
  Building2,
  LayoutDashboard,
  Users,
  Database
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
  const [entityTab, setEntityTab] = useState('doctor'); // 'doctor' | 'diagnostic_center'
  const [statusFilter, setStatusFilter] = useState('pending_verification');
  const [doctors, setDoctors] = useState([]);
  const [diagnosticCenters, setDiagnosticCenters] = useState([]);
  const [logs, setLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [actionModal, setActionModal] = useState(null); // { entity, entityType, action: 'approve'|'reject'|'suspend' }
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchApplications = async (filter = statusFilter) => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await adminService.listDoctors(filter, 'all');
      setDoctors(data.doctors || []);
      setDiagnosticCenters(data.diagnosticCenters || []);
      setLogs(data.verificationLogs || []);
    } catch (err) {
      showToast(err.message || 'Failed to load verification applications.', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchApplications(statusFilter);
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
      if (actionModal.entityType === 'diagnostic_center') {
        await adminService.verifyDiagnosticCenter({
          centerUserId: actionModal.entity.user_id,
          action: actionModal.action,
          notes: notes.trim()
        });
        showToast(`Diagnostic center ${actionModal.entity.center_name} updated (${actionModal.action}).`, 'success');
      } else {
        await adminService.verifyDoctor({
          doctorUserId: actionModal.entity.user_id,
          action: actionModal.action,
          notes: notes.trim()
        });
        showToast(`Doctor ${actionModal.entity.full_name} updated (${actionModal.action}).`, 'success');
      }
      setActionModal(null);
      setNotes('');
      await fetchApplications(statusFilter);
    } catch (err) {
      showToast(err.message || 'Verification action failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeList = entityTab === 'diagnostic_center' ? diagnosticCenters : doctors;

  return (
    <div style={{ maxWidth: '1060px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Provider & Diagnostic Center Verification
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Review submitted practitioner credentials and accredited diagnostic centers, approve verified entities, or suspend access.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <Link to="/admin/dashboard" className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
            <LayoutDashboard size={14} />
            <span>Dashboard</span>
          </Link>
          <Link to="/admin/users" className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
            <Users size={14} />
            <span>Users</span>
          </Link>
          <Link to="/admin/data" className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
            <Database size={14} />
            <span>Data</span>
          </Link>
          <button type="button" onClick={() => fetchApplications(statusFilter)} className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Entity Type Tabs */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => setEntityTab('doctor')}
          className={`btn btn-sm ${entityTab === 'doctor' ? 'btn-brand' : 'btn-secondary'}`}
          style={{ gap: '6px', minHeight: '42px' }}
        >
          <Stethoscope size={14} />
          <span>Doctors ({doctors.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setEntityTab('diagnostic_center')}
          className={`btn btn-sm ${entityTab === 'diagnostic_center' ? 'btn-brand' : 'btn-secondary'}`}
          style={{ gap: '6px', minHeight: '42px' }}
        >
          <Building2 size={14} />
          <span>Diagnostic Centers ({diagnosticCenters.length})</span>
        </button>
      </div>

      {/* Status Filter Tabs */}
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
        ) : activeList.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {activeList.map(item => {
              const isCenter = entityTab === 'diagnostic_center';
              const displayTitle = isCenter ? item.center_name : `${item.professional_title} ${item.full_name}`;
              const displayCode = isCenter ? item.center_code : item.doctor_code;

              return (
                <div
                  key={item.id}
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
                        {isCenter ? <Building2 size={16} color="var(--orange)" /> : <Stethoscope size={16} color="var(--orange)" />}
                        <span style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)' }}>
                          {displayTitle}
                        </span>
                        <StatusBadge status={item.verification_status} />
                        <span className="badge badge-neutral" style={{ fontFamily: 'var(--font-mono)', fontSize: '11px' }}>
                          {displayCode}
                        </span>
                      </div>

                      {isCenter ? (
                        <>
                          <div style={{ fontSize: '13px', color: 'var(--graphite)', marginTop: '4px' }}>
                            <strong>Registration #:</strong> {item.registration_number} • <strong>City:</strong> {item.city || 'N/A'} • <strong>Country:</strong> {item.country}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            Address: {item.address} • Phone: {item.phone} • Applied: {formatDisplayDate(item.created_at?.slice(0, 10))}
                          </div>
                        </>
                      ) : (
                        <>
                          <div style={{ fontSize: '13px', color: 'var(--graphite)', marginTop: '4px' }}>
                            <strong>Specialization:</strong> {item.specialization} • <strong>License #:</strong> {item.license_number} • <strong>Country:</strong> {item.country_of_practice}
                          </div>
                          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                            Institution: {item.institution || 'Independent'} • Contact: {item.professional_contact} • Applied: {formatDisplayDate(item.created_at?.slice(0, 10))}
                          </div>
                        </>
                      )}

                      {item.verification_notes && (
                        <div style={{ fontSize: '12px', color: 'var(--orange-deep)', marginTop: '4px' }}>
                          <strong>Admin Note:</strong> {item.verification_notes}
                        </div>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      {item.verification_status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotes('');
                            setActionModal({ entity: item, entityType: entityTab, action: 'approve' });
                          }}
                          className="btn btn-success btn-sm"
                          style={{ gap: '5px', minHeight: '40px' }}
                        >
                          <CheckCircle2 size={14} />
                          <span>Approve</span>
                        </button>
                      )}
                      {item.verification_status === 'pending_verification' && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotes('');
                            setActionModal({ entity: item, entityType: entityTab, action: 'reject' });
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ color: '#8A2A1A', gap: '5px', minHeight: '40px' }}
                        >
                          <XCircle size={14} />
                          <span>Reject</span>
                        </button>
                      )}
                      {item.verification_status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => {
                            setNotes('');
                            setActionModal({ entity: item, entityType: entityTab, action: 'suspend' });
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
              );
            })}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '32px 16px', color: 'var(--text-muted)', fontSize: '13.5px' }}>
            No {entityTab === 'diagnostic_center' ? 'diagnostic center' : 'doctor'} applications matching status "{statusFilter.replace(/_/g, ' ')}".
          </div>
        )}
      </div>

      {/* Audit Log Trail */}
      {logs.length > 0 && (
        <div className="card" style={{ padding: '18px 20px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 700, margin: '0 0 10px 0', color: 'var(--black)' }}>
            Recent Verification Audit Events
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {logs.slice(0, 10).map(log => (
              <div
                key={log.id}
                style={{
                  fontSize: '12.5px',
                  color: 'var(--graphite)',
                  padding: '8px 10px',
                  backgroundColor: 'var(--cream-light)',
                  borderRadius: '6px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}
              >
                <span>
                  <strong>{log.action.replace(/_/g, ' ')}</strong>
                  {log.metadata?.centerCode ? ` (${log.metadata.centerCode})` : ''}
                  {log.metadata?.notes ? ` — ${log.metadata.notes}` : ''}
                </span>
                <span style={{ color: 'var(--dark-muted)' }}>{log.created_at?.slice(0, 16).replace('T', ' ')} UTC</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      <Modal
        isOpen={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={
          actionModal
            ? `${actionModal.action.toUpperCase()} ${actionModal.entityType === 'diagnostic_center' ? 'Diagnostic Center' : 'Doctor'}: ${actionModal.entityType === 'diagnostic_center' ? actionModal.entity.center_name : actionModal.entity.full_name}`
            : ''
        }
        maxWidth="460px"
      >
        <form onSubmit={handleConfirmAction} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label htmlFor="admin-action-notes" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              {actionModal?.action === 'approve' ? 'Verification Notes (Optional)' : 'Administrative Reason *'}
            </label>
            <textarea
              id="admin-action-notes"
              rows={3}
              required={actionModal?.action !== 'approve'}
              className="input"
              placeholder={
                actionModal?.action === 'approve'
                  ? 'e.g., Credentials and facility registration verified.'
                  : 'Provide a clear reason visible in notifications and audit history...'
              }
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" onClick={() => setActionModal(null)} className="btn btn-secondary btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={isSubmitting} className="btn btn-primary btn-sm" style={{ gap: '6px' }}>
              {isSubmitting ? <LoadingSpinner size="sm" /> : null}
              <span>{isSubmitting ? 'Saving...' : 'Confirm'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
