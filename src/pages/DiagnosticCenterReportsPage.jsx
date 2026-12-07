import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import {
  FileUp,
  Lock,
  CreditCard,
  Eye,
  Plus,
  Trash2,
  CheckCircle2,
  FileText
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import diagnosticOrdersService from '../services/diagnosticOrdersService';
import storageService from '../services/storageService';
import { validateDocumentFile } from '../services/ocr/imagePreprocessor';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import DocumentPreviewModal from '../components/DocumentPreviewModal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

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

const PARAMETER_STATUSES = ['Verified', 'Normal', 'Low', 'High', 'Borderline', 'Abnormal'];

function getTodayIsoLocal() {
  return new Date().toLocaleDateString('en-CA');
}

export default function DiagnosticCenterReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    user,
    diagnosticCenterProfile,
    diagnosticOrders,
    centerUploadedReports,
    refreshCareData,
    isLoadingData,
    showToast
  } = useApp();

  // Upload Report Modal state
  const [uploadingOrder, setUploadingOrder] = useState(null);
  const [testName, setTestName] = useState('');
  const [category, setCategory] = useState('General');
  const [testDate, setTestDate] = useState(getTodayIsoLocal());
  const [doctorName, setDoctorName] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [parameters, setParameters] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  // Document Preview Modal state
  const [previewState, setPreviewState] = useState({
    isOpen: false,
    title: '',
    subtitle: '',
    signedUrl: null,
    downloadUrl: null,
    fileType: 'PDF',
    fileName: 'diagnostic_report.pdf',
    isLoading: false,
    error: null
  });

  const isApproved = diagnosticCenterProfile?.verification_status === 'approved';
  const centerUserId = diagnosticCenterProfile?.user_id || user?.id;

  const readyToUploadOrders = useMemo(
    () =>
      (diagnosticOrders || []).filter(
        o =>
          o.payment_status === 'fully_paid' &&
          Number(o.due_amount) === 0 &&
          !o.medical_report_id &&
          o.order_status !== 'cancelled'
      ),
    [diagnosticOrders]
  );

  const paymentLockedOrders = useMemo(
    () =>
      (diagnosticOrders || []).filter(
        o =>
          (o.payment_status === 'unpaid' || o.payment_status === 'partially_paid') &&
          !o.medical_report_id &&
          o.order_status !== 'cancelled'
      ),
    [diagnosticOrders]
  );

  const openUploadModal = (order) => {
    setUploadingOrder(order);
    setTestName(order.test_name || '');
    setCategory(order.test_category || 'General');
    setTestDate(getTodayIsoLocal());
    setDoctorName(
      order.doctor ? `${order.doctor.professionalTitle || ''} ${order.doctor.fullName || ''}`.trim() : ''
    );
    setNotes('');
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setParameters([]);
  };

  useEffect(() => {
    if (!isApproved) return;
    const preOrderId = searchParams.get('orderId');
    if (preOrderId && readyToUploadOrders.length > 0) {
      const target = readyToUploadOrders.find(o => o.id === preOrderId);
      if (target) {
        openUploadModal(target);
      }
    }
  }, [isApproved, searchParams, readyToUploadOrders]);

  const handleAddParamRow = () => {
    setParameters(prev => [
      ...prev,
      { name: '', result: '', unit: '', reference: '', status: 'Normal' }
    ]);
  };

  const handleParamChange = (index, field, value) => {
    setParameters(prev => prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)));
  };

  const handleRemoveParamRow = (index) => {
    setParameters(prev => prev.filter((_, idx) => idx !== index));
  };

  const handlePublishReport = async (e) => {
    e.preventDefault();
    if (!uploadingOrder) return;

    if (uploadingOrder.payment_status !== 'fully_paid' || Number(uploadingOrder.due_amount) !== 0) {
      showToast('Payment must be Fully Paid before uploading a report.', 'error');
      return;
    }
    if (!selectedFile) {
      showToast('Select a PDF, JPG, or PNG diagnostic report document.', 'warning');
      return;
    }
    const todayIso = getTodayIsoLocal();
    if (!testDate || testDate > todayIso) {
      showToast('Select a valid test date on or before today.', 'warning');
      return;
    }

    setIsUploading(true);
    let uploadedFilePath = null;
    try {
      const uploadedFile = await diagnosticOrdersService.uploadReportFile(
        uploadingOrder.patient_id,
        centerUserId,
        uploadingOrder.id,
        selectedFile
      );
      uploadedFilePath = uploadedFile.storagePath;

      await diagnosticOrdersService.submitUploadedReport({
        orderId: uploadingOrder.id,
        testName: testName.trim() || uploadingOrder.test_name,
        category,
        testDate,
        doctorName: doctorName.trim(),
        notes: notes.trim(),
        storagePath: uploadedFile.storagePath,
        fileType: uploadedFile.fileType,
        fileSize: uploadedFile.fileSize,
        parameters: parameters.filter(p => p.name.trim() && p.result.trim())
      });

      await refreshCareData();
      setUploadingOrder(null);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setSearchParams({});
      showToast('Verified diagnostic report uploaded and delivered to patient chart!', 'success');
    } catch (err) {
      if (uploadedFilePath) {
        await storageService.deleteReportFile(uploadedFilePath).catch(() => {});
      }
      showToast(err.message || 'Diagnostic report upload failed.', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const handlePreviewReport = async (report) => {
    const derivedName = report.file_path?.split('/').pop() || 'report.pdf';
    setPreviewState({
      isOpen: true,
      title: report.test_name,
      subtitle: `${report.patientName || 'Patient'} • ${formatDisplayDate(report.test_date)}`,
      signedUrl: null,
      downloadUrl: null,
      fileType: report.file_type || 'PDF',
      fileName: derivedName,
      isLoading: true,
      error: null
    });

    try {
      const { signedUrl, downloadUrl } = await storageService.getAuthorizedSignedUrls(report.file_path, {
        kind: 'diagnostic',
        downloadFileName: derivedName
      });
      if (!signedUrl) throw new Error('Unable to generate secure report preview.');
      setPreviewState(prev => ({ ...prev, isLoading: false, signedUrl, downloadUrl }));
    } catch (err) {
      setPreviewState(prev => ({
        ...prev,
        isLoading: false,
        error: err.message || 'Unable to generate secure report preview.'
      }));
    }
  };

  if (!isApproved && !isLoadingData) {
    return (
      <div className="card" style={{ maxWidth: '720px', margin: '0 auto', padding: '24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: 800, margin: '0 0 8px 0' }}>Center Verification Required</h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
          Report publishing unlocks once an administrator approves your diagnostic facility.
        </p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Upload & Published Diagnostic Reports
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Upload finalized reports strictly for Fully Paid orders. Published documents sync directly to the patient&apos;s vault and referring doctor.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/diagnostic-center/orders')}
          className="btn btn-secondary btn-sm"
          style={{ gap: '6px', minHeight: '40px' }}
        >
          <CreditCard size={14} />
          <span>View Payment Ledger</span>
        </button>
      </div>

      {/* Section 1: Fully Paid Orders Ready to Upload */}
      <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FileUp size={17} color="var(--green)" />
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Unlocked & Ready for Report Upload ({readyToUploadOrders.length})
            </h2>
          </div>
          <span className="badge badge-normal">Fully Paid Verification Passed</span>
        </div>

        {isLoadingData && readyToUploadOrders.length === 0 ? (
          <SkeletonLoader height="88px" />
        ) : readyToUploadOrders.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {readyToUploadOrders.map(ord => (
              <div
                key={ord.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--cream-border)',
                  backgroundColor: '#F1F8F3',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px'
                }}
              >
                <div>
                  <div style={{ fontWeight: 800, fontSize: '14.5px', color: 'var(--black)' }}>
                    {ord.test_name} — {ord.patientName}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    {ord.test_category} • Paid: <strong>{Number(ord.paid_amount).toFixed(2)}</strong> • Due:{' '}
                    <strong>0.00</strong>
                    {ord.doctor && ` • Referring Doctor: ${ord.doctor.professionalTitle || ''} ${ord.doctor.fullName}`}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openUploadModal(ord)}
                  className="btn btn-brand btn-sm"
                  style={{ gap: '6px' }}
                >
                  <FileUp size={14} />
                  <span>Upload Verified Report</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
            No pending paid orders waiting for a report upload.
          </p>
        )}
      </div>

      {/* Section 2: Payment-Locked Orders (Hard Payment Gate) */}
      {paymentLockedOrders.length > 0 && (
        <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Lock size={17} color="var(--orange-deep)" />
              <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                Payment-Locked Orders ({paymentLockedOrders.length})
              </h2>
            </div>
            <span className="badge badge-danger">Report Upload Disabled Until Fully Paid</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {paymentLockedOrders.map(ord => (
              <div
                key={ord.id}
                style={{
                  padding: '12px 14px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--cream-border)',
                  backgroundColor: 'var(--warm-white)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '10px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--black)' }}>
                      {ord.test_name} — {ord.patientName}
                    </span>
                    <StatusBadge status={ord.payment_status} size="sm" />
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '3px' }}>
                    Total: {Number(ord.total_price).toFixed(2)} • Paid: {Number(ord.paid_amount).toFixed(2)} •{' '}
                    <strong style={{ color: 'var(--orange-deep)' }}>
                      Remaining Due: {Number(ord.due_amount).toFixed(2)}
                    </strong>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/diagnostic-center/orders?orderId=${encodeURIComponent(ord.id)}`)}
                  className="btn btn-secondary btn-sm"
                  style={{ gap: '6px' }}
                >
                  <CreditCard size={14} />
                  <span>Collect Remaining Due</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Section 3: Published Report History */}
      <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FileText size={17} color="var(--orange)" />
          <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
            Published Diagnostic Reports ({(centerUploadedReports || []).length})
          </h2>
        </div>

        {centerUploadedReports && centerUploadedReports.length > 0 ? (
          <div className="table-responsive">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr style={{ borderBottom: '1px solid var(--cream-border)', textAlign: 'left', color: 'var(--dark-muted)' }}>
                  <th style={{ padding: '8px' }}>Test Name</th>
                  <th style={{ padding: '8px' }}>Patient</th>
                  <th style={{ padding: '8px' }}>Category</th>
                  <th style={{ padding: '8px' }}>Test Date</th>
                  <th style={{ padding: '8px' }}>Markers</th>
                  <th style={{ padding: '8px' }}>Document</th>
                </tr>
              </thead>
              <tbody>
                {centerUploadedReports.map(rep => (
                  <tr key={rep.id} style={{ borderBottom: '1px solid var(--cream-light)' }}>
                    <td style={{ padding: '8px', fontWeight: 700, color: 'var(--black)' }}>{rep.test_name}</td>
                    <td style={{ padding: '8px' }}>{rep.patientName || 'Patient'}</td>
                    <td style={{ padding: '8px' }}>
                      <span className="badge badge-neutral">{rep.category}</span>
                    </td>
                    <td style={{ padding: '8px' }}>{formatDisplayDate(rep.test_date)}</td>
                    <td style={{ padding: '8px' }}>{(rep.test_results || []).length} markers</td>
                    <td style={{ padding: '8px' }}>
                      <button
                        type="button"
                        onClick={() => handlePreviewReport(rep)}
                        className="btn btn-secondary btn-sm"
                        style={{ gap: '5px', minHeight: '34px' }}
                      >
                        <Eye size={13} />
                        <span>Preview</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
            No diagnostic reports published by your facility yet.
          </p>
        )}
      </div>

      {/* Upload Report Modal */}
      <Modal
        isOpen={Boolean(uploadingOrder)}
        onClose={() => {
          setUploadingOrder(null);
          setSearchParams({});
        }}
        title="Upload Verified Diagnostic Report"
        maxWidth="640px"
      >
        {uploadingOrder && (
          <form onSubmit={handlePublishReport} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: '#F1F8F3',
                border: '1px solid #C8E2CF',
                fontSize: '12.5px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '6px'
              }}
            >
              <div>
                <strong>{uploadingOrder.patientName}</strong> • {uploadingOrder.test_name}
              </div>
              <StatusBadge status="fully_paid" size="sm" />
            </div>

            <div className="grid-2">
              <div>
                <label htmlFor="rep-test-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Report Test Name *
                </label>
                <input
                  id="rep-test-name"
                  type="text"
                  required
                  className="input"
                  value={testName}
                  onChange={(e) => setTestName(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="rep-category" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Category
                </label>
                <select
                  id="rep-category"
                  className="input"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {TEST_CATEGORIES.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label htmlFor="rep-test-date" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Test / Report Date *
                </label>
                <input
                  id="rep-test-date"
                  type="date"
                  required
                  max={getTodayIsoLocal()}
                  className="input"
                  value={testDate}
                  onChange={(e) => setTestDate(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="rep-doc-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                  Referring Physician (Optional)
                </label>
                <input
                  id="rep-doc-name"
                  type="text"
                  className="input"
                  placeholder="Dr. ..."
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label htmlFor="rep-file-input" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Report Document (PDF, JPG, PNG) *
              </label>
              <input
                ref={fileInputRef}
                id="rep-file-input"
                type="file"
                required
                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                className="input"
                onChange={async (e) => {
                  const chosen = e.target.files?.[0];
                  if (!chosen) {
                    setSelectedFile(null);
                    return;
                  }
                  try {
                    await validateDocumentFile(chosen);
                    setSelectedFile(chosen);
                  } catch (err) {
                    e.target.value = '';
                    setSelectedFile(null);
                    showToast(err.message || 'Invalid diagnostic report file.', 'error');
                  }
                }}
              />
            </div>

            <div>
              <label htmlFor="rep-notes" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Laboratory Summary / Technician Notes (Optional)
              </label>
              <input
                id="rep-notes"
                type="text"
                className="input"
                placeholder="Verified pathology / methodology notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>

            {/* Structured Test Parameters (Optional) */}
            <div style={{ borderTop: '1px solid var(--cream-border)', paddingTop: '10px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--black)' }}>
                  Structured Lab Parameters (Optional)
                </span>
                <button type="button" onClick={handleAddParamRow} className="btn btn-secondary btn-sm" style={{ gap: '4px', minHeight: '32px' }}>
                  <Plus size={13} />
                  <span>Add Marker</span>
                </button>
              </div>

              {parameters.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto' }}>
                  {parameters.map((param, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '6px', alignItems: 'center' }}>
                      <input
                        type="text"
                        className="input"
                        placeholder="Marker (HbA1c)"
                        value={param.name}
                        onChange={(e) => handleParamChange(idx, 'name', e.target.value)}
                      />
                      <input
                        type="text"
                        className="input"
                        placeholder="Value"
                        value={param.result}
                        onChange={(e) => handleParamChange(idx, 'result', e.target.value)}
                      />
                      <input
                        type="text"
                        className="input"
                        placeholder="Unit"
                        value={param.unit}
                        onChange={(e) => handleParamChange(idx, 'unit', e.target.value)}
                      />
                      <input
                        type="text"
                        className="input"
                        placeholder="Ref Range"
                        value={param.reference}
                        onChange={(e) => handleParamChange(idx, 'reference', e.target.value)}
                      />
                      <select
                        className="input"
                        value={param.status}
                        onChange={(e) => handleParamChange(idx, 'status', e.target.value)}
                      >
                        {PARAMETER_STATUSES.map(s => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleRemoveParamRow(idx)}
                        className="btn btn-secondary btn-sm"
                        aria-label="Remove marker row"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
              <button
                type="button"
                onClick={() => {
                  setUploadingOrder(null);
                  setSearchParams({});
                }}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button type="submit" disabled={isUploading} className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
                {isUploading ? <LoadingSpinner size="xs" color="#fff" /> : <CheckCircle2 size={14} />}
                <span>{isUploading ? 'Publishing Report...' : 'Publish Diagnostic Report'}</span>
              </button>
            </div>
          </form>
        )}
      </Modal>

      <DocumentPreviewModal
        isOpen={previewState.isOpen}
        onClose={() => setPreviewState(prev => ({ ...prev, isOpen: false }))}
        title={previewState.title}
        subtitle={previewState.subtitle}
        signedUrl={previewState.signedUrl}
        downloadUrl={previewState.downloadUrl}
        fileType={previewState.fileType}
        fileName={previewState.fileName}
        isLoading={previewState.isLoading}
        error={previewState.error}
      />
    </div>
  );
}
