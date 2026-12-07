import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Shield,
  Bell,
  Database,
  Lock,
  LogOut,
  Trash2,
  Key,
  CheckCircle2,
  Download,
  AlertTriangle,
  Smartphone,
  Info
} from 'lucide-react';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import { useApp } from '../context/AppContext';
import authService from '../services/authService';
import { exportUserDataToJson, exportUserReportsToCsv } from '../utils/dataExport';

export default function SettingsPage() {
  const navigate = useNavigate();
  const { showToast, logout, user, reports, vaccines, reminders, isSupabaseConfigured, session } = useApp();
  const role = user?.role || 'patient';
  const prefsStorageKey = `labreporthub_prefs_${user?.id || 'guest'}`;

  // Notification Toggles (persisted per user in browser storage)
  const [uploadNotifs, setUploadNotifs] = useState(true);
  const [comparisonReminders, setComparisonReminders] = useState(true);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(prefsStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.uploadNotifs === 'boolean') setUploadNotifs(parsed.uploadNotifs);
        if (typeof parsed.comparisonReminders === 'boolean') setComparisonReminders(parsed.comparisonReminders);
      }
    } catch {
      // Ignore storage read errors
    }
  }, [prefsStorageKey]);

  // Password Modal
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  // Account Deletion Modal
  const [deleteAccountModalOpen, setDeleteAccountModalOpen] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  const handleToggle = (key, setter, currentValue, label) => {
    const nextValue = !currentValue;
    setter(nextValue);
    try {
      const currentSaved = JSON.parse(window.localStorage.getItem(prefsStorageKey) || '{}');
      window.localStorage.setItem(prefsStorageKey, JSON.stringify({ ...currentSaved, [key]: nextValue }));
    } catch {
      // Ignore storage write errors
    }
    showToast(`${label} ${nextValue ? 'enabled' : 'disabled'}.`, 'info');
  };

  const minPasswordLen = role === 'admin' ? 10 : 8;

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast('Please enter your current password to confirm this change.', 'warning');
      return;
    }
    if (!newPassword || newPassword.length < minPasswordLen) {
      showToast(`Password must be at least ${minPasswordLen} characters.`, 'warning');
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    if (!isSupabaseConfigured || !user?.email) {
      showToast('Password management requires connected Supabase authentication.', 'warning');
      return;
    }

    setIsUpdatingPassword(true);

    try {
      await authService.signIn({ email: user.email, password: currentPassword });
      await authService.updatePassword(newPassword);
      setPasswordModalOpen(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated securely with Supabase Auth.', 'success');
    } catch (err) {
      showToast('Failed to update password: ' + err.message, 'error');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleExportJson = () => {
    try {
      const filename = exportUserDataToJson({ user, reports, vaccines, reminders });
      showToast(`Health archive downloaded as "${filename}".`, 'success');
    } catch (err) {
      showToast('JSON Export failed: ' + err.message, 'error');
    }
  };

  const handleExportCsv = () => {
    try {
      const filename = exportUserReportsToCsv(reports);
      showToast(`Reports spreadsheet downloaded as "${filename}".`, 'success');
    } catch (err) {
      showToast('CSV Export failed: ' + err.message, 'error');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmationText !== 'DELETE') {
      showToast('Please type DELETE to confirm permanent account removal.', 'warning');
      return;
    }

    setIsDeletingAccount(true);

    try {
      if (isSupabaseConfigured && session?.access_token) {
        const res = await fetch('/api/user/delete-account', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`
          }
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || 'Server rejected account deletion.');
        }
      }

      setDeleteAccountModalOpen(false);
      await logout();
      showToast('Account, reports, and private storage permanently erased.', 'info');
      navigate('/');
    } catch (err) {
      showToast('Deletion failed: ' + err.message, 'error');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
          Account & Privacy Settings
        </h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
          Manage authentication security, alert preferences, and data governance.
        </p>
      </div>

      {/* Main Settings Card */}
      <div className="card" style={{ padding: '24px' }}>
        
        {/* Section 1: Security & Authentication */}
        <div style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Shield size={16} color="var(--orange)" />
            <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Authentication & Security
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', backgroundColor: 'var(--warm-white)', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)' }}>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--black)' }}>
                  Account Password
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Managed via Supabase Auth
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(true)}
                className="btn btn-secondary btn-sm"
              >
                Change Password
              </button>
            </div>
          </div>
        </div>

        {/* Section 2: Notifications */}
        <div style={{ marginBottom: '24px', borderTop: '1px solid var(--cream-border)', paddingTop: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Bell size={16} color="var(--orange)" />
            <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Notification Preferences
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', backgroundColor: 'var(--warm-white)', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--black)' }}>
                  Report Verification Alerts
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  In-app notifications when new test reports are saved
                </div>
              </div>
              <input
                type="checkbox"
                checked={uploadNotifs}
                onChange={() => handleToggle('uploadNotifs', setUploadNotifs, uploadNotifs, 'Upload notifications')}
                style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: 'var(--orange)' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', backgroundColor: 'var(--warm-white)', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)' }}>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--black)' }}>
                  Repeat Test & Booster Reminders
                </div>
                <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                  In-app notifications when scheduled follow-ups are approaching
                </div>
              </div>
              <input
                type="checkbox"
                checked={comparisonReminders}
                onChange={() => handleToggle('comparisonReminders', setComparisonReminders, comparisonReminders, 'Reminder notifications')}
                style={{ width: '18px', height: '18px', cursor: 'pointer', accentColor: 'var(--orange)' }}
              />
            </div>
          </div>
        </div>

        {/* Section 3: Data Export & Portability */}
        {role === 'patient' && (
        <div style={{ marginBottom: '24px', borderTop: '1px solid var(--cream-border)', paddingTop: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <Database size={16} color="var(--orange)" />
            <h2 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Data Export & Portability
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', backgroundColor: 'var(--warm-white)', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--black)' }}>
                  Export Health Vault (JSON Archive)
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Download a machine-readable JSON archive of your personal reports, test parameters, vaccines, and reminders.
                </div>
              </div>
              <button
                type="button"
                onClick={handleExportJson}
                className="btn btn-secondary btn-sm"
                style={{ gap: '6px' }}
              >
                <Download size={14} />
                <span>Export JSON</span>
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', backgroundColor: 'var(--warm-white)', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--black)' }}>
                  Export Test Reports (CSV Spreadsheet)
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Download a flat CSV file of all medical test parameters and values for spreadsheet review.
                </div>
              </div>
              <button
                type="button"
                onClick={handleExportCsv}
                className="btn btn-secondary btn-sm"
                style={{ gap: '6px' }}
              >
                <Download size={14} />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        </div>
        )}

        {/* Section 4: Danger Zone / Account Deletion */}
        <div style={{ borderTop: '1px solid var(--cream-border)', paddingTop: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
            <AlertTriangle size={16} color="#C97A7A" />
            <h2 style={{ fontSize: '15px', fontWeight: 700, color: '#8A2A1A', margin: 0 }}>
              Danger Zone
            </h2>
          </div>

          <div
            style={{
              padding: '16px 20px',
              backgroundColor: '#FFF7F5',
              border: '1px solid #F5D5CE',
              borderRadius: 'var(--radius-md)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#8A2A1A' }}>
                {role === 'admin'
                  ? 'Administrator Account Protection'
                  : role === 'doctor' || role === 'diagnostic_center'
                    ? 'Permanently Delete Provider Account'
                    : 'Permanently Delete Patient Account'}
              </div>
              <div style={{ fontSize: '12px', color: '#6A2A1A', marginTop: '2px', maxWidth: '560px' }}>
                {role === 'admin'
                  ? 'Administrator accounts cannot be self-deleted from profile settings to preserve platform audit governance.'
                  : role === 'doctor' || role === 'diagnostic_center'
                    ? 'Irreversible removal of your account profile. Accounts linked to immutable diagnostic billing ledgers must be soft-deactivated by an administrator.'
                    : 'Irreversible. Wipes all medical reports, vaccine history, active doctor share links, and private storage objects.'}
              </div>
            </div>

            {role !== 'admin' ? (
              <button
                type="button"
                onClick={() => setDeleteAccountModalOpen(true)}
                className="btn btn-sm"
                style={{ backgroundColor: '#B83220', color: '#FFFFFF', border: 'none', gap: '6px' }}
              >
                <Trash2 size={14} />
                <span>Delete Account</span>
              </button>
            ) : (
              <span className="badge badge-attention" style={{ fontSize: '11.5px' }}>
                Protected Role
              </span>
            )}
          </div>
        </div>

      </div>

      {/* CHANGE PASSWORD MODAL */}
      <Modal
        isOpen={passwordModalOpen}
        onClose={() => setPasswordModalOpen(false)}
        title="Update Account Password"
        maxWidth="460px"
      >
        <form onSubmit={handleChangePassword}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="current-pw">Current Password</label>
              <input
                id="current-pw"
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
                className="input-field"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="new-pw">New Password (Min {minPasswordLen} characters)</label>
              <input
                id="new-pw"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                required
                className="input-field"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="confirm-pw">Confirm New Password</label>
              <input
                id="confirm-pw"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                required
                className="input-field"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setPasswordModalOpen(false)}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdatingPassword}
                className="btn btn-brand btn-sm"
                style={{ gap: '6px' }}
              >
                {isUpdatingPassword ? (
                  <>
                    <LoadingSpinner size="xs" color="#fff" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Save Password</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* DELETE ACCOUNT CONFIRMATION MODAL */}
      <Modal
        isOpen={deleteAccountModalOpen}
        onClose={() => setDeleteAccountModalOpen(false)}
        title="Confirm Permanent Account Deletion"
        maxWidth="480px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={{ fontSize: '13px', color: '#8A2A1A', margin: 0, lineHeight: 1.5 }}>
            This action is permanent and cannot be undone. All your uploaded medical reports, discrete laboratory test results, immunization logs, active doctor share links, and private file attachments will be permanently purged.
          </p>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="confirm-del-input">
              Type <strong>DELETE</strong> to confirm:
            </label>
            <input
              id="confirm-del-input"
              type="text"
              className="input-field"
              value={deleteConfirmationText}
              onChange={(e) => setDeleteConfirmationText(e.target.value)}
              placeholder="DELETE"
              style={{ fontWeight: 700 }}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
            <button
              type="button"
              onClick={() => setDeleteAccountModalOpen(false)}
              className="btn btn-secondary btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeletingAccount || deleteConfirmationText !== 'DELETE'}
              onClick={handleDeleteAccount}
              className="btn btn-sm"
              style={{
                backgroundColor: deleteConfirmationText === 'DELETE' ? '#B83220' : '#CCCCCC',
                color: '#FFFFFF',
                border: 'none',
                cursor: deleteConfirmationText === 'DELETE' ? 'pointer' : 'not-allowed',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              {isDeletingAccount ? (
                <>
                  <LoadingSpinner size="xs" color="#fff" />
                  <span>Erasing Data...</span>
                </>
              ) : (
                <span>Permanently Delete Account</span>
              )}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
