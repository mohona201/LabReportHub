import React, { useState, useEffect, useRef } from 'react';
import { Upload, FileText, X } from 'lucide-react';
import Modal from '../Modal';
import LoadingSpinner from '../animations/LoadingSpinner';
import prescriptionsService from '../../services/prescriptionsService';
import { validateDocumentFile } from '../../services/ocr/imagePreprocessor';

function getTodayIsoLocal() {
  return new Date().toLocaleDateString('en-CA');
}

export default function UploadPrescriptionModal({
  isOpen,
  onClose,
  doctorId,
  patients = [],
  fixedPatientId = null,
  onSuccess,
  showToast
}) {
  const [patientId, setPatientId] = useState(fixedPatientId || '');
  const [title, setTitle] = useState('');
  const [prescriptionDate, setPrescriptionDate] = useState(getTodayIsoLocal());
  const [followUpDate, setFollowUpDate] = useState('');
  const [notes, setNotes] = useState('');
  const [file, setFile] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setPatientId(fixedPatientId || (patients[0]?.id || ''));
      setPrescriptionDate(getTodayIsoLocal());
      setTitle('');
      setFollowUpDate('');
      setNotes('');
      setFile(null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, fixedPatientId, patients]);

  const handleFileChange = async (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    try {
      await validateDocumentFile(picked);
      setFile(picked);
    } catch (err) {
      showToast?.(err.message || 'Invalid prescription file.', 'error');
      e.target.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!patientId) {
      showToast?.('Please select an actively connected patient.', 'warning');
      return;
    }
    if (!file) {
      showToast?.('Please attach a prescription PDF or image file (max 10 MB).', 'warning');
      return;
    }
    if (!prescriptionDate) {
      showToast?.('Prescription date is required.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await prescriptionsService.uploadPrescription({
        patientId,
        doctorId,
        file,
        title: title.trim() || 'Medical Prescription',
        prescriptionDate,
        followUpDate: followUpDate || '',
        notes: notes.trim()
      });
      showToast?.('Prescription uploaded securely and patient notified.', 'success');
      await onSuccess?.(created);
      onClose();
    } catch (err) {
      showToast?.(err.message || 'Failed to upload prescription.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Upload Medical Prescription"
      maxWidth="600px"
      secondaryText="Cancel"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {!fixedPatientId && (
          <div>
            <label htmlFor="rx-patient-select" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Connected Patient *
            </label>
            <select
              id="rx-patient-select"
              required
              className="input"
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
            >
              <option value="">Select a connected patient...</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}{p.bloodGroup ? ` (${p.bloodGroup})` : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label htmlFor="rx-title" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
            Prescription Title *
          </label>
          <input
            id="rx-title"
            type="text"
            required
            className="input"
            placeholder="e.g., Cardiology Follow-up Prescription"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="grid-2">
          <div>
            <label htmlFor="rx-date" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Prescription Date *
            </label>
            <input
              id="rx-date"
              type="date"
              required
              max={getTodayIsoLocal()}
              className="input"
              value={prescriptionDate}
              onChange={(e) => setPrescriptionDate(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="rx-followup" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Recommended Follow-up Date
            </label>
            <input
              id="rx-followup"
              type="date"
              min={prescriptionDate || undefined}
              className="input"
              value={followUpDate}
              onChange={(e) => setFollowUpDate(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label htmlFor="rx-notes" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
            Clinical Instructions / Notes
          </label>
          <textarea
            id="rx-notes"
            rows={2}
            className="input"
            placeholder="Medication schedule summary or instructions visible to the patient..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ minHeight: '68px', paddingTop: '8px' }}
          />
        </div>

        <div>
          <label htmlFor="rx-file-input" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
            Prescription Document (PDF, JPG, PNG • Max 10 MB) *
          </label>
          <div
            style={{
              border: '1px dashed var(--cream-border)',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--warm-white)',
              padding: '14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '10px',
              flexWrap: 'wrap'
            }}
          >
            {file ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                <FileText size={16} style={{ color: 'var(--accent-warm)', flexShrink: 0 }} />
                <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--black)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {file.name} ({(file.size / (1024 * 1024)).toFixed(2)} MB)
                </span>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: '30px', padding: '4px 8px' }}
                  aria-label="Remove selected file"
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <span style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                Select signed PDF or scanned prescription image
              </span>
            )}
            <label
              htmlFor="rx-file-input"
              className="btn btn-secondary btn-sm"
              style={{ cursor: 'pointer', gap: '6px', minHeight: '38px' }}
            >
              <Upload size={14} />
              <span>{file ? 'Change File' : 'Choose File'}</span>
            </label>
            <input
              id="rx-file-input"
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              onChange={handleFileChange}
              style={{ display: 'none' }}
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary"
            style={{ minHeight: '44px', gap: '8px' }}
          >
            {isSubmitting ? <LoadingSpinner size="sm" /> : <Upload size={15} />}
            <span>{isSubmitting ? 'Uploading...' : 'Upload Prescription'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
