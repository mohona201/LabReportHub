import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ShieldCheck,
  Lock,
  FileText,
  Calendar,
  Building,
  Download,
  AlertCircle,
  Clock,
  ExternalLink,
  Activity,
  CheckCircle2
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import { formatDisplayDate } from '../utils/dateUtils';
import { useApp } from '../context/AppContext';

export default function PublicSharePage() {
  const { token } = useParams();
  const { isSupabaseConfigured } = useApp();

  const [loading, setLoading] = useState(true);
  const [requiresPin, setRequiresPin] = useState(false);
  const [pin, setPin] = useState('');
  const [errorMessage, setErrorMessage] = useState(null);
  const [shareData, setShareData] = useState(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const fetchShareDetails = async (pinAttempt = '') => {
    setErrorMessage(null);
    setIsVerifying(true);

    try {
      const res = await fetch('/api/share/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, pin: pinAttempt })
      });

      const data = await res.json();

      if (res.status === 429) {
        setErrorMessage(data.error || 'Too many failed verification attempts. Access is temporarily locked.');
        setLoading(false);
        setIsVerifying(false);
        return;
      }

      if (!res.ok) {
        if (data.requiresPin) {
          setRequiresPin(true);
          setErrorMessage(data.error || 'Please enter the access PIN provided by the patient.');
        } else {
          setErrorMessage(data.error || 'This medical share link is invalid or has expired.');
        }
        setLoading(false);
        setIsVerifying(false);
        return;
      }

      if (data.requiresPin && !data.reports) {
        setRequiresPin(true);
        setShareData(data);
      } else {
        setRequiresPin(false);
        setShareData(data);
      }
    } catch (err) {
      setErrorMessage(
        'Unable to connect to verification service. The verification endpoint may be offline or misconfigured.'
      );
    } finally {
      setLoading(false);
      setIsVerifying(false);
    }
  };

  useEffect(() => {
    fetchShareDetails();
  }, [token]);

  const handlePinSubmit = (e) => {
    e.preventDefault();
    if (!pin || pin.trim().length < 4) {
      setErrorMessage('PIN must be at least 4 digits.');
      return;
    }
    fetchShareDetails(pin.trim());
  };

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--warm-white)' }}>
        <LoadingSpinner size="lg" centered label="Verifying secure medical share link..." />
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: 'var(--warm-white)', padding: '24px 16px' }}>
      <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        
        {/* Top Header */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: '16px', borderBottom: '1px solid var(--cream-border)' }}>
          <BrandLogo size="medium" clickable={false} />
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-secondary)' }}>
            <ShieldCheck size={16} color="var(--green)" />
            <span>Time-Limited Patient-Authorized Share</span>
          </div>
        </header>

        {/* Non-Diagnostic Doctor Notice */}
        <div className="disclaimer-banner" style={{ margin: 0 }}>
          <Activity size={18} color="var(--orange)" style={{ flexShrink: 0 }} />
          <span>
            <strong>Healthcare Provider Review Notice:</strong> LabReportHub organizes patient-authorized clinical records and historical laboratory metrics. It is an administrative management tool, not an automated diagnostic system. Clinical evaluations and therapeutic decisions remain the sole responsibility of the licensed medical practitioner.
          </span>
        </div>

        {/* Error / Expired State */}
        {errorMessage && !requiresPin && (
          <div className="card" style={{ padding: '36px', textAlign: 'center' }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 'var(--radius-full)',
                backgroundColor: '#FDECE8',
                color: '#8A2A1A',
                border: '1px solid #E8B4A6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto'
              }}
            >
              <AlertCircle size={26} />
            </div>
            <h2 style={{ fontSize: '20px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
              Access Unavailable
            </h2>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', maxWidth: '440px', margin: '0 auto 20px auto' }}>
              {errorMessage}
            </p>
            <Link to="/" className="btn btn-secondary btn-sm">
              Return to LabReportHub Home
            </Link>
          </div>
        )}

        {/* PIN Verification Modal / Card */}
        {requiresPin && (
          <div className="card" style={{ maxWidth: '440px', margin: '30px auto', padding: '32px', textAlign: 'center', width: '100%' }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'rgba(212, 106, 31, 0.12)',
                color: 'var(--orange-deep)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto'
              }}
            >
              <Lock size={24} />
            </div>

            <h2 style={{ fontSize: '19px', fontWeight: 800, color: 'var(--black)', marginBottom: '6px' }}>
              PIN Protected Record
            </h2>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              The patient protected this share link with a numeric security PIN.
            </p>

            {errorMessage && (
              <div
                style={{
                  padding: '8px 12px',
                  backgroundColor: '#FDECE8',
                  borderRadius: 'var(--radius-sm)',
                  color: '#8A2A1A',
                  fontSize: '12px',
                  marginBottom: '16px'
                }}
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handlePinSubmit}>
              <div className="input-group" style={{ marginBottom: '16px' }}>
                <input
                  type="password"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="Enter 4–6 digit PIN"
                  className="input-field"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  style={{ textAlign: 'center', fontSize: '18px', letterSpacing: '0.25em', padding: '12px' }}
                  autoFocus
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isVerifying}
                className="btn btn-brand"
                style={{ width: '100%', padding: '11px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}
              >
                {isVerifying ? (
                  <>
                    <LoadingSpinner size="xs" color="#fff" />
                    <span>Verifying PIN...</span>
                  </>
                ) : (
                  <span>Unlock Patient Records</span>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Verified Reports Display */}
        {shareData?.reports && shareData.reports.length > 0 && !requiresPin && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div className="card" style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'var(--cream-light)' }}>
              <div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--black)' }}>
                  Patient-Authorized Medical Records
                </div>
                <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  Prepared for: <strong>{shareData.recipientName || 'Consulting Physician'}</strong> • Access active until {formatDisplayDate(shareData.expiresAt)}
                </div>
              </div>
              <span className="badge badge-normal">Authorized Session</span>
            </div>

            {shareData.reports.map((report) => (
              <div key={report.id} className="card" style={{ padding: '24px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', borderBottom: '1px solid var(--cream-border)', paddingBottom: '12px' }}>
                  <div>
                    <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                      {report.testName}
                    </h3>
                    <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                      {report.diagnosticCenter} • {formatDisplayDate(report.testDate)}
                    </div>
                  </div>
                  {report.fileUrl && report.fileUrl !== '#' && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                      <a
                        href={report.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '6px' }}
                      >
                        <ExternalLink size={13} />
                        <span>View</span>
                      </a>
                      <a
                        href={report.downloadUrl || report.fileUrl}
                        download={`${(report.testName || 'report').replace(/[^a-zA-Z0-9._-]/g, '_')}`}
                        className="btn btn-brand btn-sm"
                        style={{ gap: '6px' }}
                      >
                        <Download size={13} />
                        <span>Download</span>
                      </a>
                    </div>
                  )}
                </div>

                {report.parameters && report.parameters.length > 0 ? (
                  <>
                    {/* Desktop View (>= 769px) */}
                    <div className="desktop-table-view table-responsive">
                      <table className="table-custom">
                        <thead>
                          <tr>
                            <th style={{ width: '35%' }}>Parameter Name</th>
                            <th style={{ width: '25%' }}>Measured Result</th>
                            <th style={{ width: '25%' }}>Reference Interval</th>
                            <th style={{ width: '15%', textAlign: 'right' }}>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {report.parameters.map((p, idx) => (
                            <tr key={idx}>
                              <td style={{ fontWeight: 700, color: 'var(--black)' }}>{p.name}</td>
                              <td style={{ fontWeight: 800, color: 'var(--black)' }}>
                                {p.result} {p.unit || ''}
                              </td>
                              <td style={{ fontSize: '12.5px', color: 'var(--graphite)' }}>{p.reference || '—'}</td>
                              <td style={{ textAlign: 'right' }}>
                                <span className="badge badge-neutral">{p.status || 'Verified'}</span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Mobile Cards View (< 769px) */}
                    <div className="mobile-cards-view">
                      {report.parameters.map((p, idx) => (
                        <div
                          key={idx}
                          style={{
                            padding: '12px 14px',
                            backgroundColor: 'var(--warm-white)',
                            border: '1px solid var(--cream-border)',
                            borderRadius: 'var(--radius-md)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontWeight: 700, color: 'var(--black)', fontSize: '13.5px' }}>
                              {p.name}
                            </span>
                            <span className="badge badge-neutral" style={{ fontSize: '10px' }}>
                              {p.status || 'Verified'}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderTop: '1px solid var(--cream-border)', paddingTop: '6px' }}>
                            <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--black)' }}>
                              {p.result} {p.unit || ''}
                            </div>
                            <div style={{ fontSize: '11.5px', color: 'var(--dark-muted)' }}>
                              Ref: {p.reference || '—'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <p style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                    No discrete parameter values logged for this report.
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
        {/* Empty Verified Share State */}
        {shareData && (!shareData.reports || shareData.reports.length === 0) && !requiresPin && !errorMessage && (
          <div className="card" style={{ padding: '32px', textAlign: 'center' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--black)', marginBottom: '6px' }}>
              No Shared Reports Available
            </h2>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
              This share link is valid, but none of its linked reports are currently present.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
