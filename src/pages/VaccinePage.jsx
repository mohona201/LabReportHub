import React, { useState } from 'react';
import {
  Syringe,
  Plus,
  Calendar,
  CheckCircle2,
  Clock,
  Bell,
  Eye,
  Edit,
  Trash2,
  UploadCloud,
  FileText,
  AlertCircle,
  Download,
  X,
  ShieldCheck,
  Check
} from 'lucide-react';
import StatCard from '../components/StatCard';
import Modal from '../components/Modal';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import { useApp } from '../context/AppContext';
import { isDateInFuture, isDateAfter, formatDisplayDate, getLocalTodayIso } from '../utils/dateUtils';
import { validateDocumentFile } from '../services/ocr/imagePreprocessor';
import storageService from '../services/storageService';

export default function VaccinePage() {
  const {
    user,
    vaccines,
    addVaccine,
    updateVaccine,
    deleteVaccine,
    reminders,
    addReminder,
    showToast,
    isLoadingData
  } = useApp();

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showDeleteConfirmModal, setShowDeleteConfirmModal] = useState(false);
  const [selectedVaccine, setSelectedVaccine] = useState(null);

  // Form State
  const [vaccineForm, setVaccineForm] = useState({
    vaccine: '',
    dose: '',
    dateGiven: getLocalTodayIso(),
    nextDue: '',
    diagnosticCenter: '',
    status: 'Completed',
    batchNo: '',
    notes: '',
    setReminder: false,
    reminderBefore: '1 week'
  });

  const [rawAttachmentFile, setRawAttachmentFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Calculate statistics
  const totalCount = vaccines.length;
  const completedCount = vaccines.filter(v => v.status === 'Completed').length;
  const upcomingCount = vaccines.filter(v => v.status === 'Upcoming' || v.status === 'Reminder Set').length;

  const vaccineReminders = reminders.filter(r => r.type === 'vaccine');
  const nextReminder = vaccineReminders.length > 0 ? vaccineReminders[0] : null;

  const handleOpenAdd = () => {
    setVaccineForm({
      vaccine: '',
      dose: '',
      dateGiven: getLocalTodayIso(),
      nextDue: '',
      diagnosticCenter: '',
      status: 'Completed',
      batchNo: '',
      notes: '',
      setReminder: false,
      reminderBefore: '1 week'
    });
    setRawAttachmentFile(null);
    setShowAddModal(true);
  };

  const handleOpenEdit = (v) => {
    setSelectedVaccine(v);
    setVaccineForm({
      vaccine: v.vaccine || '',
      dose: v.dose || '',
      dateGiven: v.dateGiven || getLocalTodayIso(),
      nextDue: v.nextDueDate || v.nextDue || '',
      diagnosticCenter: v.diagnosticCenter || '',
      status: v.status || 'Completed',
      batchNo: v.batchNo || '',
      notes: v.notes || '',
      setReminder: false,
      reminderBefore: '1 week'
    });
    setShowEditModal(true);
  };

  const handleSaveVaccine = async (e) => {
    e.preventDefault();

    if (!vaccineForm.vaccine.trim()) {
      showToast('Please enter the vaccine name.', 'warning');
      return;
    }

    if (!vaccineForm.dose.trim()) {
      showToast('Please specify the dose (e.g. Dose 1, Booster).', 'warning');
      return;
    }

    if (isDateInFuture(vaccineForm.dateGiven)) {
      showToast('Date given cannot be in the future.', 'warning');
      return;
    }

    if (vaccineForm.nextDue && !isDateAfter(vaccineForm.dateGiven, vaccineForm.nextDue)) {
      showToast('Next due date must be strictly after the date given.', 'warning');
      return;
    }

    setIsSubmitting(true);

    try {
      const newRecord = {
        id: `vac-${Date.now()}`,
        vaccine: vaccineForm.vaccine.trim(),
        dose: vaccineForm.dose.trim(),
        dateGiven: vaccineForm.dateGiven,
        nextDueDate: vaccineForm.nextDue || null,
        nextDue: vaccineForm.nextDue || '—',
        diagnosticCenter: vaccineForm.diagnosticCenter.trim() || 'Clinic / Hospital',
        status: vaccineForm.status,
        batchNo: vaccineForm.batchNo.trim() || 'N/A',
        notes: vaccineForm.notes.trim() || ''
      };

      const createdVaccine = await addVaccine(newRecord, rawAttachmentFile);

      // Create optional reminder if requested
      if (vaccineForm.setReminder && vaccineForm.nextDue) {
        await addReminder({
          id: `rem-vac-${Date.now()}`,
          type: 'vaccine',
          title: `${vaccineForm.vaccine} Follow-up`,
          category: 'Vaccine Reminder',
          description: `Scheduled booster dose for ${vaccineForm.vaccine}`,
          dueDate: vaccineForm.nextDue,
          formattedDueDate: formatDisplayDate(vaccineForm.nextDue),
          reminderTime: '09:00 AM',
          reminderBefore: vaccineForm.reminderBefore,
          status: 'upcoming',
          vaccineId: createdVaccine?.id || null
        });
      }

      setShowAddModal(false);
    } catch (err) {
      showToast('Failed to save vaccine: ' + err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateVaccine = async (e) => {
    e.preventDefault();
    if (!selectedVaccine) return;

    if (!vaccineForm.vaccine.trim()) {
      showToast('Please select or enter a vaccine name.', 'warning');
      return;
    }

    if (!vaccineForm.dose.trim()) {
      showToast('Please specify the dose (e.g. Dose 1, Booster).', 'warning');
      return;
    }

    if (isDateInFuture(vaccineForm.dateGiven)) {
      showToast('Date given cannot be in the future.', 'warning');
      return;
    }

    if (vaccineForm.nextDue && !isDateAfter(vaccineForm.dateGiven, vaccineForm.nextDue)) {
      showToast('Next due date must be strictly after the date given.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateVaccine(selectedVaccine.id, {
        vaccine: vaccineForm.vaccine.trim(),
        dose: vaccineForm.dose.trim(),
        dateGiven: vaccineForm.dateGiven,
        nextDueDate: vaccineForm.nextDue || null,
        nextDue: vaccineForm.nextDue || '—',
        diagnosticCenter: vaccineForm.diagnosticCenter.trim() || 'Clinic / Hospital',
        status: vaccineForm.status,
        notes: vaccineForm.notes.trim()
      });
      setShowEditModal(false);
    } catch (err) {
      showToast('Failed to update vaccine: ' + err.message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = async () => {
    if (!selectedVaccine) return;
    try {
      await deleteVaccine(selectedVaccine.id, selectedVaccine.attachmentPath);
      setShowDeleteConfirmModal(false);
      setSelectedVaccine(null);
    } catch (err) {
      showToast('Failed to delete vaccine: ' + err.message, 'error');
    }
  };

  const handleDownloadAttachment = async (path) => {
    if (!path) return;
    try {
      const { downloadUrl, signedUrl } = await storageService.getAuthorizedSignedUrls(path, { kind: 'report' });
      const targetUrl = downloadUrl || signedUrl;
      if (targetUrl) {
        window.open(targetUrl, '_blank', 'noopener,noreferrer');
      } else {
        showToast('Certificate attachment is unavailable.', 'warning');
      }
    } catch (err) {
      showToast('Could not open file: ' + err.message, 'error');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em' }}>
            Vaccine Records
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Organize personal immunization history, booster schedules, and vaccination certificates.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="btn btn-primary btn-sm"
          style={{ gap: '6px' }}
        >
          <Plus size={15} />
          <span>Add Vaccine Record</span>
        </button>
      </div>

      {/* Summary Stat Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '16px'
        }}
        className="stat-grid-responsive"
      >
        <StatCard
          icon={Syringe}
          title="Total Vaccines"
          value={totalCount}
          subtitle="Documented immunizations"
          iconBg="var(--cream)"
          iconColor="var(--charcoal)"
          badgeText="Vault Active"
          badgeType="neutral"
          isLoading={isLoadingData}
        />
        <StatCard
          icon={CheckCircle2}
          title="Completed"
          value={completedCount}
          subtitle="Administered doses"
          iconBg="var(--green-soft)"
          iconColor="var(--green)"
          badgeText="Logged"
          badgeType="normal"
          isLoading={isLoadingData}
        />
        <StatCard
          icon={Clock}
          title="Upcoming"
          value={upcomingCount}
          subtitle="Pending follow-up doses"
          iconBg="var(--yellow-soft)"
          iconColor="var(--yellow-dark)"
          badgeText="Follow-up"
          badgeType="attention"
          isLoading={isLoadingData}
        />
        <StatCard
          icon={Bell}
          title="Next Booster"
          value={nextReminder ? nextReminder.dueDate : 'None'}
          subtitle={nextReminder ? nextReminder.title : 'No booster scheduled'}
          iconBg="var(--orange-soft)"
          iconColor="var(--orange)"
          badgeText={nextReminder ? 'Scheduled' : 'Clear'}
          badgeType={nextReminder ? 'orange' : 'neutral'}
          isLoading={isLoadingData}
        />
      </div>

      {/* Main Vaccine Records Table Card */}
      <div className="card" style={{ padding: '20px 24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Immunization History
            </h2>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              ({vaccines.length} records)
            </span>
          </div>
        </div>

        {isLoadingData ? (
          <SkeletonLoader type="table" count={4} />
        ) : vaccines.length === 0 ? (
          <div style={{ padding: '48px 20px', textAlign: 'center' }}>
            <Syringe size={36} color="var(--orange)" style={{ margin: '0 auto 12px auto' }} />
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', marginBottom: '6px' }}>
              No Immunization Records Found
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', maxWidth: '380px', margin: '0 auto 18px auto', lineHeight: 1.5 }}>
              Track vaccinations, COVID-19 doses, seasonal flu shots, and hepatitis boosters with administration dates.
            </p>
            <button
              onClick={handleOpenAdd}
              className="btn btn-primary btn-sm"
              style={{ gap: '6px', margin: '0 auto' }}
            >
              <Plus size={14} />
              <span>Record First Vaccine</span>
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Table View (>= 769px) */}
            <div className="desktop-table-view table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th style={{ width: '25%' }}>Vaccine Name</th>
                    <th style={{ width: '15%' }}>Dose</th>
                    <th style={{ width: '15%' }}>Date Given</th>
                    <th style={{ width: '15%' }}>Next Due</th>
                    <th style={{ width: '18%' }}>Provider / Center</th>
                    <th style={{ width: '12%', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {vaccines.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--cream)',
                              color: 'var(--charcoal)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}
                          >
                            <Syringe size={15} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: 'var(--black)', fontSize: '13.5px' }}>
                              {v.vaccine}
                            </div>
                            {v.batchNo && v.batchNo !== 'N/A' && (
                              <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                                Lot: {v.batchNo}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ fontWeight: 600, color: 'var(--black)', fontSize: '13px' }}>
                        {v.dose}
                      </td>
                      <td style={{ fontSize: '13px', color: 'var(--graphite)' }}>
                        {v.dateGiven}
                      </td>
                      <td style={{ fontSize: '13px', color: v.nextDueDate || v.nextDue !== '—' ? 'var(--orange)' : 'var(--text-muted)' }}>
                        {v.nextDueDate || v.nextDue || '—'}
                      </td>
                      <td style={{ fontSize: '13px', color: 'var(--graphite)' }}>
                        {v.diagnosticCenter || 'Clinic'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                          <button
                            onClick={() => {
                              setSelectedVaccine(v);
                              setShowDetailModal(true);
                            }}
                            className="icon-btn"
                            title="View Details"
                          >
                            <Eye size={13} />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(v)}
                            className="icon-btn"
                            title="Edit Record"
                          >
                            <Edit size={13} />
                          </button>
                          <button
                            onClick={() => {
                              setSelectedVaccine(v);
                              setShowDeleteConfirmModal(true);
                            }}
                            className="icon-btn"
                            style={{ color: '#8A2A1A' }}
                            title="Delete Record"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View (< 769px) */}
            <div className="mobile-cards-view">
              {vaccines.map((v) => (
                <div
                  key={v.id}
                  className="card"
                  style={{
                    padding: '14px',
                    backgroundColor: 'var(--white)',
                    border: '1px solid var(--cream-border)',
                    borderRadius: 'var(--radius-md)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 'var(--radius-sm)',
                          backgroundColor: 'var(--cream)',
                          color: 'var(--charcoal)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0
                        }}
                      >
                        <Syringe size={15} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, color: 'var(--black)', fontSize: '14px' }}>
                          {v.vaccine}
                        </div>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                          {v.dose} {v.batchNo && v.batchNo !== 'N/A' ? `• Lot: ${v.batchNo}` : ''}
                        </div>
                      </div>
                    </div>
                    <span className="badge badge-normal" style={{ fontSize: '10px' }}>
                      {v.status || 'Completed'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', borderTop: '1px solid var(--cream-border)', paddingTop: '8px', fontSize: '12px' }}>
                    <div>
                      <span style={{ color: 'var(--dark-muted)', fontSize: '10.5px', display: 'block' }}>Date Given</span>
                      <strong style={{ color: 'var(--black)' }}>{v.dateGiven}</strong>
                    </div>
                    <div>
                      <span style={{ color: 'var(--dark-muted)', fontSize: '10.5px', display: 'block' }}>Next Due</span>
                      <strong style={{ color: v.nextDueDate || v.nextDue !== '—' ? 'var(--orange)' : 'var(--text-muted)' }}>
                        {v.nextDueDate || v.nextDue || '—'}
                      </strong>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid var(--cream-border)', paddingTop: '8px' }}>
                    <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{v.diagnosticCenter || 'Clinic'}</span>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={() => {
                          setSelectedVaccine(v);
                          setShowDetailModal(true);
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '5px 10px', fontSize: '11.5px', minHeight: '36px' }}
                      >
                        View
                      </button>
                      <button
                        onClick={() => handleOpenEdit(v)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '5px 10px', fontSize: '11.5px', minHeight: '36px' }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => {
                          setSelectedVaccine(v);
                          setShowDeleteConfirmModal(true);
                        }}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '5px 8px', fontSize: '11.5px', minHeight: '36px', color: '#8A2A1A' }}
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {/* ADD VACCINE MODAL */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Record New Vaccine"
        maxWidth="540px"
      >
        <form onSubmit={handleSaveVaccine}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="vac-name">Vaccine Name *</label>
              <input
                id="vac-name"
                type="text"
                required
                placeholder="e.g. Hepatitis B, Influenza, COVID-19"
                className="input-field"
                value={vaccineForm.vaccine}
                onChange={(e) => setVaccineForm({ ...vaccineForm, vaccine: e.target.value })}
              />
            </div>

            <div className="grid-2-col-responsive">
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label" htmlFor="vac-dose">Dose Label *</label>
                <input
                  id="vac-dose"
                  type="text"
                  required
                  placeholder="e.g. Dose 1, Booster"
                  className="input-field"
                  value={vaccineForm.dose}
                  onChange={(e) => setVaccineForm({ ...vaccineForm, dose: e.target.value })}
                />
              </div>

              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label" htmlFor="vac-date">Date Administered *</label>
                <input
                  id="vac-date"
                  type="date"
                  required
                  max={getLocalTodayIso()}
                  className="input-field"
                  value={vaccineForm.dateGiven}
                  onChange={(e) => setVaccineForm({ ...vaccineForm, dateGiven: e.target.value })}
                />
              </div>
            </div>

            <div className="grid-2-col-responsive">
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label" htmlFor="vac-next-due">Next Due Date (Optional)</label>
                <input
                  id="vac-next-due"
                  type="date"
                  className="input-field"
                  value={vaccineForm.nextDue}
                  onChange={(e) => setVaccineForm({ ...vaccineForm, nextDue: e.target.value })}
                />
              </div>

              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label" htmlFor="vac-center">Administering Center</label>
                <input
                  id="vac-center"
                  type="text"
                  placeholder="e.g. Dhaka Medical Center"
                  className="input-field"
                  value={vaccineForm.diagnosticCenter}
                  onChange={(e) => setVaccineForm({ ...vaccineForm, diagnosticCenter: e.target.value })}
                />
              </div>
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="vac-batch">Batch / Lot Number (Optional)</label>
              <input
                id="vac-batch"
                type="text"
                placeholder="e.g. LOT-49201"
                className="input-field"
                value={vaccineForm.batchNo}
                onChange={(e) => setVaccineForm({ ...vaccineForm, batchNo: e.target.value })}
              />
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="vac-card-file">Attach Certificate / Card (Optional, Max 10MB)</label>
              <input
                id="vac-card-file"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg"
                className="input-field"
                onChange={async (e) => {
                  const chosen = e.target.files?.[0];
                  if (!chosen) {
                    setRawAttachmentFile(null);
                    return;
                  }
                  try {
                    await validateDocumentFile(chosen);
                    setRawAttachmentFile(chosen);
                  } catch (err) {
                    e.target.value = '';
                    setRawAttachmentFile(null);
                    showToast(err.message || 'Invalid certificate attachment.', 'error');
                  }
                }}
                style={{ padding: '6px' }}
              />
            </div>

            {vaccineForm.nextDue && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 12px', backgroundColor: 'var(--cream)', borderRadius: 'var(--radius-sm)' }}>
                <input
                  type="checkbox"
                  id="vac-set-rem"
                  checked={vaccineForm.setReminder}
                  onChange={(e) => setVaccineForm({ ...vaccineForm, setReminder: e.target.checked })}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--orange)', cursor: 'pointer' }}
                />
                <label htmlFor="vac-set-rem" style={{ fontSize: '12.5px', color: 'var(--black)', cursor: 'pointer' }}>
                  Schedule automatic reminder for the next due dose
                </label>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn btn-brand btn-sm"
                style={{ gap: '6px' }}
              >
                {isSubmitting ? (
                  <>
                    <LoadingSpinner size="xs" color="#fff" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Vaccine Record</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* EDIT VACCINE MODAL */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Edit Vaccine Record"
        maxWidth="500px"
      >
        <form onSubmit={handleUpdateVaccine}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="edit-vac-name">Vaccine Name</label>
              <input
                id="edit-vac-name"
                type="text"
                required
                className="input-field"
                value={vaccineForm.vaccine}
                onChange={(e) => setVaccineForm({ ...vaccineForm, vaccine: e.target.value })}
              />
            </div>

            <div className="grid-2-col-responsive">
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label" htmlFor="edit-vac-dose">Dose</label>
                <input
                  id="edit-vac-dose"
                  type="text"
                  required
                  className="input-field"
                  value={vaccineForm.dose}
                  onChange={(e) => setVaccineForm({ ...vaccineForm, dose: e.target.value })}
                />
              </div>

              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label" htmlFor="edit-vac-date">Date Given</label>
                <input
                  id="edit-vac-date"
                  type="date"
                  required
                  max={getLocalTodayIso()}
                  className="input-field"
                  value={vaccineForm.dateGiven}
                  onChange={(e) => setVaccineForm({ ...vaccineForm, dateGiven: e.target.value })}
                />
              </div>
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="edit-vac-next">Next Due Date</label>
              <input
                id="edit-vac-next"
                type="date"
                className="input-field"
                value={vaccineForm.nextDue}
                onChange={(e) => setVaccineForm({ ...vaccineForm, nextDue: e.target.value })}
              />
            </div>

            <div className="grid-2-col-responsive">
              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label" htmlFor="edit-vac-center">Administering Center</label>
                <input
                  id="edit-vac-center"
                  type="text"
                  className="input-field"
                  value={vaccineForm.diagnosticCenter}
                  onChange={(e) => setVaccineForm({ ...vaccineForm, diagnosticCenter: e.target.value })}
                />
              </div>

              <div className="input-group" style={{ marginBottom: 0 }}>
                <label className="input-label" htmlFor="edit-vac-status">Status</label>
                <select
                  id="edit-vac-status"
                  className="select-field"
                  value={vaccineForm.status}
                  onChange={(e) => setVaccineForm({ ...vaccineForm, status: e.target.value })}
                >
                  <option value="Completed">Completed</option>
                  <option value="Reminder Set">Reminder Set</option>
                  <option value="Upcoming">Upcoming</option>
                </select>
              </div>
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="edit-vac-notes">Notes (Optional)</label>
              <input
                id="edit-vac-notes"
                type="text"
                className="input-field"
                placeholder="Batch notes or clinician comments..."
                value={vaccineForm.notes}
                onChange={(e) => setVaccineForm({ ...vaccineForm, notes: e.target.value })}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn btn-brand btn-sm"
                style={{ gap: '6px' }}
              >
                {isSubmitting ? (
                  <>
                    <LoadingSpinner size="xs" color="#fff" />
                    <span>Updating...</span>
                  </>
                ) : (
                  <span>Update Details</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* DETAIL VIEW MODAL */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title="Vaccine Record Details"
        maxWidth="460px"
      >
        {selectedVaccine && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ padding: '12px', backgroundColor: 'var(--cream-light)', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)' }}>
              <div style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)' }}>
                {selectedVaccine.vaccine}
              </div>
              <div style={{ fontSize: '13px', color: 'var(--graphite)', marginTop: '2px' }}>
                {selectedVaccine.dose} • {selectedVaccine.status}
              </div>
            </div>

            <div className="grid-2-col-responsive" style={{ gap: '10px', fontSize: '12.5px' }}>
              <div><strong>Administered:</strong> {selectedVaccine.dateGiven}</div>
              <div><strong>Next Due:</strong> {selectedVaccine.nextDueDate || selectedVaccine.nextDue || 'None'}</div>
              <div><strong>Facility:</strong> {selectedVaccine.diagnosticCenter || 'Clinic'}</div>
              <div><strong>Batch Lot:</strong> {selectedVaccine.batchNo || 'N/A'}</div>
            </div>

            {selectedVaccine.attachmentPath && (
              <div style={{ marginTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => handleDownloadAttachment(selectedVaccine.attachmentPath)}
                  className="btn btn-secondary btn-sm"
                  style={{ gap: '6px', width: '100%', justifyContent: 'center' }}
                >
                  <Download size={14} />
                  <span>View Attached Certificate</span>
                </button>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button
                type="button"
                onClick={() => setShowDetailModal(false)}
                className="btn btn-secondary btn-sm"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        isOpen={showDeleteConfirmModal}
        onClose={() => setShowDeleteConfirmModal(false)}
        title="Delete Vaccine Record"
        maxWidth="420px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
            Are you sure you want to permanently remove this <strong>{selectedVaccine?.vaccine} ({selectedVaccine?.dose})</strong> record?
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
            <button
              type="button"
              onClick={() => setShowDeleteConfirmModal(false)}
              className="btn btn-secondary btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="btn btn-sm"
              style={{ backgroundColor: '#B83220', color: '#FFFFFF', border: 'none' }}
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
