import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  FileText,
  Download,
  Share2,
  GitCompare,
  Trash2,
  Printer,
  ExternalLink,
  ShieldCheck,
  Building,
  Calendar,
  User,
  Info,
  CheckCircle2,
  FileCheck,
  Bell,
  Clock,
  AlertCircle
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { useApp } from '../context/AppContext';
import storageService from '../services/storageService';
import { formatDisplayDate } from '../utils/dateUtils';

export default function ReportDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { reports, deleteReport, reminders, addReminder, removeReminder, showToast, user, isLoadingData } = useApp();

  // Find report strictly by id
  const report = reports.find(r => r.id === id);

  // Check if reminder is already configured strictly for this report ID
  const existingReminder = reminders.find(r => report && r.reportId === report.id);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [isSavingReminder, setIsSavingReminder] = useState(false);

  // Reminder form state
  const [reminderForm, setReminderForm] = useState({
    dueDate: existingReminder ? existingReminder.dueDate : '',
    formattedDueDate: existingReminder ? existingReminder.formattedDueDate : '',
    reminderBefore: existingReminder?.reminderBefore || '1 week',
    reminderTime: existingReminder ? existingReminder.reminderTime : '09:00 AM'
  });

  useEffect(() => {
    setReminderForm({
      dueDate: existingReminder ? existingReminder.dueDate : '',
      formattedDueDate: existingReminder ? existingReminder.formattedDueDate : '',
      reminderBefore: existingReminder?.reminderBefore || '1 week',
      reminderTime: existingReminder ? existingReminder.reminderTime : '09:00 AM'
    });
  }, [existingReminder]);

  if (!report && isLoadingData) {
    return (
      <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <SkeletonLoader type="card" count={2} />
        <SkeletonLoader type="table" count={5} />
      </div>
    );
  }

  if (!report) {
    return (
      <div style={{ maxWidth: '640px', margin: '48px auto', textAlign: 'center' }}>
        <div className="card" style={{ padding: '40px 24px' }}>
          <AlertCircle size={36} color="var(--orange)" style={{ margin: '0 auto 12px auto' }} />
          <h2 style={{ fontSize: '19px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
            Report Not Found
          </h2>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            The requested medical test report could not be found in your active records vault.
          </p>
          <Link to="/reports" className="btn btn-primary btn-sm">
            Back to My Reports
          </Link>
        </div>
      </div>
    );
  }

  const handleDownload = async () => {
    if (report.filePath) {
      try {
        const { downloadUrl } = await storageService.getAuthorizedSignedUrls(report.filePath, {
          kind: 'report',
          downloadFileName: `${(report.testName || 'report').replace(/[^a-zA-Z0-9._-]/g, '_')}`
        });
        if (downloadUrl) {
          window.open(downloadUrl, '_blank', 'noopener,noreferrer');
          return;
        }
      } catch (err) {
        if (import.meta.env.DEV) console.warn('Signed URL fetch error:', err.message);
      }
    }

    // Real text summary download
    const content = [
      `LABREPORTHUB MEDICAL TEST REPORT`,
      `=================================`,
      `Report ID: ${report.id}`,
      `Test Name: ${report.testName}`,
      `Category: ${report.category}`,
      `Test Date: ${report.date || report.isoDate}`,
      `Diagnostic Center: ${report.diagnosticCenter}`,
      `Attending Doctor: ${report.doctor || 'Attending Physician'}`,
      `Notes: ${report.notes || 'None'}`,
      ``,
      `CLINICAL TEST PARAMETERS`,
      `------------------------`,
      ...(report.parameters && report.parameters.length > 0
        ? report.parameters.map(p =>
            `${p.name.padEnd(25)} : ${String(p.result).padStart(8)} ${p.unit || ''} (Ref: ${p.reference || 'N/A'}) [${p.status || 'Verified'}]`
          )
        : ['No discrete test parameters logged for this document.']),
      ``,
      `DISCLAIMER: LabReportHub is a personal record-management tool and does not provide medical diagnoses.`
    ].join('\r\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${report.testName.replace(/[^a-zA-Z0-9_-]/g, '_')}_${report.date || 'report'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Downloaded report summary for ${report.testName}.`, 'success');
  };

  const handleShare = () => {
    navigate('/share');
  };

  const handleCompare = () => {
    navigate('/compare');
  };

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteReport(report.id);
      setDeleteModalOpen(false);
      navigate('/reports');
    } catch (_) {
      // Toast already surfaced by context
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSaveReminder = async (e) => {
    e.preventDefault();
    if (!reminderForm.dueDate) {
      showToast('Please select a reminder due date.', 'warning');
      return;
    }

    setIsSavingReminder(true);
    try {
      await addReminder({
        id: existingReminder?.id || `rem-${Date.now()}`,
        type: 'test',
        title: `${report.shortName || report.testName} Test`,
        category: 'Test Reminder',
        description: `Repeat ${report.testName} follow-up test`,
        lastDate: report.date,
        dueDate: reminderForm.dueDate,
        formattedDueDate: formatDisplayDate(reminderForm.dueDate),
        reminderTime: reminderForm.reminderTime,
        reminderBefore: reminderForm.reminderBefore,
        status: 'upcoming',
        reportId: report.id
      });
      setReminderModalOpen(false);
    } catch (_) {
      // Toast already surfaced by context
    } finally {
      setIsSavingReminder(false);
    }
  };

  const handleRemoveReminder = async () => {
    if (!existingReminder) return;
    try {
      await removeReminder(existingReminder.id);
      setReminderModalOpen(false);
    } catch (_) {
      // Toast already surfaced by context
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Top Header & Action Controls */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
              {report.testName}
            </h1>
            <StatusBadge status={report.status || 'Available'} />
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
            {report.diagnosticCenter} • Conducted on {report.date}
          </p>
        </div>

        {/* Action Buttons Toolbar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            onClick={handleDownload}
            className="btn btn-secondary btn-sm"
            style={{ gap: '6px' }}
          >
            <Download size={14} />
            <span>Download</span>
          </button>
          <button
            onClick={handleShare}
            className="btn btn-secondary btn-sm"
            style={{ gap: '6px' }}
          >
            <Share2 size={14} />
            <span>Share With Doctor</span>
          </button>
          <button
            onClick={handleCompare}
            className="btn btn-secondary btn-sm"
            style={{ gap: '6px' }}
          >
            <GitCompare size={14} />
            <span>Compare</span>
          </button>
          <button
            onClick={() => setDeleteModalOpen(true)}
            className="btn btn-secondary btn-sm"
            style={{ gap: '6px', color: '#8A2A1A' }}
          >
            <Trash2 size={14} />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Medical Safety Disclaimer Banner */}
      <div className="disclaimer-banner" style={{ margin: 0, padding: '8px 14px', fontSize: '12px' }}>
        <Info size={15} color="var(--orange)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Patient Notice:</strong> Measured laboratory parameters are organized for personal historical tracking. Reference intervals vary by clinic laboratory and testing methodology. Consult your physician for medical guidance.
        </span>
      </div>

      {/* Meta Information Cards Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '12px'
        }}
        className="stat-grid-responsive"
      >
        <div className="card" style={{ padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <Calendar size={14} color="var(--orange)" />
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--dark-muted)', textTransform: 'uppercase' }}>
              Test Date
            </span>
          </div>
          <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--black)' }}>
            {report.date}
          </div>
        </div>

        <div className="card" style={{ padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <Building size={14} color="var(--charcoal)" />
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--dark-muted)', textTransform: 'uppercase' }}>
              Laboratory
            </span>
          </div>
          <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--black)' }}>
            {report.diagnosticCenter}
          </div>
        </div>

        <div className="card" style={{ padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <User size={14} color="var(--green)" />
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--dark-muted)', textTransform: 'uppercase' }}>
              Physician
            </span>
          </div>
          <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--black)' }}>
            {report.doctor || 'Attending Physician'}
          </div>
        </div>

        <div className="card" style={{ padding: '14px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <ShieldCheck size={14} color="var(--yellow-dark)" />
            <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--dark-muted)', textTransform: 'uppercase' }}>
              Verification
            </span>
          </div>
          <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--green-dark)' }}>
            User-Verified
          </div>
        </div>
      </div>

      {/* Main Parameters Table Card */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
          <div>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Clinical Test Parameters ({report.parameters?.length || 0})
            </h2>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
              Structured quantitative readings and lab-specified reference intervals
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {existingReminder && (
              <button
                type="button"
                onClick={handleRemoveReminder}
                className="btn btn-ghost btn-sm"
                style={{ gap: '5px', color: 'var(--red)' }}
              >
                <Trash2 size={13} />
                <span>Remove Reminder</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setReminderModalOpen(true)}
              className="btn btn-secondary btn-sm"
              style={{ gap: '6px' }}
            >
              <Bell size={13} />
              <span>{existingReminder ? 'Edit Repeat Reminder' : 'Set Repeat Reminder'}</span>
            </button>
          </div>
        </div>

        {report.parameters && report.parameters.length > 0 ? (
          <>
            {/* Desktop Parameter Table (>= 769px) */}
            <div className="desktop-table-view table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th style={{ width: '30%' }}>Parameter Name</th>
                    <th style={{ width: '22%' }}>Measured Value</th>
                    <th style={{ width: '28%' }}>Reference Interval</th>
                    <th style={{ width: '20%', textAlign: 'right' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {report.parameters.map((p, idx) => (
                    <tr key={p.id || idx}>
                      <td style={{ fontWeight: 700, color: 'var(--black)' }}>
                        {p.name}
                      </td>
                      <td>
                        <span style={{ fontSize: '14px', fontWeight: 800, color: 'var(--black)' }}>
                          {p.result}
                        </span>
                        {p.unit && (
                          <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '4px' }}>
                            {p.unit}
                          </span>
                        )}
                      </td>
                      <td style={{ fontSize: '12.5px', color: 'var(--graphite)' }}>
                        {p.reference || '—'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <StatusBadge status={p.status || 'Verified'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Parameter Cards (< 769px) */}
            <div className="mobile-cards-view" style={{ padding: '12px' }}>
              {report.parameters.map((p, idx) => (
                <div
                  key={p.id || idx}
                  className="card"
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
                    <StatusBadge status={p.status || 'Verified'} />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', borderTop: '1px solid var(--cream-border)', paddingTop: '6px' }}>
                    <div>
                      <span style={{ fontSize: '15px', fontWeight: 800, color: 'var(--black)' }}>
                        {p.result}
                      </span>
                      {p.unit && (
                        <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '4px' }}>
                          {p.unit}
                        </span>
                      )}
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
          <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
            No discrete parameter values logged for this report.
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Confirm Report Deletion"
        maxWidth="440px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
            Are you sure you want to permanently delete <strong>"{report.testName}"</strong> ({report.date})?
            This will remove all associated test parameters and private storage documents.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
            <button
              type="button"
              onClick={() => setDeleteModalOpen(false)}
              className="btn btn-secondary btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={confirmDelete}
              className="btn btn-sm"
              style={{ backgroundColor: '#B83220', color: '#FFFFFF', border: 'none' }}
            >
              {isDeleting ? 'Deleting...' : 'Delete Permanently'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Set / Edit Reminder Modal */}
      <Modal
        isOpen={reminderModalOpen}
        onClose={() => setReminderModalOpen(false)}
        title={`Set Repeat Reminder: ${report.shortName || report.testName}`}
        maxWidth="480px"
      >
        <form onSubmit={handleSaveReminder}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
              Set an automatic reminder to repeat your {report.shortName || report.testName} test at a recommended clinical interval.
            </p>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="det-test-name">Test Name</label>
              <input
                id="det-test-name"
                type="text"
                className="input-field"
                value={report.testName}
                readOnly
                style={{ backgroundColor: 'var(--cream)', fontSize: '13px', padding: '8px 12px' }}
              />
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="det-last-date">Last Test Date</label>
              <input
                id="det-last-date"
                type="text"
                className="input-field"
                value={report.date}
                readOnly
                style={{ backgroundColor: 'var(--cream)', fontSize: '13px', padding: '8px 12px' }}
              />
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="det-next-date">Next Recommended Test Date</label>
              <input
                id="det-next-date"
                type="date"
                className="input-field"
                value={reminderForm.dueDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setReminderForm({
                    ...reminderForm,
                    dueDate: val,
                    formattedDueDate: formatDisplayDate(val)
                  });
                }}
                required
                style={{ fontSize: '13px', padding: '8px 12px' }}
              />
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="det-lead-time">Reminder Lead Time</label>
              <select
                id="det-lead-time"
                className="select-field"
                value={reminderForm.reminderBefore}
                onChange={(e) => setReminderForm({ ...reminderForm, reminderBefore: e.target.value })}
                style={{ fontSize: '13px', padding: '8px 12px', cursor: 'pointer' }}
              >
                <option value="Same day">Same day</option>
                <option value="1 day">1 day</option>
                <option value="3 days">3 days</option>
                <option value="1 week">1 week</option>
                <option value="1 month">1 month</option>
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setReminderModalOpen(false)}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingReminder}
                className="btn btn-primary btn-sm"
                style={{ gap: '6px' }}
              >
                <Bell size={14} />
                <span>{isSavingReminder ? 'Saving...' : 'Save Reminder'}</span>
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
