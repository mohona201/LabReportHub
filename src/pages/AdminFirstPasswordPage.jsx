import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { KeyRound, ShieldAlert, Eye, EyeOff, CheckCircle2, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';
import adminService from '../services/adminService';
import { getSupabase } from '../services/supabaseClient';
import LoadingSpinner from '../components/animations/LoadingSpinner';

export default function AdminFirstPasswordPage() {
  const navigate = useNavigate();
  const { user, session, setSession, setUser, loadUserData, logout, showToast } = useApp();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  if (user && user.role !== 'admin') {
    return <Navigate to="/" replace />;
  }
  if (user?.role === 'admin' && !user?.mustChangePassword) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setErrorMessage('Complete all password fields to unlock administrator access.');
      return;
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setErrorMessage('New administrator password must be at least 8 characters and include both letters and numbers.');
      return;
    }
    if (newPassword === currentPassword) {
      setErrorMessage('New password must be different from your temporary password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await adminService.completeFirstPasswordChange({
        currentPassword,
        newPassword
      });

      const supabase = getSupabase();
      if (supabase && result?.session?.access_token && result?.session?.refresh_token) {
        await supabase.auth.setSession({
          access_token: result.session.access_token,
          refresh_token: result.session.refresh_token
        });
        setSession(result.session);
      }

      if (loadUserData && (result?.session?.user?.id || session?.user?.id || user?.id)) {
        const uid = result?.session?.user?.id || session?.user?.id || user?.id;
        const email = result?.session?.user?.email || session?.user?.email || user?.email || '';
        await loadUserData(uid, email, result?.session?.user?.user_metadata || {}, { must_change_password: false });
      } else {
        setUser(prev => (prev ? { ...prev, mustChangePassword: false } : prev));
      }

      showToast('Administrator password updated cleanly. Full admin governance access is now unlocked.', 'success', 5000);
      navigate('/admin/dashboard', { replace: true });
    } catch (err) {
      setErrorMessage(err.message || 'Could not update administrator password.');
      showToast(err.message || 'Password rotation failed.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: '560px', margin: '24px auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        className="card"
        style={{
          padding: '24px',
          border: '1px solid #E7D19A',
          backgroundColor: '#FFF9EC'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              backgroundColor: '#FFFFFF',
              border: '1px solid #E7D19A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#855800',
              flexShrink: 0
            }}
          >
            <ShieldAlert size={22} />
          </div>
          <div>
            <h1 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Mandatory Administrator Password Change
            </h1>
            <p style={{ fontSize: '13px', color: '#6E4A00', lineHeight: 1.5, margin: '6px 0 0 0' }}>
              Your account (<strong>{user?.email || 'Administrator'}</strong>) is protected by a temporary first-login lock. Replace the temporary password with a strong permanent credential (8+ characters, letters and numbers) to unlock the Admin Dashboard and platform management tools.
            </p>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: '24px' }}>
        {errorMessage && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: '#FDECE8',
              border: '1px solid #E8B4A6',
              color: '#8A2A1A',
              fontSize: '13px',
              marginBottom: '16px'
            }}
          >
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label htmlFor="admin-cur-pw" style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>
              Current Temporary Password *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="admin-cur-pw"
                type={showCurrent ? 'text' : 'password'}
                required
                className="input"
                style={{ paddingRight: '40px' }}
                placeholder="Enter temporary password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowCurrent(v => !v)}
                aria-label="Toggle temporary password visibility"
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)'
                }}
              >
                {showCurrent ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="admin-new-pw" style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>
              New Strong Administrator Password *
            </label>
            <div style={{ position: 'relative' }}>
              <input
                id="admin-new-pw"
                type={showNew ? 'text' : 'password'}
                required
                minLength={8}
                className="input"
                style={{ paddingRight: '40px' }}
                placeholder="Min 8 chars with letters and numbers"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowNew(v => !v)}
                aria-label="Toggle new password visibility"
                style={{
                  position: 'absolute',
                  right: '10px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)'
                }}
              >
                {showNew ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="admin-confirm-pw" style={{ display: 'block', fontSize: '12.5px', fontWeight: 700, marginBottom: '4px' }}>
              Confirm New Password *
            </label>
            <input
              id="admin-confirm-pw"
              type={showNew ? 'text' : 'password'}
              required
              minLength={8}
              className="input"
              placeholder="Re-enter new strong password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginTop: '6px' }}>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="btn btn-secondary btn-sm"
              style={{ gap: '6px' }}
            >
              <LogOut size={14} />
              <span>Sign Out</span>
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-brand"
              style={{ gap: '8px', minHeight: '42px' }}
            >
              {isSubmitting ? <LoadingSpinner size="xs" color="#fff" /> : <CheckCircle2 size={16} />}
              <span>{isSubmitting ? 'Updating & Unlocking...' : 'Set Permanent Password & Unlock Admin'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
