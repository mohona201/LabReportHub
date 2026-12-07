import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Database,
  Search,
  RefreshCw,
  Plus,
  Edit3,
  Trash2,
  Eye,
  DollarSign,
  Lock
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import adminService from '../services/adminService';
import storageService from '../services/storageService';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

const RESOURCE_TABS = [
  { key: 'patients', label: 'Patients' },
  { key: 'doctors', label: 'Doctors' },
  { key: 'diagnostic_centers', label: 'Diagnostic Centers' },
  { key: 'reports', label: 'Medical Reports' },
  { key: 'connections', label: 'Connections' },
  { key: 'prescriptions', label: 'Prescriptions' },
  { key: 'referrals', label: 'Test Referrals' },
  { key: 'catalog', label: 'Test Catalogs' },
  { key: 'orders', label: 'Test Orders' },
  { key: 'payments', label: 'Payments Ledger' },
  { key: 'vaccines', label: 'Vaccines' },
  { key: 'notifications', label: 'Notifications' },
  { key: 'audit_logs', label: 'Audit Logs' }
];

const ADJUSTABLE_EDIT_FIELDS = {
  reports: [
    { key: 'test_name', label: 'Test Name', type: 'text', required: true },
    { key: 'category', label: 'Category', type: 'text', required: true },
    { key: 'diagnostic_center', label: 'Diagnostic Center', type: 'text' },
    { key: 'doctor', label: 'Referring Doctor', type: 'text' },
    { key: 'notes', label: 'Notes', type: 'text' }
  ],
  connections: [
    { key: 'status', label: 'Status (pending|active|rejected|revoked|expired)', type: 'text', required: true },
    { key: 'request_note', label: 'Request Note', type: 'text' },
    { key: 'revocation_reason', label: 'Revocation Reason', type: 'text' }
  ],
  prescriptions: [
    { key: 'title', label: 'Title', type: 'text', required: true },
    { key: 'status', label: 'Status (active|archived)', type: 'text', required: true },
    { key: 'notes', label: 'Notes', type: 'text' }
  ],
  referrals: [
    { key: 'test_name', label: 'Test Name', type: 'text', required: true },
    { key: 'test_category', label: 'Category', type: 'text' },
    { key: 'diagnostic_center', label: 'Diagnostic Center Name', type: 'text' },
    { key: 'status', label: 'Status', type: 'text' },
    { key: 'doctor_notes', label: 'Doctor Notes', type: 'text' }
  ],
  catalog: [
    { key: 'center_user_id', label: 'Center User UUID', type: 'text', required: true, createOnly: true },
    { key: 'test_name', label: 'Test Name', type: 'text', required: true },
    { key: 'test_category', label: 'Category', type: 'text' },
    { key: 'base_price', label: 'Base Price', type: 'number', required: true },
    { key: 'turnaround_hours', label: 'Turnaround Hours', type: 'number' }
  ],
  orders: [
    { key: 'test_name', label: 'Test Name', type: 'text', required: true },
    { key: 'total_price', label: 'Total Price', type: 'number' },
    { key: 'clinical_notes', label: 'Clinical Notes', type: 'text' },
    { key: 'patient_notes', label: 'Patient Notes', type: 'text' }
  ],
  vaccines: [
    { key: 'user_id', label: 'Patient UUID', type: 'text', required: true, createOnly: true },
    { key: 'vaccine_name', label: 'Vaccine Name', type: 'text', required: true },
    { key: 'dose_label', label: 'Dose Label', type: 'text', required: true },
    { key: 'date_given', label: 'Date Given (YYYY-MM-DD)', type: 'date', required: true },
    { key: 'provider_center', label: 'Clinic / Center', type: 'text' },
    { key: 'status', label: 'Status (Completed|Upcoming|Reminder Set)', type: 'text' }
  ],
  notifications: [
    { key: 'user_id', label: 'Recipient User UUID', type: 'text', required: true },
    { key: 'title', label: 'Title', type: 'text', required: true },
    { key: 'description', label: 'Description', type: 'text', required: true },
    { key: 'category', label: 'Category', type: 'text', required: true }
  ]
};

