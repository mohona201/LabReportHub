import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Users,
  Search,
  UserPlus,
  Edit3,
  Shield,
  Ban,
  CheckCircle2,
  Trash2,
  Eye,
  RefreshCw,
  AlertTriangle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import adminService from '../services/adminService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

const ROLE_FILTERS = [
  { key: 'all', label: 'All Roles' },
  { key: 'patient', label: 'Patients' },
  { key: 'doctor', label: 'Doctors' },
  { key: 'diagnostic_center', label: 'Diagnostic Centers' },
  { key: 'admin', label: 'Admins' }
];

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function AdminUsersPage() {
  const [searchParams] = useSearchParams();
  const { user: currentAdmin, isSupabaseConfigured, showToast } = useApp();

  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  // Inspect User Modal
  const [inspectedUser, setInspectedUser] = useState(null);

  // Create User Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState('patient');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newForcePw, setNewForcePw] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Edit User Modal
  const [editingUser, setEditingUser] = useState(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editBloodGroup, setEditBloodGroup] = useState('');
  const [editTimezone, setEditTimezone] = useState('UTC');

  // Role Change Modal
  const [roleModalUser, setRoleModalUser] = useState(null);
  const [targetRole, setTargetRole] = useState('patient');
  const [roleReason, setRoleReason] = useState('');

  // Account Status / Delete Modal
  const [deleteModalUser, setDeleteModalUser] = useState(null);
  const [deleteMode, setDeleteMode] = useState('soft');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  const loadUsers = useCallback(async (q = searchTerm, r = roleFilter, s = statusFilter) => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await adminService.listUsers({ q, role: r, status: s });
      setUsers(data.users || []);
    } catch (err) {
      showToast(err.message || 'Unable to load platform users.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [isSupabaseConfigured, showToast, searchTerm, roleFilter, statusFilter]);

  useEffect(() => {
    const paramQ = searchParams.get('q') || '';
    setSearchTerm(paramQ);
    loadUsers(paramQ, roleFilter, statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, roleFilter, statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadUsers(searchTerm, roleFilter, statusFilter);
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    const minLen = newRole === 'admin' ? 10 : 8;
    if (newPassword.length < minLen || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      showToast(`Password must be at least ${minLen} characters with both letters and numbers.`, 'warning');
      return;
    }
    setIsSubmitting(true);
    try {
      await adminService.createUser({
        email: newEmail.trim(),
        password: newPassword,
        fullName: newFullName.trim(),
        role: newRole,
        phone: newPhone.trim(),
        address: newAddress.trim(),
        mustChangePassword: newForcePw
      });
      setIsCreateOpen(false);
      setNewEmail('');
      setNewPassword('');
      setNewFullName('');
      setNewPhone('');
      setNewAddress('');
      setNewForcePw(false);
      await loadUsers();
      showToast('User account created cleanly.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to create user.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openEditUser = (u) => {
    setEditingUser(u);
    setEditFullName(u.fullName || '');
    setEditPhone(u.phone || '');
    setEditAddress(u.address || '');
    setEditBloodGroup(u.bloodGroup || '');
    setEditTimezone(u.timezone || 'UTC');
  };

  const handleSaveUserEdit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setIsSubmitting(true);
    try {
      await adminService.updateUser({
        userId: editingUser.id,
        fullName: editFullName.trim(),
        phone: editPhone.trim(),
        address: editAddress.trim(),
        bloodGroup: editBloodGroup || null,
        timezone: editTimezone.trim() || 'UTC'
      });
      setEditingUser(null);
      await loadUsers();
      showToast('User profile updated cleanly.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update profile.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChangeRole = async (e) => {
    e.preventDefault();
    if (!roleModalUser) return;
    setIsSubmitting(true);
    try {
      await adminService.changeUserRole({
        userId: roleModalUser.id,
        newRole: targetRole,
        reason: roleReason.trim()
      });
      setRoleModalUser(null);
      setRoleReason('');
      await loadUsers();
      showToast('Account role updated and logged.', 'success');
    } catch (err) {
      showToast(err.message || 'Role change failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleAccountStatus = async (u, nextStatus) => {
    try {
      await adminService.setAccountStatus({
        userId: u.id,
        accountStatus: nextStatus,
        reason: nextStatus === 'active' ? 'Reactivated by administrator' : 'Suspended by administrator'
      });
      await loadUsers();
      showToast(`Account updated to "${nextStatus}".`, 'success');
    } catch (err) {
      showToast(err.message || 'Unable to change account status.', 'error');
    }
  };

  const handleVerifyProvider = async (u, action) => {
    try {
      if (u.role === 'diagnostic_center') {
        await adminService.verifyDiagnosticCenter({ centerUserId: u.id, action, notes: `${action} by Admin in User Directory` });
      } else {
        await adminService.verifyDoctor({ doctorUserId: u.id, action, notes: `${action} by Admin in User Directory` });
      }
      await loadUsers();
      showToast(`Provider verification updated (${action}).`, 'success');
    } catch (err) {
      showToast(err.message || 'Verification action failed.', 'error');
    }
  };

  const handleConfirmDelete = async (e) => {
    e.preventDefault();
    if (!deleteModalUser) return;
    setIsSubmitting(true);
    try {
      await adminService.deleteUser({
        userId: deleteModalUser.id,
        mode: deleteMode,
        reason: deleteReason.trim(),
        confirmText: deleteConfirmText
      });
      setDeleteModalUser(null);
      setDeleteReason('');
      setDeleteConfirmText('');
      await loadUsers();
      showToast(
        deleteMode === 'permanent'
          ? 'User account and associated storage files permanently deleted.'
          : 'User account soft-deactivated while retaining medical/financial history.',
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Account removal failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            User & Role Management
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Search and govern Patients, Doctors, Diagnostic Centers, and Administrators with full audit logging.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => loadUsers()} className="btn btn-secondary btn-sm" style={{ gap: '6px', minHeight: '40px' }}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
          <button type="button" onClick={() => setIsCreateOpen(true)} className="btn btn-brand btn-sm" style={{ gap: '6px', minHeight: '40px' }}>
            <UserPlus size={14} />
            <span>Create User</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            {ROLE_FILTERS.map(rf => (
              <button
                key={rf.key}
                type="button"
                onClick={() => setRoleFilter(rf.key)}
                className={`btn btn-sm ${roleFilter === rf.key ? 'btn-brand' : 'btn-secondary'}`}
                style={{ minHeight: '36px' }}
              >
                {rf.label}
              </button>
            ))}
          </div>

          <select
            className="input"
            style={{ width: 'auto', minWidth: '160px' }}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by account status"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="suspended">Suspended Only</option>
            <option value="deactivated">Deactivated Only</option>
          </select>
        </div>

        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: '36px' }}
              placeholder="Search by full name, email, user UUID, username, or DR-/DC- code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-brand btn-sm" style={{ minHeight: '40px' }}>
            Search
          </button>
        </form>
      </div>

      {/* Users Table */}
      <div className="card" style={{ padding: '16px' }}>
        {isLoading ? (
          <SkeletonLoader height="220px" />
        ) : users.length > 0 ? (
          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--cream-border)', textAlign: 'left', color: 'var(--dark-muted)' }}>
                  <th style={{ padding: '8px' }}>User / Email</th>
                  <th style={{ padding: '8px' }}>Role & Code</th>
                  <th style={{ padding: '8px' }}>Account / Verification</th>
                  <th style={{ padding: '8px' }}>Registered</th>
                  <th style={{ padding: '8px' }}>Activity</th>
                  <th style={{ padding: '8px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map(u => {
                  const isSelf = u.id === currentAdmin?.id;
                  return (
                    <tr key={u.id} style={{ borderBottom: '1px solid var(--cream-light)' }}>
                      <td style={{ padding: '10px 8px' }}>
                        <div style={{ fontWeight: 700, color: 'var(--black)' }}>
                          {u.fullName} {isSelf && <span className="badge badge-orange">You</span>}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{u.email}</div>
                        <div style={{ fontSize: '10.5px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>{u.id.slice(0, 12)}...</div>
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <div style={{ fontWeight: 700, textTransform: 'capitalize' }}>{u.role.replace(/_/g, ' ')}</div>
                        {u.providerCode && (
                          <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--dark-muted)' }}>{u.providerCode}</div>
                        )}
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                          <StatusBadge status={u.accountStatus} size="sm" />
                          {u.verificationStatus && <StatusBadge status={u.verificationStatus} size="sm" />}
                          {u.mustChangePassword && <span className="badge badge-attention">Temp PW Reset Req</span>}
                        </div>
                      </td>
                      <td style={{ padding: '10px 8px' }}>{formatDisplayDate(u.createdAt?.slice(0, 10))}</td>
                      <td style={{ padding: '10px 8px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                        Reports: {u.metrics?.reportsCount || 0} • Tx: {u.metrics?.transactionsCount || 0}
                      </td>
                      <td style={{ padding: '10px 8px' }}>
                        <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => setInspectedUser(u)} className="btn btn-secondary btn-sm" title="Inspect User">
                            <Eye size={13} />
                          </button>
                          <button type="button" onClick={() => openEditUser(u)} className="btn btn-secondary btn-sm" title="Edit Profile">
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRoleModalUser(u);
                              setTargetRole(u.role);
                              setRoleReason('');
                            }}
                            className="btn btn-secondary btn-sm"
                            title="Change Role"
                          >
                            <Shield size={13} />
                          </button>
                          {u.verificationStatus === 'pending_verification' && (
                            <button
                              type="button"
                              onClick={() => handleVerifyProvider(u, 'approve')}
                              className="btn btn-brand btn-sm"
                              title="Approve Provider Verification"
                            >
                              <CheckCircle2 size={13} />
                            </button>
                          )}
                          {!isSelf && u.accountStatus === 'active' && (
                            <button
                              type="button"
                              onClick={() => handleToggleAccountStatus(u, 'suspended')}
                              className="btn btn-secondary btn-sm"
                              title="Suspend Account"
                            >
                              <Ban size={13} />
                            </button>
                          )}
                          {u.accountStatus !== 'active' && (
                            <button
                              type="button"
                              onClick={() => handleToggleAccountStatus(u, 'active')}
                              className="btn btn-brand btn-sm"
                              title="Reactivate Account"
                            >
                              <CheckCircle2 size={13} />
                            </button>
                          )}
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteModalUser(u);
                                setDeleteMode('soft');
                                setDeleteReason('');
                                setDeleteConfirmText('');
                              }}
                              className="btn btn-secondary btn-sm"
                              style={{ color: '#8A2A1A' }}
                              title="Deactivate or Delete Account"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Users size={28} style={{ margin: '0 auto 8px auto' }} />
            <p style={{ margin: 0 }}>No users matched the selected filters.</p>
          </div>
        )}
      </div>

      {/* Inspect User Modal */}
      <Modal isOpen={Boolean(inspectedUser)} onClose={() => setInspectedUser(null)} title="User Account Inspection" maxWidth="540px">
        {inspectedUser && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px' }}>
            <div><strong>Full Name:</strong> {inspectedUser.fullName}</div>
            <div><strong>Email:</strong> {inspectedUser.email}</div>
            <div><strong>User UUID:</strong> <code>{inspectedUser.id}</code></div>
            <div><strong>Role:</strong> {inspectedUser.role}</div>
            <div><strong>Account Status:</strong> {inspectedUser.accountStatus}</div>
            <div><strong>Email Confirmed:</strong> {inspectedUser.emailConfirmed ? 'Yes' : 'No'}</div>
            <div><strong>Phone:</strong> {inspectedUser.phone || '—'}</div>
            <div><strong>Address:</strong> {inspectedUser.address || '—'}</div>
            <div><strong>Reports / Transactions:</strong> {inspectedUser.metrics?.reportsCount || 0} / {inspectedUser.metrics?.transactionsCount || 0}</div>
            {inspectedUser.doctorProfile && (
              <div style={{ padding: '10px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--warm-white)', border: '1px solid var(--cream-border)' }}>
                <strong>Doctor Profile:</strong> {inspectedUser.doctorProfile.doctor_code} • {inspectedUser.doctorProfile.specialization} • License: {inspectedUser.doctorProfile.license_number} ({inspectedUser.doctorProfile.verification_status})
              </div>
            )}
            {inspectedUser.diagnosticCenterProfile && (
              <div style={{ padding: '10px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--warm-white)', border: '1px solid var(--cream-border)' }}>
                <strong>Diagnostic Center:</strong> {inspectedUser.diagnosticCenterProfile.center_code} • Reg: {inspectedUser.diagnosticCenterProfile.registration_number} ({inspectedUser.diagnosticCenterProfile.verification_status})
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create User Modal */}
      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="Create Platform User" maxWidth="520px">
        <form onSubmit={handleCreateUser} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="grid-2">
            <div>
              <label htmlFor="adm-cu-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Full Name *</label>
              <input id="adm-cu-name" type="text" required className="input" value={newFullName} onChange={(e) => setNewFullName(e.target.value)} />
            </div>
            <div>
              <label htmlFor="adm-cu-email" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Email *</label>
              <input id="adm-cu-email" type="email" required className="input" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            </div>
          </div>
          <div className="grid-2">
            <div>
              <label htmlFor="adm-cu-pw" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Initial Password (min {newRole === 'admin' ? 10 : 8}, letters + numbers) *
              </label>
              <input
                id="adm-cu-pw"
                type="password"
                minLength={newRole === 'admin' ? 10 : 8}
                required
                className="input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="adm-cu-role" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Role *</label>
              <select
                id="adm-cu-role"
                className="input"
                value={newRole}
                onChange={(e) => {
                  const nextR = e.target.value;
                  setNewRole(nextR);
                  if (nextR === 'admin') {
                    setNewForcePw(true);
                  }
                }}
              >
                <option value="patient">Patient</option>
                <option value="doctor">Doctor (Approved)</option>
                <option value="diagnostic_center">Diagnostic Center (Approved)</option>
                <option value="admin">Administrator</option>
              </select>
            </div>
          </div>
          <div className="grid-2">
            <div>
              <label htmlFor="adm-cu-phone" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Phone</label>
              <input id="adm-cu-phone" type="text" className="input" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
            </div>
            <div>
              <label htmlFor="adm-cu-addr" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Address</label>
              <input id="adm-cu-addr" type="text" className="input" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} />
            </div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px' }}>
            <input type="checkbox" checked={newForcePw} onChange={(e) => setNewForcePw(e.target.checked)} />
            <span>Require password change on first login (recommended for new Admins)</span>
          </label>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" onClick={() => setIsCreateOpen(false)} className="btn btn-secondary btn-sm">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn btn-brand btn-sm">
              {isSubmitting ? <LoadingSpinner size="xs" color="#fff" /> : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal isOpen={Boolean(editingUser)} onClose={() => setEditingUser(null)} title="Edit User Profile" maxWidth="500px">
        {editingUser && (
          <form onSubmit={handleSaveUserEdit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label htmlFor="adm-eu-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Full Name *</label>
              <input id="adm-eu-name" type="text" required className="input" value={editFullName} onChange={(e) => setEditFullName(e.target.value)} />
            </div>
            <div className="grid-2">
              <div>
                <label htmlFor="adm-eu-phone" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Phone</label>
                <input id="adm-eu-phone" type="text" className="input" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
              </div>
              <div>
                <label htmlFor="adm-eu-bg" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Blood Group</label>
                <select id="adm-eu-bg" className="input" value={editBloodGroup} onChange={(e) => setEditBloodGroup(e.target.value)}>
                  <option value="">Unspecified</option>
                  {BLOOD_GROUPS.filter(Boolean).map(bg => <option key={bg} value={bg}>{bg}</option>)}
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div>
                <label htmlFor="adm-eu-addr" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Address</label>
                <input id="adm-eu-addr" type="text" className="input" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
              </div>
              <div>
                <label htmlFor="adm-eu-tz" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Timezone</label>
                <select id="adm-eu-tz" className="input" value={editTimezone} onChange={(e) => setEditTimezone(e.target.value)}>
                  <option value="UTC">UTC</option>
                  <option value="Asia/Dhaka">Asia/Dhaka</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="Europe/London">Europe/London</option>
                  <option value="Asia/Singapore">Asia/Singapore</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setEditingUser(null)} className="btn btn-secondary btn-sm">Cancel</button>
              <button type="submit" disabled={isSubmitting} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
                {isSubmitting ? <LoadingSpinner size="xs" color="#fff" /> : 'Save Profile'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Change Role Modal */}
      <Modal isOpen={Boolean(roleModalUser)} onClose={() => setRoleModalUser(null)} title="Change Account Role" maxWidth="480px">
        {roleModalUser && (
          <form onSubmit={handleChangeRole} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ fontSize: '13px' }}>
              Updating role for <strong>{roleModalUser.fullName}</strong> ({roleModalUser.email}). Last active administrator protection is enforced.
            </div>
            <div>
              <label htmlFor="adm-cr-role" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>New Role</label>
              <select id="adm-cr-role" className="input" value={targetRole} onChange={(e) => setTargetRole(e.target.value)}>
                <option value="patient">Patient</option>
                <option value="doctor">Doctor</option>
                <option value="diagnostic_center">Diagnostic Center</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <div>
              <label htmlFor="adm-cr-reason" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Audit Note</label>
              <input id="adm-cr-reason" type="text" className="input" placeholder="Administrative justification" value={roleReason} onChange={(e) => setRoleReason(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setRoleModalUser(null)} className="btn btn-secondary btn-sm">Cancel</button>
              <button type="submit" disabled={isSubmitting} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
                {isSubmitting ? <LoadingSpinner size="xs" color="#fff" /> : 'Update Role'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Account Deactivation / Controlled Deletion Modal */}
      <Modal isOpen={Boolean(deleteModalUser)} onClose={() => setDeleteModalUser(null)} title="Deactivate or Delete Account" maxWidth="520px">
        {deleteModalUser && (
          <form onSubmit={handleConfirmDelete} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', backgroundColor: '#FFF7E6', border: '1px solid #E7D19A', fontSize: '12.5px', display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px', color: '#855800' }} />
              <span>
                <strong>Safe Governance Default:</strong> Use Soft Deactivation to revoke login access while retaining clinical reports and financial payment history. Permanent deletion is irreversible and blocked if financial payment history exists.
              </span>
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <button
                type="button"
                onClick={() => setDeleteMode('soft')}
                className={`btn btn-sm ${deleteMode === 'soft' ? 'btn-brand' : 'btn-secondary'}`}
              >
                Soft Deactivate (Recommended)
              </button>
              <button
                type="button"
                onClick={() => setDeleteMode('permanent')}
                className={`btn btn-sm ${deleteMode === 'permanent' ? 'btn-brand' : 'btn-secondary'}`}
              >
                Permanent Delete
              </button>
            </div>

            <div>
              <label htmlFor="adm-del-reason" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Administrative Reason *</label>
              <input id="adm-del-reason" type="text" required className="input" placeholder="Audit note for deactivation/deletion" value={deleteReason} onChange={(e) => setDeleteReason(e.target.value)} />
            </div>

            {deleteMode === 'permanent' && (
              <div>
                <label htmlFor="adm-del-confirm" style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#8A2A1A', marginBottom: '4px' }}>
                  Type PERMANENTLY DELETE to confirm *
                </label>
                <input
                  id="adm-del-confirm"
                  type="text"
                  required
                  className="input"
                  placeholder="PERMANENTLY DELETE"
                  value={deleteConfirmText}
                  onChange={(e) => setDeleteConfirmText(e.target.value)}
                />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setDeleteModalUser(null)} className="btn btn-secondary btn-sm">Cancel</button>
              <button type="submit" disabled={isSubmitting} className="btn btn-brand btn-sm">
                {isSubmitting ? <LoadingSpinner size="xs" color="#fff" /> : deleteMode === 'permanent' ? 'Execute Permanent Deletion' : 'Deactivate Account'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
