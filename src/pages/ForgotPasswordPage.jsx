import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, ArrowLeft, CheckCircle2, ShieldCheck, AlertCircle } from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import { useApp } from '../context/AppContext';
import authService from '../services/authService';

export default function ForgotPasswordPage() {
  const { showToast, isSupabaseConfigured } = useApp();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) {
      showToast('Please enter your email address.', 'warning');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      if (isSupabaseConfigured) {
        await authService.resetPassword(email);
      } else {
        // Simulated latency in demo mode
        await new Promise(resolve => setTimeout(resolve, 800));
      }

      setSubmitted(true);
      showToast('Password recovery instructions sent to your email.', 'success');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to send password recovery email.');
      showToast(err.message || 'Error sending recovery email.', 'error');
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
        padding: '24px',
        boxSizing: 'border-box'
      }}
    >
      <div
        className="card"
        style={{
          maxWidth: '480px',
          width: '100%',
          padding: '36px',
          boxShadow: 'var(--shadow-floating)',
          border: '1px solid var(--cream-border)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '24px' }}>
          <BrandLogo size="medium" to="/" />
        </div>

        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <h1 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.02em', margin: 0 }}>
            Reset Password
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '6px' }}>
            Enter the email address registered with your LabReportHub patient vault.
          </p>
        </div>

        {errorMessage && (
          <div
            style={{
              padding: '10px 14px',
              backgroundColor: '#FDECE8',
              border: '1px solid #E8B4A6',
              borderRadius: 'var(--radius-md)',
              color: '#8A2A1A',
              fontSize: '12.5px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '18px'
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        {submitted ? (
          <div style={{ textAlign: 'center', padding: '16px 0' }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--green-soft)',
                color: 'var(--green-dark)',
                border: '1px solid var(--green-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto'
              }}
            >
              <CheckCircle2 size={26} />
            </div>
            <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', marginBottom: '8px' }}>
              Check your inbox
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '24px' }}>
              If an account matches <strong>{email}</strong>, a secure password reset link has been dispatched.
            </p>
            <Link to="/login" className="btn btn-primary btn-sm" style={{ width: '100%' }}>
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className="input-group">
              <label className="input-label" htmlFor="reset-email">
                Email Address
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="reset-email"
                  type="email"
                  required
                  placeholder="patient@example.com"
                  className="input-field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  style={{ paddingLeft: '38px' }}
                />
                <Mail
                  size={16}
                  color="var(--text-muted)"
                  style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="btn btn-brand"
              style={{ width: '100%', marginTop: '8px', padding: '11px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="xs" color="#fff" />
                  <span>Sending Link...</span>
                </>
              ) : (
                <span>Send Recovery Link</span>
              )}
            </button>

            <div style={{ textAlign: 'center', marginTop: '20px' }}>
              <Link
                to="/login"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: 'var(--text-secondary)'
                }}
              >
                <ArrowLeft size={14} />
                <span>Return to Login</span>
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