export default function AdminPlatformDataPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(
    RESOURCE_TABS.some(t => t.key === initialTab) ? initialTab : 'orders'
  );
  const { isSupabaseConfigured, showToast } = useApp();

  const [records, setRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Create / Edit / Delete modals
  const [crudModal, setCrudModal] = useState(null); // { mode: 'create'|'edit', record }
  const [formState, setFormState] = useState({});
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  // Payment Adjustment / Reversal modal (for Orders / Payments)
  const [adjOrder, setAdjOrder] = useState(null);
  const [adjType, setAdjType] = useState('adjustment');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjMethod, setAdjMethod] = useState('other');
  const [adjReason, setAdjReason] = useState('');

  // Document preview
  const [previewState, setPreviewState] = useState({
    isOpen: false,
    title: '',
    signedUrl: null,
    downloadUrl: null,
    fileType: 'PDF',
    fileName: 'document.pdf',
    isLoading: false,
    error: null
  });

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    const resolved = RESOURCE_TABS.some(t => t.key === paramTab) ? paramTab : 'orders';
    setActiveTab(resolved);
  }, [searchParams]);

  const loadResource = useCallback(async (tab = activeTab) => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await adminService.listPlatformResource(tab);
      setRecords(data.records || []);
    } catch (err) {
      showToast(err.message || `Failed to load ${tab}.`, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [activeTab, isSupabaseConfigured, showToast]);

  useEffect(() => {
    loadResource(activeTab);
  }, [activeTab, loadResource]);

  const handleTabSwitch = (key) => {
    setActiveTab(key);
    setSearchParams({ tab: key });
    setSearchQuery('');
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(row => JSON.stringify(row).toLowerCase().includes(q));
  }, [records, searchQuery]);

  const openCrudModal = (mode, record = {}) => {
    setCrudModal({ mode, record });
    const fields = ADJUSTABLE_EDIT_FIELDS[activeTab] || [];
    const nextState = {};
    fields.forEach(f => {
      nextState[f.key] = record[f.key] ?? '';
    });
    setFormState(nextState);
  };

  const handleSaveCrud = async (e) => {
    e.preventDefault();
    if (!crudModal) return;
    setIsSaving(true);
    try {
      if (crudModal.mode === 'create') {
        await adminService.createPlatformRecord(activeTab, formState);
        showToast('Record created and audited cleanly.', 'success');
      } else {
        await adminService.updatePlatformRecord(activeTab, crudModal.record.id, formState);
        showToast('Record updated and audited cleanly.', 'success');
      }
      setCrudModal(null);
      await loadResource(activeTab);
    } catch (err) {
      showToast(err.message || 'Operation failed.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteRecord = (row) => {
    setDeleteTarget(row);
  };

  const confirmDeleteRecord = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    try {
      await adminService.deletePlatformRecord(activeTab, deleteTarget.id);
      setDeleteTarget(null);
      await loadResource(activeTab);
      showToast('Record removed cleanly.', 'info');
    } catch (err) {
      showToast(err.message || 'Delete failed.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePreviewFile = async (row) => {
    const filePath = row.file_path || row.storage_path || row.attachment_path;
    if (!filePath) return;
    const derivedName = filePath.split('/').pop() || 'document.pdf';
    setPreviewState({
      isOpen: true,
      title: row.test_name || row.title || row.vaccine_name || 'Private Storage File',
      signedUrl: null,
      downloadUrl: null,
      fileType: row.file_type || 'PDF',
      fileName: derivedName,
      isLoading: true,
      error: null
    });
    try {
      const kind = row.storage_path ? 'prescription' : filePath.includes('/diagnostic/') ? 'diagnostic' : 'report';
      const { signedUrl, downloadUrl } = await storageService.getAuthorizedSignedUrls(filePath, {
        kind,
        downloadFileName: derivedName
      });
      if (!signedUrl) throw new Error('Unable to authorize preview.');
      setPreviewState(prev => ({ ...prev, isLoading: false, signedUrl, downloadUrl }));
    } catch (err) {
      setPreviewState(prev => ({ ...prev, isLoading: false, error: err.message || 'Unable to authorize preview.' }));
    }
  };

  const handleSubmitAdjustment = async (e) => {
    e.preventDefault();
    if (!adjOrder) return;
    setIsSaving(true);
    try {
      await adminService.recordPaymentAdjustment({
        orderId: adjOrder.id,
        transactionType: adjType,
        amount: Number(adjAmount),
        paymentMethod: adjMethod,
        notes: adjReason.trim()
      });
      setAdjOrder(null);
      setAdjAmount('');
      setAdjReason('');
      await loadResource(activeTab);
      showToast('Immutable financial adjustment/reversal recorded cleanly.', 'success');
    } catch (err) {
      showToast(err.message || 'Financial correction failed.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const canCreate = ['catalog', 'vaccines', 'notifications'].includes(activeTab);
  const canEdit = Boolean(ADJUSTABLE_EDIT_FIELDS[activeTab]);
  const isImmutableLedger = activeTab === 'payments' || activeTab === 'audit_logs';

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Platform Data Governance
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Inspect and administer clinical reports, referrals, orders, catalogs, immutable financial ledgers, and audit trails.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={() => loadResource(activeTab)} className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>
          {canCreate && (
            <button type="button" onClick={() => openCrudModal('create')} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
              <Plus size={14} />
              <span>Add Record</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Switcher */}
      <div className="card" style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          {RESOURCE_TABS.map(tab => (
            <button
              key={tab.key}
              type="button"
              onClick={() => handleTabSwitch(tab.key)}
              className={`btn btn-sm ${activeTab === tab.key ? 'btn-brand' : 'btn-secondary'}`}
              style={{ minHeight: '34px', fontSize: '12px' }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              type="text"
              className="input"
              style={{ paddingLeft: '36px' }}
              placeholder={`Search across ${filteredRecords.length} ${activeTab.replace(/_/g, ' ')} rows...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {isImmutableLedger && (
            <span className="badge badge-attention" style={{ gap: '5px' }}>
              <Lock size={12} />
              Immutable Audit / Payment Ledger (Use Adjustment Entries on Orders)
            </span>
          )}
        </div>
      </div>

      {/* Records List */}
      <div className="card" style={{ padding: '16px' }}>
        {isLoading ? (
          <SkeletonLoader height="200px" />
        ) : filteredRecords.length > 0 ? (
          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--cream-border)', textAlign: 'left', color: 'var(--dark-muted)' }}>
                  <th style={{ padding: '8px' }}>Primary Summary</th>
                  <th style={{ padding: '8px' }}>Associations / Details</th>
                  <th style={{ padding: '8px' }}>Status / Values</th>
                  <th style={{ padding: '8px' }}>Timestamp</th>
                  <th style={{ padding: '8px' }}>Admin Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRecords.map(row => {
                  const primaryTitle =
                    row.test_name || row.center_name || row.full_name || row.title || row.vaccine_name || row.receipt_number || row.action || row.id;
                  const subtitle =
                    row.patientName || row.userName || row.actorName || row.email || row.doctor_code || row.center_code || row.entity_type || '';
                  const secondaryInfo =
                    row.centerLabel || row.doctorLabel || row.category || row.specialization || row.description || row.notes || row.dose_label || '';
                  const fileKey = row.file_path || row.storage_path || row.attachment_path;
                  const rowDate = row.paid_at || row.test_date || row.referral_date || row.date_given || row.created_at;

                  return (
                    <tr key={row.id} style={{ borderBottom: '1px solid var(--cream-light)' }}>
                      <td style={{ padding: '9px 8px' }}>
                        <div style={{ fontWeight: 700, color: 'var(--black)' }}>{primaryTitle}</div>
                        <div style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                          {String(row.id).slice(0, 12)}...
                        </div>
                      </td>
                      <td style={{ padding: '9px 8px' }}>
                        <div style={{ fontWeight: 600 }}>{subtitle}</div>
                        {secondaryInfo && <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{String(secondaryInfo).slice(0, 80)}</div>}
                      </td>
                      <td style={{ padding: '9px 8px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-start' }}>
                          {(row.verification_status || row.status || row.payment_status || row.account_status || row.transaction_type) && (
                            <StatusBadge
                              status={row.verification_status || row.payment_status || row.status || row.account_status || row.transaction_type}
                              size="sm"
                            />
                          )}
                          {row.total_price !== undefined && (
                            <span style={{ fontSize: '11.5px', color: 'var(--charcoal)' }}>
                              Total: {Number(row.total_price).toFixed(2)} • Paid: {Number(row.paid_amount).toFixed(2)} • Due: {Number(row.due_amount).toFixed(2)}
                            </span>
                          )}
                          {row.amount !== undefined && (
                            <span style={{ fontSize: '12px', fontWeight: 700, color: Number(row.amount) < 0 ? '#8A2A1A' : 'var(--green-dark)' }}>
                              {Number(row.amount).toFixed(2)} ({row.payment_method})
                            </span>
                          )}
                          {row.base_price !== undefined && (
                            <span style={{ fontSize: '12px', fontWeight: 700 }}>{Number(row.base_price).toFixed(2)}</span>
                          )}
                        </div>
                      </td>
                      <td style={{ padding: '9px 8px' }}>{rowDate ? formatDisplayDate(String(rowDate).slice(0, 10)) : '—'}</td>
                      <td style={{ padding: '9px 8px' }}>
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                          {fileKey && (
                            <button type="button" onClick={() => handlePreviewFile(row)} className="btn btn-secondary btn-sm" title="Preview Document">
                              <Eye size={13} />
                            </button>
                          )}
                          {activeTab === 'orders' && (
                            <button
                              type="button"
                              onClick={() => {
                                setAdjOrder(row);
                                setAdjType('adjustment');
                                setAdjAmount('');
                                setAdjMethod('other');
                                setAdjReason('');
                              }}
                              className="btn btn-brand btn-sm"
                              title="Record Financial Adjustment or Reversal"
                            >
                              <DollarSign size={13} />
                            </button>
                          )}
                          {canEdit && (
                            <button type="button" onClick={() => openCrudModal('edit', row)} className="btn btn-secondary btn-sm" title="Edit Record">
                              <Edit3 size={13} />
                            </button>
                          )}
                          {canEdit && !isImmutableLedger && activeTab !== 'orders' && (
                            <button
                              type="button"
                              onClick={() => handleDeleteRecord(row)}
                              className="btn btn-secondary btn-sm"
                              style={{ color: '#8A2A1A' }}
                              title="Delete Record"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
            <Database size={28} style={{ margin: '0 auto 8px auto' }} />
            <p style={{ margin: 0 }}>No {activeTab.replace(/_/g, ' ')} records found.</p>
          </div>
        )}
      </div>

      {/* Generic Create/Edit Record Modal */}
      <Modal
        isOpen={Boolean(crudModal)}
        onClose={() => setCrudModal(null)}
        title={crudModal?.mode === 'create' ? `Create ${activeTab}` : `Edit ${activeTab}`}
        maxWidth="520px"
      >
        {crudModal && (
          <form onSubmit={handleSaveCrud} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {(ADJUSTABLE_EDIT_FIELDS[activeTab] || [])
              .filter(f => crudModal.mode === 'create' || !f.createOnly)
              .map(f => (
                <div key={f.key}>
                  <label htmlFor={`adm-f-${f.key}`} style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                    {f.label} {f.required ? '*' : ''}
                  </label>
                  <input
                    id={`adm-f-${f.key}`}
                    type={f.type || 'text'}
                    step={f.type === 'number' ? '0.01' : undefined}
                    required={Boolean(f.required)}
                    className="input"
                    value={formState[f.key] ?? ''}
                    onChange={(e) => setFormState(prev => ({ ...prev, [f.key]: e.target.value }))}
                  />
                </div>
              ))}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setCrudModal(null)} className="btn btn-secondary btn-sm">Cancel</button>
              <button type="submit" disabled={isSaving} className="btn btn-brand btn-sm">
                {isSaving ? <LoadingSpinner size="xs" color="#fff" /> : 'Save Record'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Immutable Financial Adjustment / Reversal Modal */}
      <Modal
        isOpen={Boolean(adjOrder)}
        onClose={() => setAdjOrder(null)}
        title="Record Financial Adjustment / Reversal"
        maxWidth="500px"
      >
        {adjOrder && (
          <form onSubmit={handleSubmitAdjustment} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', backgroundColor: 'var(--cream-light)', border: '1px solid var(--cream-border)', fontSize: '12.5px' }}>
              <div><strong>{adjOrder.test_name}</strong> — {adjOrder.patientName}</div>
              <div>Total: {Number(adjOrder.total_price).toFixed(2)} • Paid: {Number(adjOrder.paid_amount).toFixed(2)} • Due: {Number(adjOrder.due_amount).toFixed(2)}</div>
            </div>
            <div className="grid-3-col-responsive" style={{ gap: '10px' }}>
              <div>
                <label htmlFor="adj-type" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Entry Type</label>
                <select id="adj-type" className="input" value={adjType} onChange={(e) => setAdjType(e.target.value)}>
                  <option value="adjustment">Adjustment (+/-)</option>
                  <option value="reversal">Reversal (Negative Refund)</option>
                </select>
              </div>
              <div>
                <label htmlFor="adj-method" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Method</label>
                <select id="adj-method" className="input" value={adjMethod} onChange={(e) => setAdjMethod(e.target.value)}>
                  <option value="other">Other</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card / POS</option>
                  <option value="mobile_banking">Mobile Banking</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="online_gateway">Online Gateway</option>
                </select>
              </div>
              <div>
                <label htmlFor="adj-amount" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Amount *</label>
                <input id="adj-amount" type="number" step="0.01" required className="input" placeholder="e.g. 200.00 or -200.00" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} />
              </div>
            </div>
            <div>
              <label htmlFor="adj-reason" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>Mandatory Audit Reason *</label>
              <input id="adj-reason" type="text" required className="input" placeholder="Duplicate slip correction / refund note" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setAdjOrder(null)} className="btn btn-secondary btn-sm">Cancel</button>
              <button type="submit" disabled={isSaving} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
                {isSaving ? <LoadingSpinner size="xs" color="#fff" /> : 'Append Immutable Entry'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <DocumentPreviewModal
        isOpen={previewState.isOpen}
        onClose={() => setPreviewState(prev => ({ ...prev, isOpen: false }))}
        title={previewState.title}
        signedUrl={previewState.signedUrl}
        downloadUrl={previewState.downloadUrl}
        fileType={previewState.fileType}
        fileName={previewState.fileName}
        isLoading={previewState.isLoading}
        error={previewState.error}
      />

      <Modal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={`Confirm Delete (${activeTab})`}
        maxWidth="440px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.55 }}>
            Confirm deleting <strong>{deleteTarget?.test_name || deleteTarget?.title || deleteTarget?.vaccine_name || deleteTarget?.full_name || deleteTarget?.id}</strong>?
            This administrative action will be recorded in the audit log.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
            <button type="button" onClick={() => setDeleteTarget(null)} className="btn btn-secondary btn-sm" disabled={isSaving}>
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDeleteRecord}
              disabled={isSaving}
              className="btn btn-sm"
              style={{ backgroundColor: '#B83220', color: '#FFFFFF', border: 'none' }}
            >
              {isSaving ? 'Deleting...' : 'Confirm Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
