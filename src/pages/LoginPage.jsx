import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Eye,
  EyeOff,
  ShieldCheck,
  FileText,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Mail,
  RefreshCw
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import { useApp } from '../context/AppContext';
import authService from '../services/authService';
import profileService from '../services/profileService';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast, setIsAuthenticated, isSupabaseConfigured } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isResending, setIsResending] = useState(false);

  const isEmailUnconfirmed = errorMessage && errorMessage.toLowerCase().includes('email not confirmed');

  const handleResendConfirmation = async () => {
    if (!email.trim()) {
      showToast('Please enter your registered email address first.', 'warning');
      return;
    }
    setIsResending(true);
    try {
      await authService.resendConfirmation(email.trim());
      showToast('Verification email resent. Please check your inbox.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to resend confirmation email.', 'error');
    } finally {
      setIsResending(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      showToast('Please enter your email and password.', 'warning');
      return;
    }

    if (!isSupabaseConfigured) {
      setErrorMessage(
        'Supabase cloud backend is not yet configured. Connecting your Supabase project credentials is required to authenticate live accounts.'
      );
      showToast('Supabase backend configuration required.', 'warning');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    const previousSessionMode =
      typeof window !== 'undefined' ? window.localStorage.getItem('labreporthub_session_mode') : null;
    const restoreSessionMode = () => {
      if (typeof window === 'undefined') return;
      if (previousSessionMode === null) {
        window.localStorage.removeItem('labreporthub_session_mode');
      } else {
        window.localStorage.setItem('labreporthub_session_mode', previousSessionMode);
      }
    };

    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('labreporthub_session_mode', rememberMe ? 'local' : 'session');
      }
      const authResult = await authService.signIn({ email: email.trim(), password });

      let role = 'patient';
      let mustChangePassword = Boolean(authResult?.user?.app_metadata?.must_change_password);
      let accountStatus = 'active';
      if (authResult?.user?.id) {
        let prof = await profileService.getProfile(authResult.user.id);
        if (!prof) {
          prof = await profileService.ensureProfileExists(authResult.user.id, {
            email: authResult.user.email,
            full_name: authResult.user.user_metadata?.full_name,
            username: authResult.user.user_metadata?.username
          });
        }
        role = prof?.role || 'patient';
        accountStatus = prof?.account_status || 'active';
        mustChangePassword = mustChangePassword || Boolean(prof?.must_change_password);
      }

      if (accountStatus !== 'active') {
        restoreSessionMode();
        await authService.signOut().catch(() => { });
        setIsAuthenticated(false);
        setErrorMessage(`Your account is currently ${accountStatus}. Please contact an administrator.`);
        showToast('Account access restricted.', 'error');
        return;
      }

      setIsAuthenticated(true);
      showToast('Signed in successfully to LabReportHub.', 'success');

      const requestedPath = location.state?.from?.pathname;
      if (role === 'doctor') {
        const safeDocRedirect = requestedPath && requestedPath.startsWith('/doctor') ? requestedPath : '/doctor/dashboard';
        navigate(safeDocRedirect);
      } else if (role === 'diagnostic_center') {
        const safeDcRedirect = requestedPath && requestedPath.startsWith('/diagnostic-center') ? requestedPath : '/diagnostic-center/dashboard';
        navigate(safeDcRedirect);
      } else if (role === 'admin') {
        if (mustChangePassword) {
          navigate('/admin/change-password');
        } else {
          const safeAdminRedirect =
            requestedPath && requestedPath.startsWith('/admin') && requestedPath !== '/admin/change-password'
              ? requestedPath
              : '/admin/dashboard';
          navigate(safeAdminRedirect);
        }
      } else {
        const safePatientRedirect =
          requestedPath &&
            !requestedPath.startsWith('/doctor') &&
            !requestedPath.startsWith('/diagnostic-center') &&
            !requestedPath.startsWith('/admin')
            ? requestedPath
            : '/dashboard';
        navigate(safePatientRedirect);
      }
    } catch (err) {
      restoreSessionMode();
      setErrorMessage(err.message || 'Authentication failed. Please check your email and password.');
      showToast(err.message || 'Login failed', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: 'var(--warm-white)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        boxSizing: 'border-box'
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="card auth-split-card"
        style={{
          maxWidth: '1080px',
          width: '100%'
        }}
      >
        {/* Left Side Brand Panel */}
        <div className="auth-brand-panel">
          <div>
            <div style={{ marginBottom: '36px' }}>
              <BrandLogo size="large" theme="dark" to="/" />
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                backgroundColor: 'rgba(212, 106, 31, 0.15)',
                borderRadius: 'var(--radius-full)',
                border: '1px solid rgba(212, 106, 31, 0.35)',
                marginBottom: '18px'
              }}
            >
              <ShieldCheck size={14} color="var(--orange)" />
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#F6E5D5', letterSpacing: '0.03em' }}>
                PATIENT RECORDS VAULT
              </span>
            </div>

            <h2
              style={{
                fontSize: '25px',
                fontWeight: 800,
                color: '#FFFFFF',
                lineHeight: 1.25,
                letterSpacing: '-0.02em',
                marginBottom: '14px'
              }}
            >
              Organized medical records. <br />
              Zero diagnostic confusion.
            </h2>

            <p style={{ fontSize: '13.5px', color: '#B3B3B3', lineHeight: 1.55 }}>
              Centralize lab reports from multiple clinical diagnostic centers, compare parameter trends chronologically, and share time-limited records with your physician.
            </p>

            <div style={{ marginTop: '28px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CheckCircle2 size={16} color="var(--orange)" />
                <span style={{ fontSize: '12.5px', color: '#ECEAE5' }}>
                  Multi-lab document repository (PDF / JPG / PNG)
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CheckCircle2 size={16} color="var(--orange)" />
                <span style={{ fontSize: '12.5px', color: '#ECEAE5' }}>
                  Longitudinal parameter comparison
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <CheckCircle2 size={16} color="var(--orange)" />
                <span style={{ fontSize: '12.5px', color: '#ECEAE5' }}>
                  Patient-controlled, expiring doctor share links
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              padding: '12px 14px',
              backgroundColor: '#1E1E1E',
              borderRadius: 'var(--radius-md)',
              border: '1px solid #2B2B2B',
              marginTop: '24px'
            }}
          >
            <div style={{ fontSize: '11px', color: '#9E9E9E', lineHeight: 1.45 }}>
              <strong>Clinical Notice:</strong> LabReportHub is a record management and visualization platform. It does not generate medical diagnoses or treatment recommendations.
            </div>
          </div>
        </div>

        {/* Right Side Login Form */}
        <div className="auth-form-panel">
          {/* Mobile & Tablet Brand Mark */}
          <div style={{ marginBottom: '16px' }} className="auth-mobile-logo">
            <BrandLogo size="medium" to="/" />
          </div>

          <div style={{ marginBottom: '24px' }}>
            <h1
              style={{
                fontSize: '24px',
                fontWeight: 800,
                color: 'var(--black)',
                letterSpacing: '-0.025em',
                margin: 0
              }}
            >
              Sign In to Your Vault
            </h1>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              Enter your credentials to access your protected medical reports.
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div
              style={{
                padding: '12px 14px',
                backgroundColor: 'var(--yellow-soft)',
                border: '1px solid var(--yellow-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--yellow-dark)',
                fontSize: '12.5px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                marginBottom: '18px',
                lineHeight: 1.45
              }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Backend Setup Pending:</strong> Supabase cloud authentication credentials have not been configured yet. Supply credentials to enable live account sign in.
              </div>
            </div>
          )}

          <AnimatePresence>
            {errorMessage && (
              <motion.div
                initial={{ opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -6, height: 0 }}
                transition={{ duration: 0.2 }}
                style={{
                  padding: '12px 14px',
                  backgroundColor: '#FDECE8',
                  border: '1px solid #E8B4A6',
                  borderRadius: 'var(--radius-md)',
                  color: '#8A2A1A',
                  fontSize: '12.5px',
                  marginBottom: '18px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={16} style={{ flexShrink: 0 }} />
                  <span>{errorMessage}</span>
                </div>
                {isEmailUnconfirmed && (
                  <div style={{ marginTop: '10px', paddingTop: '8px', borderTop: '1px solid rgba(138, 42, 26, 0.2)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '11.5px', color: '#8A2A1A' }}>
                      Didn't receive the verification email?
                    </span>
                    <button
                      type="button"
                      onClick={handleResendConfirmation}
                      disabled={isResending}
                      className="btn btn-sm"
                      style={{
                        backgroundColor: '#8A2A1A',
                        color: '#FFFFFF',
                        border: 'none',
                        fontSize: '11px',
                        padding: '4px 10px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <RefreshCw size={12} className={isResending ? 'spin' : ''} />
                      <span>{isResending ? 'Resending...' : 'Resend Email'}</span>
                    </button>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleLogin}>
            {/* Email Field */}
            <div className="input-group">
              <label className="input-label" htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder="name@example.com"
                className="input-field form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {/* Password Field */}
            <div className="input-group">
              <div className="input-label" style={{ display: 'flex', justifyContent: 'space-between' }}>
                <label htmlFor="login-password">Password</label>
                <Link
                  to="/forgot-password"
                  style={{
                    fontSize: '12px',
                    color: 'var(--orange)',
                    fontWeight: 600
                  }}
                >
                  Forgot Password?
                </Link>
              </div>
              <div style={{ position: 'relative' }}>
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  placeholder="Enter your account password"
                  className="input-field form-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  style={{ paddingRight: '42px' }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label="Toggle password visibility"
                  style={{
                    position: 'absolute',
                    right: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'var(--text-muted)',
                    padding: '4px'
                  }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            {/* Remember Me */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '22px'
              }}
            >
              <input
                type="checkbox"
                id="rememberMe"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                style={{
                  width: '16px',
                  height: '16px',
                  accentColor: 'var(--orange)',
                  cursor: 'pointer'
                }}
              />
              <label
                htmlFor="rememberMe"
                style={{ fontSize: '13px', color: 'var(--graphite)', cursor: 'pointer' }}
              >
                Remember this device
              </label>
            </div>

            {/* Submit Button */}
            <motion.button
              type="submit"
              disabled={isSubmitting}
              whileHover={isSubmitting ? {} : { y: -1.5 }}
              whileTap={isSubmitting ? {} : { scale: 0.98 }}
              className="btn btn-brand btn-lg"
              style={{ width: '100%', gap: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" color="#FFFFFF" trackColor="rgba(255, 255, 255, 0.25)" />
                  <span>Authenticating Vault...</span>
                </>
              ) : (
                <>
                  <span>Sign In to Records Vault</span>
                  <ArrowRight size={16} />
                </>
              )}
            </motion.button>
          </form>

          {/* Sign Up Redirect */}
          <div style={{ textAlign: 'center', marginTop: '24px' }}>
            <span style={{ fontSize: '13px', color: 'var(--dark-muted)' }}>
              Don't have a patient account yet?{' '}
            </span>
            <Link
              to="/signup"
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: 'var(--orange)'
              }}
            >
              Create Account
            </Link>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
