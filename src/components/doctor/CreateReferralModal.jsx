import React, { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, ClipboardList } from 'lucide-react';
import Modal from '../Modal';
import LoadingSpinner from '../animations/LoadingSpinner';
import referralsService from '../../services/referralsService';
import diagnosticCenterService from '../../services/diagnosticCenterService';

const TEST_CATEGORIES = [
  'Blood Panel',
  'Lipid Profile',
  'Endocrine',
  'Metabolic',
  'Imaging',
  'Urinalysis',
  'Microbiology',
  'Cardiology',
  'Pathology',
  'General'
];

function getTodayIsoLocal() {
  return new Date().toLocaleDateString('en-CA');
}

function createEmptyTestRow() {
  return {
    key: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    testName: '',
    testCategory: 'Blood Panel',
    instructions: '',
    diagnosticCenterId: '',
    diagnosticCenter: '',
    recommendedDate: '',
    doctorNotes: ''
  };
}

export default function CreateReferralModal({
  isOpen,
  onClose,
  patients = [],
  fixedPatientId = null,
  onSuccess,
  showToast
}) {
  const [patientId, setPatientId] = useState(fixedPatientId || '');
  const [referralDate, setReferralDate] = useState(getTodayIsoLocal());
  const [tests, setTests] = useState([createEmptyTestRow()]);
  const [centers, setCenters] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setPatientId(fixedPatientId || (patients[0]?.id || ''));
      setReferralDate(getTodayIsoLocal());
      setTests([createEmptyTestRow()]);
      diagnosticCenterService
        .listApprovedDirectory()
        .then(list => setCenters(list || []))
        .catch(() => setCenters([]));
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, fixedPatientId, patients]);

  const updateRow = (idx, field, value) => {
    setTests(prev => prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row)));
  };

  const addRow = () => {
    if (tests.length >= 20) {
      showToast?.('A maximum of 20 tests can be grouped into one referral batch.', 'warning');
      return;
    }
    setTests(prev => [...prev, createEmptyTestRow()]);
  };

  const removeRow = (idx) => {
    if (tests.length <= 1) return;
    setTests(prev => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!patientId) {
      showToast?.('Please select an actively connected patient.', 'warning');
      return;
    }

    const cleaned = tests.map(t => {
      const selectedCenter = centers.find(c => c.userId === t.diagnosticCenterId);
      return {
        testName: t.testName.trim(),
        testCategory: t.testCategory,
        instructions: t.instructions.trim(),
        diagnosticCenterId: selectedCenter ? selectedCenter.userId : null,
        diagnosticCenter: selectedCenter ? selectedCenter.centerName : t.diagnosticCenter.trim(),
        referralDate,
        recommendedDate: t.recommendedDate || null,
        doctorNotes: t.doctorNotes.trim()
      };
    });

    if (cleaned.some(t => !t.testName)) {
      showToast?.('Please specify a test name for each requested test row.', 'warning');
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await referralsService.createReferrals({
        patientId,
        tests: cleaned
      });
      showToast?.(
        created.length === 1
          ? `Test referral "${created[0].test_name}" sent to patient.`
          : `${created.length} medical test referrals sent to patient.`,
        'success'
      );
      await onSuccess?.(created);
      onClose();
    } catch (err) {
      showToast?.(err.message || 'Failed to create medical test referral.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Refer Medical Test(s)"
      maxWidth="720px"
      secondaryText="Cancel"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div className={fixedPatientId ? '' : 'grid-2'}>
          {!fixedPatientId && (
            <div>
              <label htmlFor="ref-patient-select" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
                Connected Patient *
              </label>
              <select
                id="ref-patient-select"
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
            <label htmlFor="ref-date" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Referral Date *
            </label>
            <input
              id="ref-date"
              type="date"
              required
              className="input"
              value={referralDate}
              onChange={(e) => setReferralDate(e.target.value)}
            />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxHeight: '420px', overflowY: 'auto', paddingRight: '2px' }}>
          {tests.map((row, idx) => (
            <div
              key={row.key}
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
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--black)', textTransform: 'uppercase' }}>
                  Test #{idx + 1}
                </span>
                {tests.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
                    className="btn btn-secondary btn-sm"
                    style={{ minHeight: '32px', padding: '4px 10px', color: '#8A2A1A' }}
                  >
                    <Trash2 size={13} />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              <div className="grid-2">
                <div>
                  <label htmlFor={`ref-name-${idx}`} style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                    Test Name *
                  </label>
                  <input
                    id={`ref-name-${idx}`}
                    type="text"
                    required
                    className="input"
                    placeholder="e.g., Complete Blood Count (CBC)"
                    value={row.testName}
                    onChange={(e) => updateRow(idx, 'testName', e.target.value)}
                  />
                </div>

                <div>
                  <label htmlFor={`ref-cat-${idx}`} style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                    Category
                  </label>
                  <select
                    id={`ref-cat-${idx}`}
                    className="input"
                    value={row.testCategory}
                    onChange={(e) => updateRow(idx, 'testCategory', e.target.value)}
                  >
                    {TEST_CATEGORIES.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`ref-center-${idx}`} style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                    Assigned Diagnostic Center (Optional)
                  </label>
                  <select
                    id={`ref-center-${idx}`}
                    className="input"
                    value={row.diagnosticCenterId || ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      const chosen = centers.find(c => c.userId === val);
                      setTests(prev =>
                        prev.map((item, i) =>
                          i === idx
                            ? {
                                ...item,
                                diagnosticCenterId: val,
                                diagnosticCenter: chosen ? chosen.centerName : ''
                              }
                            : item
                        )
                      );
                    }}
                  >
                    <option value="">Unassigned — Let Patient Choose Diagnostic Center</option>
                    {centers.map(c => (
                      <option key={c.userId} value={c.userId}>
                        {c.centerName} ({c.centerCode}){c.city ? ` — ${c.city}` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor={`ref-rec-date-${idx}`} style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                    Recommended Completion By
                  </label>
                  <input
                    id={`ref-rec-date-${idx}`}
                    type="date"
                    min={referralDate}
                    className="input"
                    value={row.recommendedDate}
                    onChange={(e) => updateRow(idx, 'recommendedDate', e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label htmlFor={`ref-inst-${idx}`} style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Patient Preparation Instructions
                </label>
                <input
                  id={`ref-inst-${idx}`}
                  type="text"
                  className="input"
                  placeholder="e.g., 10-hour overnight fasting required before morning blood draw"
                  value={row.instructions}
                  onChange={(e) => updateRow(idx, 'instructions', e.target.value)}
                />
              </div>

              <div>
                <label htmlFor={`ref-notes-${idx}`} style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Clinical Referral Reason / Notes
                </label>
                <input
                  id={`ref-notes-${idx}`}
                  type="text"
                  className="input"
                  placeholder="Optional clinical context..."
                  value={row.doctorNotes}
                  onChange={(e) => updateRow(idx, 'doctorNotes', e.target.value)}
                />
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
          <button
            type="button"
            onClick={addRow}
            className="btn btn-secondary btn-sm"
            style={{ minHeight: '40px', gap: '6px' }}
          >
            <Plus size={14} />
            <span>Add Another Test ({tests.length}/20)</span>
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="btn btn-primary"
            style={{ minHeight: '44px', gap: '8px' }}
          >
            {isSubmitting ? <LoadingSpinner size="sm" /> : <ClipboardList size={15} />}
            <span>{isSubmitting ? 'Sending...' : `Send ${tests.length > 1 ? `${tests.length} Referrals` : 'Referral'}`}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
