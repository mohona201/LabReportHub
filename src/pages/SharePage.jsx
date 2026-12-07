import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Share2,
  CheckSquare,
  Square,
  Lock,
  Mail,
  UserCheck,
  ShieldCheck,
  CheckCircle2,
  Copy,
  Clock,
  ArrowRight,
  Info,
  Trash2,
  ExternalLink,
  Key,
  AlertTriangle,
  Plus
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import shareService from '../services/shareService';
import { formatDisplayDate } from '../utils/dateUtils';

export default function SharePage() {
  const navigate = useNavigate();
  const { reports, showToast, isSupabaseConfigured, session } = useApp();

  const [selectedReportIds, setSelectedReportIds] = useState([]);
  const [recipientName, setRecipientName] = useState('');
  const [expiryDays, setExpiryDays] = useState('7');
  const [pin, setPin] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Active Share Links
  const [activeLinks, setActiveLinks] = useState([]);
  const [revokingId, setRevokingId] = useState(null);
  const [shareSuccess, setShareSuccess] = useState(false);
  const [shareResultModal, setShareResultModal] = useState(false);
  const [generatedLinkData, setGeneratedLinkData] = useState(null);

  // Load existing links
  const loadLinks = async () => {
    if (isSupabaseConfigured && session?.user) {
      try {
        const links = await shareService.listShareLinks(session.user.id);
        setActiveLinks((links || []).filter(l => !l.isRevoked && !l.isExpired));
      } catch (err) {
        if (import.meta.env.DEV) console.warn('Error loading share links:', err.message);
      }
    }
  };

  useEffect(() => {
    loadLinks();
  }, [isSupabaseConfigured, session]);

  const toggleSelectReport = (id) => {
    setSelectedReportIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleShareSubmit = async (e) => {
    e.preventDefault();
    if (selectedReportIds.length === 0) {
      showToast('Please select at least one report to share.', 'warning');
      return;
    }

    if (pin && !/^\d{4,6}$/.test(pin.trim())) {
      showToast('PIN must be a 4 to 6 digit numeric code.', 'warning');
      return;
    }

    if (!isSupabaseConfigured || !session?.user) {
      showToast('Supabase backend configuration is required to create secure share links.', 'warning');
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await shareService.createShareLink(session.user.id, {
        reportIds: selectedReportIds,
        recipientName: recipientName.trim() || 'Healthcare Provider',
        expiryDays,
        pin: pin.trim()
      });
      setGeneratedLinkData(result);
      await loadLinks();
      setShareSuccess(true);
      setShareResultModal(true);
      showToast(`Temporary viewing link created for ${recipientName || 'Doctor'}.`, 'success');
    } catch (err) {
      showToast('Failed to create share link: ' + err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevoke = async (linkId) => {
    if (revokingId === linkId) return;
    setRevokingId(linkId);
    try {
      if (isSupabaseConfigured && session?.user) {
        await shareService.revokeShareLink(linkId);
        await loadLinks();
      } else {
        setActiveLinks(prev => prev.filter(l => l.id !== linkId));
      }
      showToast('Share link revoked immediately. Doctor access terminated.', 'info');
    } catch (err) {
      showToast('Failed to revoke link: ' + err.message, 'error');
    } finally {
      setRevokingId(null);
    }
  };

  const handleCopyLink = async () => {
    if (!generatedLinkData?.shareUrl) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(generatedLinkData.shareUrl);
        showToast('Secure temporary viewing link copied to clipboard.', 'success');
      } else {
        showToast('Clipboard API unavailable in this context. Copy URL manually from the box.', 'warning');
      }
    } catch {
      showToast('Clipboard write blocked by browser. Copy URL manually.', 'warning');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
          Doctor & Specialist Sharing
        </h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
          Grant secure, time-limited, read-only access for healthcare providers.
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
            gap: '8px'
          }}
        >
          <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong>Backend Configuration Required:</strong> Generating cryptographically hashed, PIN-protected doctor links requires connecting Supabase credentials (<code style={{ backgroundColor: 'rgba(0,0,0,0.06)', padding: '1px 4px', borderRadius: '3px' }}>VITE_SUPABASE_URL</code> and <code style={{ backgroundColor: 'rgba(0,0,0,0.06)', padding: '1px 4px', borderRadius: '3px' }}>VITE_SUPABASE_ANON_KEY</code>).
          </div>
        </div>
      )}

      {/* Security Note Banner */}
      <div className="disclaimer-banner" style={{ margin: 0 }}>
        <ShieldCheck size={16} color="var(--green)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Patient Data Isolation:</strong> Doctor access is restricted strictly to the reports selected below. Your broader medical records, personal vitals, and profile history remain completely private.
        </span>
      </div>

      {reports.length === 0 ? (
        <div className="card" style={{ padding: '48px 24px', textAlign: 'center' }}>
          <Share2 size={36} color="var(--orange)" style={{ margin: '0 auto 12px auto' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
            No Reports Available to Share
          </h2>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', maxWidth: '440px', margin: '0 auto 20px auto', lineHeight: 1.55 }}>
            You haven't uploaded any diagnostic reports yet. Add your lab reports first before creating temporary doctor share links.
          </p>
          <Link to="/upload" className="btn btn-primary" style={{ gap: '6px', margin: '0 auto' }}>
            <Plus size={16} />
            <span>Upload a Report</span>
          </Link>
        </div>
      ) : (
        /* Main Sharing Card Form */
        <form onSubmit={handleShareSubmit} className="card grid-2-col-responsive" style={{ padding: 'clamp(16px, 3vw, 24px)', gap: '24px' }}>
          {/* Left Column: Select Reports to Share */}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                1. Select Reports to Share
              </h3>
              <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                {selectedReportIds.length} selected
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '340px', overflowY: 'auto' }}>
              {reports.map((report) => {
                const isSelected = selectedReportIds.includes(report.id);
                return (
                  <div
                    key={report.id}
                    onClick={() => toggleSelectReport(report.id)}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 'var(--radius-md)',
                      border: `1.5px solid ${isSelected ? 'var(--orange)' : 'var(--cream-border)'}`,
                      backgroundColor: isSelected ? 'var(--cream-light)' : 'var(--white)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{ color: isSelected ? 'var(--orange)' : 'var(--dark-muted)' }}>
                        {isSelected ? <CheckSquare size={18} /> : <Square size={18} />}
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: 'var(--black)' }}>
                          {report.testName}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {formatDisplayDate(report.isoDate || report.date)} • {report.diagnosticCenter}
                        </div>
                      </div>
                    </div>
                    <span className="badge badge-neutral" style={{ fontSize: '10px' }}>
                      {(report.parameters || []).length} params
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Sharing Options & Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', marginBottom: '14px', marginTop: 0 }}>
                2. Access Controls & Security
              </h3>

              {/* Recipient Doctor Name */}
              <div className="input-group">
                <label className="input-label" htmlFor="share-doctor-name">
                  Recipient / Physician Name (Optional)
                </label>
                <input
                  id="share-doctor-name"
                  type="text"
                  placeholder="e.g. Dr. Jane Smith"
                  className="input-field"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                />
              </div>

              {/* Expiration Dropdown */}
              <div className="input-group">
                <label className="input-label" htmlFor="share-expiry">
                  Link Expiration Window
                </label>
                <select
                  id="share-expiry"
                  className="select-field"
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(e.target.value)}
                >
                  <option value="1">24 Hours (Immediate consultation)</option>
                  <option value="7">7 Days (Standard review)</option>
                  <option value="30">30 Days (Extended treatment)</option>
                </select>
              </div>

              {/* Optional PIN Protection */}
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label" htmlFor="share-pin">
                  Security PIN (Optional, 4–6 digits)
                </label>
                <input
                  id="share-pin"
                  type="password"
                  maxLength={6}
                  placeholder="e.g. 5829"
                  className="input-field"
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                />
                <span style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '4px', display: 'block' }}>
                  If set, your doctor must enter this PIN to unlock the reports. PINs are protected using one-way SHA-256 hashing.
                </span>
              </div>
            </div>

            {/* Generate Button */}
            <div style={{ marginTop: '24px' }}>
              <button
                type="submit"
                disabled={isSubmitting || selectedReportIds.length === 0}
                className="btn btn-brand btn-lg"
                style={{ width: '100%', gap: '8px' }}
              >
                {isSubmitting ? (
                  <>
                    <LoadingSpinner size="sm" color="#fff" />
                    <span>Generating Secure Token...</span>
                  </>
                ) : (
                  <>
                    <span>Create Secure Doctor Link</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Active Share Links Table Card */}
      {activeLinks.length > 0 && (
        <div className="card" style={{ padding: '20px 24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Active Share Links
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {activeLinks.length} active
            </span>
          </div>

          <div className="desktop-table-view table-responsive">
            <table className="table-custom">
              <thead>
                <tr>
                  <th style={{ width: '28%' }}>Recipient</th>
                  <th style={{ width: '22%' }}>Created</th>
                  <th style={{ width: '22%' }}>Expires</th>
                  <th style={{ width: '14%' }}>PIN Protected</th>
                  <th style={{ width: '14%', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {activeLinks.map((link) => (
                  <tr key={link.id}>
                    <td style={{ fontWeight: 700, color: 'var(--black)' }}>
                      {link.recipientName || 'Healthcare Provider'}
                    </td>
                    <td style={{ fontSize: '12.5px', color: 'var(--graphite)' }}>
                      {formatDisplayDate(link.createdAt)}
                    </td>
                    <td style={{ fontSize: '12.5px', color: 'var(--orange)', fontWeight: 600 }}>
                      {formatDisplayDate(link.expiresAt)}
                    </td>
                    <td>
                      <span className={`badge ${link.hasPin ? 'badge-attention' : 'badge-neutral'}`} style={{ fontSize: '11px' }}>
                        {link.hasPin ? 'PIN Required' : 'Open Link'}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        type="button"
                        disabled={revokingId === link.id}
                        onClick={() => handleRevoke(link.id)}
                        className="btn btn-secondary btn-sm"
                        style={{ color: '#8A2A1A', padding: '4px 8px', fontSize: '11.5px', opacity: revokingId === link.id ? 0.6 : 1 }}
                      >
                        {revokingId === link.id ? 'Revoking...' : 'Revoke Access'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mobile-cards-view">
            {activeLinks.map((link) => (
              <div
                key={`mob-${link.id}`}
                style={{
                  padding: '14px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--cream-border)',
                  backgroundColor: 'var(--warm-white)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--black)' }}>
                    {link.recipientName || 'Healthcare Provider'}
                  </span>
                  <span className={`badge ${link.hasPin ? 'badge-attention' : 'badge-neutral'}`} style={{ fontSize: '11px' }}>
                    {link.hasPin ? 'PIN Required' : 'Open Link'}
                  </span>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                  <span>Created: {formatDisplayDate(link.createdAt)}</span>
                  <span style={{ color: 'var(--orange)', fontWeight: 600 }}>Expires: {formatDisplayDate(link.expiresAt)}</span>
                </div>
                <button
                  type="button"
                  disabled={revokingId === link.id}
                  onClick={() => handleRevoke(link.id)}
                  className="btn btn-secondary btn-sm"
                  style={{ color: '#8A2A1A', width: '100%', opacity: revokingId === link.id ? 0.6 : 1 }}
                >
                  {revokingId === link.id ? 'Revoking Access...' : 'Revoke Access'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Result Modal displaying the generated link */}
      <Modal
        isOpen={shareResultModal}
        onClose={() => setShareResultModal(false)}
        title="Secure Doctor Link Generated"
        maxWidth="500px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ padding: '12px 14px', backgroundColor: 'var(--green-soft)', border: '1px solid var(--green-border)', borderRadius: 'var(--radius-md)', color: 'var(--green-dark)', fontSize: '12.5px' }}>
            <strong>Link Ready:</strong> This temporary viewing link is now active and grants read-only access to your selected reports.
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="res-link">Share URL</label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                id="res-link"
                type="text"
                readOnly
                className="input-field"
                value={generatedLinkData?.shareUrl || ''}
                style={{ backgroundColor: 'var(--cream)', fontSize: '12.5px' }}
              />
              <button
                type="button"
                onClick={handleCopyLink}
                className="btn btn-secondary btn-sm"
                style={{ gap: '4px', flexShrink: 0 }}
              >
                <Copy size={14} />
                <span>Copy</span>
              </button>
            </div>
          </div>

          <div style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            <div><strong>Expires:</strong> {formatDisplayDate(generatedLinkData?.expiresAt)}</div>
            <div><strong>PIN Protected:</strong> {generatedLinkData?.requiresPin ? 'Yes' : 'No'}</div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
            <button
              type="button"
              onClick={() => setShareResultModal(false)}
              className="btn btn-primary btn-sm"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
