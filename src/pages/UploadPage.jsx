import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  X,
  AlertCircle,
  FileCheck,
  Building2,
  Calendar,
  Layers,
  Info,
  Scan,
  Bell,
  Clock,
  ArrowRight,
  ShieldCheck,
  Camera,
  Plus,
  Trash2,
  Eye,
  AlertTriangle,
  Cpu,
  RefreshCw,
  FileCode,
  ChevronDown,
  ChevronUp,
  Download,
  ClipboardList
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import {
  processDocumentFile,
  processPrescriptionFile,
  isOcrSupported,
  isOcrConfigured,
  cancelCurrentOcr,
  cancelPrescriptionOcr
} from '../services/ocr';
import { loadPdfDocument } from '../services/ocr/pdfInputService';
import { isDateInFuture, getLocalTodayIso, SRS_LEAD_TIME_OPTIONS, formatDisplayDate } from '../utils/dateUtils';
import { exportUserDataToJson } from '../utils/dataExport';
import referralsService from '../services/referralsService';

const VAULT_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const STANDARD_CATEGORIES = [
  'Hematology',
  'Blood Panel',
  'Biochemistry',
  'Metabolic',
  'Diabetes',
  'Lipid Profile',
  'Renal Function',
  'Liver Function',
  'Thyroid Profile',
  'Endocrine',
  'Immunology',
  'Cardiology',
  'Imaging',
  'Urinalysis',
  'Microbiology',
  'Pathology',
  'General',
  'Other'
];

export default function UploadPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const referralIdParam = searchParams.get('referralId');
  const { addReport, addReminder, referrals, refreshCareData, showToast, isSupabaseConfigured, user } = useApp();
  const targetReferral = referralIdParam ? (referrals || []).find(r => r.id === referralIdParam) : null;
  const [referralSubmissionNote, setReferralSubmissionNote] = useState('');
  const [referralLinked, setReferralLinked] = useState(false);
  
  const fileInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const filePreviewUrlRef = useRef(null);

  // Tab: 'upload' or 'scan'
  const [activeTab, setActiveTab] = useState('upload');

  // File selection
  const [dragActive, setDragActive] = useState(false);
  const [rawFile, setRawFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState(null);
  const [selectedFileMeta, setSelectedFileMeta] = useState(null);
  const [pdfPageCount, setPdfPageCount] = useState(null);

  // OCR Processing Configuration & State
  const [documentMode, setDocumentMode] = useState('medical_report'); // 'medical_report' | 'prescription'
  const [ocrLanguage, setOcrLanguage] = useState('eng');
  const [isOcrRunning, setIsOcrRunning] = useState(false);
  const [ocrProgressPhase, setOcrProgressPhase] = useState('');
  const [ocrProgressPercent, setOcrProgressPercent] = useState(0);
  const [ocrPageStatus, setOcrPageStatus] = useState(null);
  const [ocrWarnings, setOcrWarnings] = useState([]);
  const [ocrRawText, setOcrRawText] = useState('');
  const [ocrPages, setOcrPages] = useState([]);
  const [ocrUnmatchedLines, setOcrUnmatchedLines] = useState([]);
  const [showRawTextPanel, setShowRawTextPanel] = useState(false);
  const [prescriptionReview, setPrescriptionReview] = useState(null);
  const [prescriptionConfirmed, setPrescriptionConfirmed] = useState(false);

  // Form Fields (Editable metadata)
  const [testType, setTestType] = useState('');
  const [category, setCategory] = useState('Hematology');
  const [testDate, setTestDate] = useState(getLocalTodayIso());
  const [diagnosticCenter, setDiagnosticCenter] = useState('');
  const [notes, setNotes] = useState('');
  const [doctorName, setDoctorName] = useState('');

  // Editable candidate parameters
  const [verificationParameters, setVerificationParameters] = useState([
    { id: `param-${Date.now()}-0`, name: '', result: '', unit: '', reference: '', status: 'Normal', ocrConfidence: null, pageNumber: 1 }
  ]);
  const [hasUserVerifiedValues, setHasUserVerifiedValues] = useState(false);

  // Persistence State
  const [isSaving, setIsSaving] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [lastUploadedId, setLastUploadedId] = useState(null);

  // Repeat Reminder State
  const [showReminderCard, setShowReminderCard] = useState(false);
  const [showReminderModal, setShowReminderModal] = useState(false);
  const [reminderConfig, setReminderConfig] = useState({
    testName: '',
    lastDate: getLocalTodayIso(),
    dueDate: '',
    formattedDueDate: '',
    reminderTime: '09:00 AM',
    reminderBefore: '1 week'
  });

  useEffect(() => {
    filePreviewUrlRef.current = filePreviewUrl;
  }, [filePreviewUrl]);

  // Clean up object URLs and cancel any running OCR strictly on unmount
  useEffect(() => {
    return () => {
      if (filePreviewUrlRef.current) {
        URL.revokeObjectURL(filePreviewUrlRef.current);
      }
      cancelCurrentOcr();
      cancelPrescriptionOcr();
    };
  }, []);

  // Pre-fill referral context when uploading directly for a doctor test referral
  useEffect(() => {
    if (!targetReferral) return;
    if (!testType && targetReferral.test_name) {
      setTestType(targetReferral.test_name);
    }
    if (!diagnosticCenter && targetReferral.diagnostic_center) {
      setDiagnosticCenter(targetReferral.diagnostic_center);
    }
    if (!doctorName && targetReferral.doctor) {
      setDoctorName(`${targetReferral.doctor.professionalTitle || ''} ${targetReferral.doctor.fullName || ''}`.trim());
    }
    if (targetReferral.test_category && STANDARD_CATEGORIES.includes(targetReferral.test_category)) {
      setCategory(targetReferral.test_category);
    }
  }, [targetReferral]);

  // Handle incoming file
  const processSelectedFile = async (file) => {
    if (!file) return;

    // 1. Validate file extension and MIME type
    const lowerName = (file.name || '').toLowerCase();
    const isExtendedRxImage =
      documentMode === 'prescription' &&
      (lowerName.endsWith('.webp') ||
        lowerName.endsWith('.bmp') ||
        lowerName.endsWith('.gif') ||
        ['image/webp', 'image/bmp', 'image/gif'].includes((file.type || '').toLowerCase()));
    const isVaultSupportedType =
      VAULT_MIME_TYPES.includes((file.type || '').toLowerCase()) ||
      lowerName.endsWith('.pdf') ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.png');
    const isAllowedType = isVaultSupportedType || isExtendedRxImage;

    if (!isAllowedType) {
      showToast(
        documentMode === 'prescription'
          ? 'Unsupported format. Please select a PDF, JPG, PNG, WEBP, BMP, or GIF document.'
          : 'Unsupported format for Health Vault reports. Please select a PDF, JPG, or PNG document.',
        'error'
      );
      return;
    }

    // 2. Validate file size (10 MB limit)
    if (file.size > MAX_FILE_SIZE_BYTES) {
      showToast(`File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds 10 MB limit.`, 'error');
      return;
    }

    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
      setFilePreviewUrl(null);
    }

    setRawFile(file);
    const isPdf = (file.type || '').toLowerCase().includes('pdf') || lowerName.endsWith('.pdf');

    setSelectedFileMeta({
      name: file.name,
      size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      type: isPdf ? 'PDF' : 'Image',
      uploadedAt: 'Today'
    });

    if (isPdf) {
      try {
        const pdfDoc = await loadPdfDocument(file);
        setPdfPageCount(pdfDoc.numPages);
      } catch {
        setPdfPageCount(null);
      }
    } else {
      setPdfPageCount(1);
      const url = URL.createObjectURL(file);
      setFilePreviewUrl(url);
    }

    // Reset previous extraction state for new file
    setOcrWarnings([]);
    setOcrRawText('');
    setOcrPages([]);
    setOcrUnmatchedLines([]);
    setHasUserVerifiedValues(false);
    setPrescriptionReview(null);
    setPrescriptionConfirmed(false);

    showToast(`Loaded "${file.name}" (${(file.size / (1024 * 1024)).toFixed(2)} MB)`, 'info');
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') setDragActive(true);
    else if (e.type === 'dragleave') setDragActive(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processSelectedFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileInputChange = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) {
      processSelectedFile(file);
    }
  };

  // Run Real In-Browser OCR Pipeline
  const handleRunOcrExtraction = async () => {
    if (!rawFile) {
      showToast('Please select or capture a medical document first.', 'warning');
      return;
    }

    if (isOcrRunning) return;

    setIsOcrRunning(true);
    setOcrProgressPercent(5);
    setOcrProgressPhase('Initializing in-browser OCR engine...');
    setOcrWarnings([]);

    try {
      const progressCallback = (p) => {
        if (p.phase) setOcrProgressPhase(p.phase);
        if (typeof p.progress === 'number') {
          setOcrProgressPercent(Math.round(p.progress * 100));
        }
        if (p.pageNumber && p.totalPages) {
          setOcrPageStatus(`Page ${p.pageNumber} of ${p.totalPages}`);
        }
      };

      if (documentMode === 'prescription') {
        const rxResult = await processPrescriptionFile(rawFile, {
          lang: ocrLanguage,
          onProgress: progressCallback
        });

        setPrescriptionReview(rxResult);
        setPrescriptionConfirmed(false);
        setOcrRawText(rxResult.rawText || '');
        setOcrWarnings(rxResult.warnings || []);

        if (rxResult.metadataCandidates?.doctorName && !doctorName) {
          setDoctorName(rxResult.metadataCandidates.doctorName);
        }
        if (rxResult.metadataCandidates?.clinicName && !diagnosticCenter) {
          setDiagnosticCenter(rxResult.metadataCandidates.clinicName);
        }
        if (rxResult.metadataCandidates?.prescriptionDate) {
          setTestDate(rxResult.metadataCandidates.prescriptionDate);
        }

        if (rxResult.recognizedLines?.length > 0) {
          showToast(
            `Extracted ${rxResult.recognizedLines.length} handwritten prescription line(s) for review (Avg Conf: ${rxResult.averageConfidence}%).`,
            rxResult.processingStatus === 'needs_review' ? 'warning' : 'success'
          );
        } else {
          showToast('Low handwriting legibility detected. Please review original prescription manually.', 'warning');
        }
        return;
      }

      const result = await processDocumentFile(rawFile, {
        lang: ocrLanguage,
        onProgress: progressCallback
      });

      // Populate metadata suggestions if available and not already set by user
      if (result.metadataCandidates?.reportTitle && !testType) {
        setTestType(result.metadataCandidates.reportTitle);
      }
      if (result.metadataCandidates?.diagnosticCenter && !diagnosticCenter) {
        setDiagnosticCenter(result.metadataCandidates.diagnosticCenter);
      }
      if (result.metadataCandidates?.testDate) {
        setTestDate(result.metadataCandidates.testDate);
      }

      // Populate candidate parameter rows
      if (result.resultCandidates && result.resultCandidates.length > 0) {
        setVerificationParameters(
          result.resultCandidates.map((cand, idx) => ({
            id: `param-${Date.now()}-${idx}`,
            name: cand.parameterName || '',
            result: String(cand.value || ''),
            unit: cand.unit || '',
            reference: cand.referenceRange || '',
            status: cand.reportedFlag || 'Normal',
            ocrConfidence: cand.ocrConfidence,
            pageNumber: cand.pageNumber || 1,
            sourceLine: cand.sourceLine || ''
          }))
        );
        showToast(`Extracted ${result.resultCandidates.length} candidate parameters from document.`, 'success');
      } else {
        // No structured rows found; preserve manual entry
        if (verificationParameters.length === 0 || !verificationParameters[0].name) {
          setVerificationParameters([
            { id: `param-${Date.now()}-0`, name: '', result: '', unit: '', reference: '', status: 'Normal', ocrConfidence: null, pageNumber: 1 }
          ]);
        }
        showToast('Text recognized, but no standard test rows matched. Review raw text below.', 'info');
      }

      setOcrRawText(result.rawText || '');
      setOcrPages(result.pages || []);
      setOcrUnmatchedLines(result.unmatchedLines || []);
      setOcrWarnings(result.warnings || []);
    } catch (err) {
      if (err.message && err.message.includes('cancelled')) {
        showToast('OCR operation cancelled.', 'info');
      } else {
        showToast(`OCR Notice: ${err.message}`, 'error');
        setOcrWarnings([err.message]);
      }
    } finally {
      setIsOcrRunning(false);
      setOcrProgressPercent(100);
      setOcrPageStatus(null);
    }
  };

  const handleCancelOcr = () => {
    if (documentMode === 'prescription') {
      cancelPrescriptionOcr();
    } else {
      cancelCurrentOcr();
    }
    setIsOcrRunning(false);
    setOcrProgressPhase('Cancelled');
    showToast('OCR process cancelled.', 'info');
  };

  const handlePrescriptionLineEdit = (lineIndex, newText) => {
    setPrescriptionReview((prev) => {
      if (!prev) return prev;
      const updatedLines = (prev.recognizedLines || []).map((l) =>
        l.lineIndex === lineIndex ? { ...l, text: newText } : l
      );
      return {
        ...prev,
        recognizedLines: updatedLines,
        rawText: updatedLines.map((l) => l.text).filter(Boolean).join('\n')
      };
    });
  };

  const handleExportPrescriptionReview = () => {
    if (!prescriptionConfirmed) {
      showToast('Please confirm you reviewed the extracted prescription text against the original image.', 'warning');
      return;
    }
    const bundle = {
      documentMode: 'prescription_human_verified_draft',
      verifiedAt: new Date().toISOString(),
      fileName: prescriptionReview?.fileName || selectedFileMeta?.name || 'prescription',
      averageConfidence: prescriptionReview?.averageConfidence ?? 0,
      doctorName: doctorName.trim() || null,
      clinicName: diagnosticCenter.trim() || null,
      prescriptionDate: testDate || null,
      verifiedRawText: ocrRawText,
      lines: (prescriptionReview?.recognizedLines || []).map((l) => ({
        lineIndex: l.lineIndex,
        text: l.text,
        confidence: l.confidence,
        lowConfidence: l.lowConfidence
      }))
    };
    exportUserDataToJson(bundle, 'LabReportHub_Verified_Prescription_OCR');
    showToast('Downloaded human-verified prescription OCR draft JSON.', 'success');
  };

  // Parameter Editing
  const handleParamChange = (id, field, value) => {
    setVerificationParameters(prev =>
      prev.map(p => (p.id === id ? { ...p, [field]: value } : p))
    );
  };

  const handleAddParam = () => {
    setVerificationParameters(prev => [
      ...prev,
      { id: `param-${Date.now()}`, name: '', result: '', unit: '', reference: '', status: 'Normal', ocrConfidence: null, pageNumber: 1 }
    ]);
  };

  const handleRemoveParam = (id) => {
    setVerificationParameters(prev => prev.filter(p => p.id !== id));
  };

  // Save to Local JSON (available even before Supabase is connected)
  const handleExportLocalJson = () => {
    const validParams = verificationParameters.filter(p => p.name.trim() && p.result.trim());
    const dummyBundle = {
      user: user || { name: 'Verified Patient', email: 'offline@labreporthub.local' },
      reports: [
        {
          id: `draft-${Date.now()}`,
          testName: testType.trim() || 'Laboratory Report',
          category,
          date: formatDisplayDate(testDate),
          isoDate: testDate,
          diagnosticCenter: diagnosticCenter.trim() || 'Laboratory',
          doctor: doctorName.trim() || null,
          notes: notes.trim() || '',
          parameters: validParams
        }
      ],
      vaccines: [],
      reminders: []
    };
    exportUserDataToJson(dummyBundle, 'LabReportHub_Verified_Report');
    showToast('Downloaded verified report as JSON.', 'success');
  };

  // Explicit confirmation: save report and verified results to Supabase
  const handleConfirmAndSave = async () => {
    if (!testType.trim()) {
      showToast('Please enter or verify the Test Name (e.g. Complete Blood Count).', 'warning');
      return;
    }

    if (!diagnosticCenter.trim()) {
      showToast('Please enter or verify the Diagnostic Center / Laboratory name.', 'warning');
      return;
    }

    if (isDateInFuture(testDate)) {
      showToast('Test date cannot be in the future.', 'warning');
      return;
    }

    const validParams = verificationParameters.filter(p => p.name.trim() && p.result.trim());
    if (validParams.length === 0) {
      showToast('Please provide at least one complete test parameter (Name and Result value).', 'warning');
      return;
    }

    if (!hasUserVerifiedValues) {
      showToast('Please confirm the verification checkbox that you checked these values against your report.', 'warning');
      return;
    }

    if (!isSupabaseConfigured) {
      showToast('Supabase cloud backend is not configured yet. Saving to cloud requires credentials.', 'warning');
      return;
    }

    setIsSaving(true);

    try {
      const newId = `rep-${Date.now()}`;
      setLastUploadedId(newId);

      const reportPayload = {
        id: newId,
        testName: testType.trim(),
        shortName: testType.trim().split(' ')[0],
        category: category,
        date: formatDisplayDate(testDate),
        isoDate: testDate,
        diagnosticCenter: diagnosticCenter.trim(),
        fileType: selectedFileMeta?.type || 'PDF',
        fileSize: selectedFileMeta?.size || 'N/A',
        status: 'Available',
        doctor: doctorName.trim() || 'Attending Physician',
        notes: notes.trim() || '',
        ocrStatus: 'ocr_verified',
        parameters: validParams.map(p => ({
          name: p.name.trim(),
          result: p.result.trim(),
          unit: p.unit.trim(),
          reference: p.reference.trim(),
          status: p.status
        }))
      };

      const createdReport = await addReport(reportPayload, rawFile);
      const savedReportId = createdReport?.id || null;
      setLastUploadedId(savedReportId);

      if (targetReferral && savedReportId) {
        try {
          await referralsService.attachReport({
            referralId: targetReferral.id,
            medicalReportId: savedReportId,
            patientNote: referralSubmissionNote.trim()
          });
          await refreshCareData();
          setReferralLinked(true);
          showToast(`Report archived and linked to referral "${targetReferral.test_name}". Referring doctor notified.`, 'success', 4500);
        } catch (linkErr) {
          showToast(`Report saved, but linking to referral failed: ${linkErr.message}`, 'warning', 5000);
        }
      } else {
        showToast('Report verified and archived in your health vault!', 'success');
      }

      setUploadSuccess(true);
      setShowReminderCard(true);

      // Prep reminder prompt using local calendar math to avoid timezone day-shifts
      const [baseYear, baseMonth, baseDay] = String(testDate).split('-').map(Number);
      const nextDue = new Date(baseYear, (baseMonth || 1) - 1, baseDay || 1);
      nextDue.setMonth(nextDue.getMonth() + 3);
      const nextDueIso = `${nextDue.getFullYear()}-${String(nextDue.getMonth() + 1).padStart(2, '0')}-${String(nextDue.getDate()).padStart(2, '0')}`;

      setReminderConfig({
        testName: testType.trim(),
        lastDate: testDate,
        dueDate: nextDueIso,
        formattedDueDate: formatDisplayDate(nextDueIso),
        reminderTime: '09:00 AM',
        reminderBefore: '1 week'
      });
    } catch (err) {
      showToast('Error saving verified report: ' + err.message, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Save Reminder Handler
  const handleSaveReminder = async (e) => {
    e.preventDefault();
    if (!reminderConfig.dueDate) {
      showToast('Please select next test date.', 'warning');
      return;
    }

    try {
      await addReminder({
        id: `rem-test-${Date.now()}`,
        type: 'test',
        title: reminderConfig.testName,
        category: 'Test Reminder',
        description: `Repeat follow-up for ${reminderConfig.testName}`,
        dueDate: reminderConfig.dueDate,
        formattedDueDate: reminderConfig.formattedDueDate || formatDisplayDate(reminderConfig.dueDate),
        reminderTime: reminderConfig.reminderTime,
        reminderBefore: reminderConfig.reminderBefore,
        status: 'upcoming',
        reportId: lastUploadedId || null
      });

      setShowReminderCard(false);
      setShowReminderModal(false);
      showToast('Repeat test reminder scheduled.', 'success');
    } catch (err) {
      showToast('Failed to schedule reminder: ' + err.message, 'error');
    }
  };

  return (
    <div style={{ maxWidth: '920px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '22px' }}>
      
      {/* Page Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Upload & OCR Medical Report
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Private, in-browser optical recognition with mandatory patient verification. No document data leaves your device.
          </p>
        </div>

        {/* Tab Toggle */}
        <div style={{ display: 'flex', backgroundColor: 'var(--cream)', padding: '3px', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)' }}>
          <button
            type="button"
            onClick={() => setActiveTab('upload')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: activeTab === 'upload' ? 'var(--white)' : 'transparent',
              color: activeTab === 'upload' ? 'var(--black)' : 'var(--graphite)',
              fontWeight: activeTab === 'upload' ? 700 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: activeTab === 'upload' ? 'var(--shadow-sm)' : 'none'
            }}
          >
            <UploadCloud size={15} />
            <span>Document File</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('scan')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: activeTab === 'scan' ? 'var(--white)' : 'transparent',
              color: activeTab === 'scan' ? 'var(--black)' : 'var(--graphite)',
              fontWeight: activeTab === 'scan' ? 700 : 500,
              fontSize: '13px',
              cursor: 'pointer',
              boxShadow: activeTab === 'scan' ? 'var(--shadow-sm)' : 'none'
            }}
          >
            <Camera size={15} />
            <span>Camera Capture</span>
          </button>
        </div>
      </div>

      {/* Backend Status Notice */}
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
            <strong>In-Browser OCR Available:</strong> Optical character recognition runs completely in your browser without requiring a backend. Cloud persistence to Supabase requires configuring your project credentials. You can inspect results and download a local copy anytime.
          </div>
        </div>
      )}

      {/* Referral Upload Context Banner */}
      {targetReferral && (
        <div
          className="card"
          style={{
            padding: '14px 18px',
            backgroundColor: 'var(--orange-subtle)',
            border: '1px solid rgba(212, 106, 31, 0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <ClipboardList size={17} color="var(--orange)" />
              <span style={{ fontSize: '13.5px', fontWeight: 800, color: 'var(--black)' }}>
                Submitting Result for Test Referral: {targetReferral.test_name}
              </span>
            </div>
            <span className="badge badge-attention" style={{ fontSize: '11px' }}>
              Requested by {targetReferral.doctor ? `${targetReferral.doctor.professionalTitle} ${targetReferral.doctor.fullName}` : 'Your Doctor'}
            </span>
          </div>
          {targetReferral.instructions && (
            <div style={{ fontSize: '12px', color: 'var(--graphite)' }}>
              <strong>Instructions:</strong> {targetReferral.instructions}
            </div>
          )}
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="ref-patient-note" style={{ fontSize: '12px' }}>
              Optional Note for Referring Doctor
            </label>
            <input
              id="ref-patient-note"
              type="text"
              className="input-field"
              placeholder="e.g. Fasting sample taken at 8:00 AM"
              value={referralSubmissionNote}
              onChange={(e) => setReferralSubmissionNote(e.target.value)}
              style={{ padding: '7px 12px', fontSize: '13px' }}
            />
          </div>
        </div>
      )}

      {/* Non-Diagnostic Safety Notice */}
      <div className="disclaimer-banner" style={{ margin: 0 }}>
        <Info size={16} color="var(--orange)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Patient Verification Rule:</strong> Optical character recognition is an extraction aid and can make errors on imperfect scans or specialized fonts. Always verify each extracted candidate parameter against your original physical report. LabReportHub does not provide clinical diagnoses.
        </span>
      </div>

      {/* Upload Success Banner */}
      {uploadSuccess && (
        <div
          style={{
            backgroundColor: 'var(--green-soft)',
            border: '1px solid var(--green-border)',
            borderRadius: 'var(--radius-lg)',
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            animation: 'fadeIn 0.3s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: 38,
                height: 38,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--green)',
                color: 'var(--white)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <CheckCircle2 size={22} />
            </div>
            <div>
              <h4 style={{ fontSize: '14.5px', fontWeight: 700, color: 'var(--green-dark)', margin: 0 }}>
                Report Verified and Saved Successfully
              </h4>
              <p style={{ fontSize: '12.5px', color: 'var(--green-dark)', opacity: 0.9, margin: 0 }}>
                {referralLinked
                  ? 'Document archived in your repository and attached to your doctor test referral.'
                  : 'Document archived in your private health repository. Test parameters indexed for historical comparison.'}
              </p>
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {referralLinked && (
              <button
                onClick={() => navigate('/referrals')}
                className="btn btn-brand btn-sm"
              >
                Back to Requested Tests
              </button>
            )}
            <button
              onClick={() => navigate('/reports')}
              className="btn btn-success btn-sm"
            >
              View in My Reports
            </button>
          </div>
        </div>
      )}

      {/* Repeat Test Reminder Card */}
      {showReminderCard && (
        <div
          className="card"
          style={{
            padding: '18px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            animation: 'fadeIn 0.3s ease'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--yellow-soft)',
                color: 'var(--yellow-dark)',
                border: '1px solid var(--yellow-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              <Bell size={20} strokeWidth={2.2} />
            </div>
            <div>
              <h4 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                Schedule a repeat test reminder?
              </h4>
              <p style={{ fontSize: '13px', color: 'var(--dark-muted)', margin: '2px 0 0 0' }}>
                Set an advance notification for when your physician recommended repeating this lab test.
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              type="button"
              onClick={() => setShowReminderCard(false)}
              className="btn btn-secondary btn-sm"
            >
              Skip
            </button>
            <button
              type="button"
              onClick={() => setShowReminderModal(true)}
              className="btn btn-brand btn-sm"
              style={{ gap: '6px' }}
            >
              <Bell size={14} />
              <span>Set Reminder</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP A & B: FILE SELECTION & OCR CONTROLS */}
      <div className="card" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '14px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ width: 22, height: 22, borderRadius: '50%', backgroundColor: 'var(--orange)', color: '#fff', fontSize: '12px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>1</span>
            Select Document & Run Local OCR
          </h2>

          {/* Document Type Recognition Path Switcher */}
          <div
            role="radiogroup"
            aria-label="Document OCR recognition mode"
            style={{
              display: 'inline-flex',
              backgroundColor: 'var(--cream)',
              padding: '3px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--cream-border)',
              flexWrap: 'wrap'
            }}
          >
            <button
              type="button"
              role="radio"
              aria-checked={documentMode === 'medical_report'}
              onClick={() => {
                setDocumentMode('medical_report');
                setPrescriptionReview(null);
                setPrescriptionConfirmed(false);
                setOcrWarnings([]);
              }}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: documentMode === 'medical_report' ? 'var(--white)' : 'transparent',
                color: documentMode === 'medical_report' ? 'var(--black)' : 'var(--graphite)',
                fontWeight: documentMode === 'medical_report' ? 700 : 500,
                fontSize: '12.5px',
                cursor: 'pointer',
                boxShadow: documentMode === 'medical_report' ? 'var(--shadow-sm)' : 'none'
              }}
            >
              Medical Report (Lab / PDF)
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={documentMode === 'prescription'}
              onClick={() => {
                setDocumentMode('prescription');
                setOcrWarnings([]);
                setOcrRawText('');
                setOcrUnmatchedLines([]);
              }}
              style={{
                padding: '6px 12px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: documentMode === 'prescription' ? 'var(--white)' : 'transparent',
                color: documentMode === 'prescription' ? 'var(--black)' : 'var(--graphite)',
                fontWeight: documentMode === 'prescription' ? 700 : 500,
                fontSize: '12.5px',
                cursor: 'pointer',
                boxShadow: documentMode === 'prescription' ? 'var(--shadow-sm)' : 'none'
              }}
            >
              Handwritten Prescription
            </button>
          </div>
        </div>

        {/* Hidden HTML Inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept={documentMode === 'prescription' ? '.pdf,.png,.jpg,.jpeg,.webp,.bmp,.gif,application/pdf,image/*' : '.pdf,.png,.jpg,.jpeg,application/pdf,image/*'}
          style={{ display: 'none' }}
          onChange={handleFileInputChange}
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          style={{ display: 'none' }}
          onChange={handleFileInputChange}
        />

        {/* Dropzone */}
        {!selectedFileMeta ? (
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => (activeTab === 'scan' ? cameraInputRef.current?.click() : fileInputRef.current?.click())}
            style={{
              border: `2px dashed ${dragActive ? 'var(--orange)' : 'var(--cream-dark)'}`,
              borderRadius: 'var(--radius-lg)',
              backgroundColor: dragActive ? 'var(--orange-subtle)' : 'var(--warm-white)',
              padding: '36px 20px',
              textAlign: 'center',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              marginBottom: '16px'
            }}
          >
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--cream)',
                color: 'var(--charcoal)',
                border: '1px solid var(--cream-dark)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 12px auto'
              }}
            >
              {activeTab === 'scan' ? <Camera size={26} strokeWidth={2.2} /> : <UploadCloud size={26} strokeWidth={2.2} />}
            </div>

            <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', marginBottom: '4px' }}>
              {activeTab === 'scan' ? 'Capture photo of paper report' : 'Drag & drop medical report here'}
            </h3>
            <p style={{ fontSize: '13px', color: 'var(--dark-muted)', marginBottom: '14px' }}>
              Select a PDF document or high-resolution photo (JPG, JPEG, PNG). Max 10 MB.
            </p>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
              >
                <UploadCloud size={14} />
                <span>Browse File (PDF / JPG / PNG)</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  cameraInputRef.current?.click();
                }}
              >
                <Camera size={14} />
                <span>Camera Capture</span>
              </button>
            </div>
          </div>
        ) : (
          <div
            style={{
              border: '1px solid var(--cream-border)',
              borderRadius: 'var(--radius-md)',
              padding: '14px 18px',
              backgroundColor: 'var(--cream-light)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '18px',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--orange-soft)',
                  color: 'var(--orange-deep)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <FileText size={24} />
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--black)' }}>
                  {selectedFileMeta.name}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--dark-muted)' }}>
                  {selectedFileMeta.size} • {selectedFileMeta.type} document {pdfPageCount ? `(${pdfPageCount} pages)` : ''}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {filePreviewUrl && (
                <a
                  href={filePreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  style={{ gap: '4px' }}
                >
                  <Eye size={13} />
                  <span>Preview</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
                  if (fileInputRef.current) fileInputRef.current.value = '';
                  if (cameraInputRef.current) cameraInputRef.current.value = '';
                  setRawFile(null);
                  setSelectedFileMeta(null);
                  setFilePreviewUrl(null);
                  setPdfPageCount(null);
                  setOcrRawText('');
                  setOcrPages([]);
                  setOcrUnmatchedLines([]);
                  setOcrWarnings([]);
                  setPrescriptionReview(null);
                  setPrescriptionConfirmed(false);
                  setHasUserVerifiedValues(false);
                }}
                className="btn btn-ghost btn-sm"
                style={{ color: '#C97A7A' }}
              >
                <X size={15} />
                <span>Change File</span>
              </button>
            </div>
          </div>
        )}

        {/* OCR Action Strip */}
        {selectedFileMeta && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '14px',
              padding: '14px',
              backgroundColor: 'var(--warm-white)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--cream-border)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <label htmlFor="ocr-lang-select" style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--charcoal)' }}>
                  Recognition Language:
                </label>
                <select
                  id="ocr-lang-select"
                  className="select-field"
                  style={{ padding: '5px 8px', fontSize: '12.5px', width: 'auto' }}
                  value={ocrLanguage}
                  onChange={(e) => setOcrLanguage(e.target.value)}
                  disabled={isOcrRunning}
                >
                  <option value="eng">English (eng)</option>
                  <option value="ben">Bengali (বাংলা - ben)</option>
                  <option value="eng+ben">English + Bengali (eng+ben)</option>
                </select>
              </div>

              <span style={{ fontSize: '11.5px', color: 'var(--dark-muted)' }}>
                Runs 100% in browser via WebAssembly
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {isOcrRunning ? (
                <button
                  type="button"
                  onClick={handleCancelOcr}
                  className="btn btn-secondary btn-sm"
                  style={{ color: '#C97A7A' }}
                >
                  <X size={14} />
                  <span>Cancel OCR</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleRunOcrExtraction}
                  className="btn btn-brand btn-sm"
                  style={{ gap: '6px' }}
                >
                  <Cpu size={14} />
                  <span>{documentMode === 'prescription' ? 'Analyze Prescription (OCR Review)' : 'Extract Report Data (OCR)'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Real Progress Bar */}
        {isOcrRunning && (
          <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', color: 'var(--charcoal)', fontWeight: 600 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <RefreshCw size={13} className="spin" />
                {ocrProgressPhase || 'Running local OCR...'}
              </span>
              <span>{ocrPageStatus ? `${ocrPageStatus} • ` : ''}{ocrProgressPercent}%</span>
            </div>
            <div style={{ width: '100%', height: '7px', backgroundColor: 'var(--cream)', borderRadius: '4px', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${ocrProgressPercent}%`,
                  backgroundColor: 'var(--orange)',
                  transition: 'width 0.25s ease'
                }}
              />
            </div>
          </div>
        )}

        {/* OCR Warnings */}
        {ocrWarnings.length > 0 && (
          <div
            style={{
              marginTop: '14px',
              padding: '10px 14px',
              backgroundColor: 'var(--yellow-soft)',
              border: '1px solid var(--yellow-border)',
              borderRadius: 'var(--radius-md)',
              fontSize: '12.5px',
              color: 'var(--yellow-dark)',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px'
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
            <div>
              {ocrWarnings.map((w, idx) => (
                <div key={idx}>{w}</div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* STEP C: PRESCRIPTION HUMAN REVIEW WORKSPACE OR REPORT EXTRACTION */}
      {documentMode === 'prescription' ? (
        <div className="card" style={{ padding: 'clamp(14px, 3.5vw, 24px)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: 22, height: 22, borderRadius: '50%', backgroundColor: 'var(--orange)', color: '#fff', fontSize: '12px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>2</span>
              Handwritten Prescription Review (Human Verification Required)
            </h2>
            {prescriptionReview && (
              <span
                className={`badge ${prescriptionReview.processingStatus === 'needs_review' ? 'badge-attention' : 'badge-normal'}`}
                style={{ fontSize: '11.5px' }}
              >
                Avg Confidence: {prescriptionReview.averageConfidence}%
              </span>
            )}
          </div>

          <div className="disclaimer-banner" style={{ marginBottom: '16px' }}>
            <ShieldCheck size={16} color="var(--orange)" style={{ flexShrink: 0 }} />
            <span>
              <strong>Medication Safety Guardrail:</strong> Handwriting OCR is strictly an extraction aid. Low-confidence spans are highlighted and no drug substitutions, dosages, or clinical orders are generated automatically.
            </span>
          </div>

          {prescriptionReview?.lowConfidenceBanner && (
            <div
              style={{
                marginBottom: '16px',
                padding: '12px 14px',
                backgroundColor: '#FFF4E5',
                border: '1px solid #F2C99B',
                borderRadius: 'var(--radius-md)',
                color: '#7B3E09',
                fontSize: '13px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <span>{prescriptionReview.lowConfidenceBanner}</span>
            </div>
          )}

          {!prescriptionReview ? (
            <div style={{ padding: '24px', textAlign: 'center', backgroundColor: 'var(--warm-white)', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)', color: 'var(--text-secondary)', fontSize: '13px' }}>
              Select a prescription image (JPG, PNG, WEBP, GIF, BMP, or PDF) above and click <strong>Analyze Prescription (OCR Review)</strong> to inspect line crops and verify handwritten text.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
              <div className="grid-2-col-responsive" style={{ alignItems: 'start' }}>
                {/* Left: Original Prescription Image Preview */}
                <div style={{ border: '1px solid var(--cream-border)', borderRadius: 'var(--radius-md)', padding: '12px', backgroundColor: 'var(--warm-white)' }}>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--black)', marginBottom: '8px' }}>
                    Original Uploaded Prescription
                  </div>
                  {filePreviewUrl ? (
                    <img
                      src={filePreviewUrl}
                      alt="Original uploaded medical prescription"
                      style={{ width: '100%', maxHeight: '420px', objectFit: 'contain', borderRadius: '6px', backgroundColor: '#fff' }}
                    />
                  ) : (
                    <div style={{ padding: '24px', textAlign: 'center', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
                      PDF prescription loaded ({selectedFileMeta?.name}).
                    </div>
                  )}
                </div>

                {/* Right: Detected Metadata & Line-by-Line Crops */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor="rx-rev-doctor">Detected Prescriber Name (Editable)</label>
                    <input
                      id="rx-rev-doctor"
                      type="text"
                      className="input-field"
                      placeholder="Verify prescriber from original sheet..."
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                    />
                  </div>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor="rx-rev-clinic">Clinic / Facility (Editable)</label>
                    <input
                      id="rx-rev-clinic"
                      type="text"
                      className="input-field"
                      placeholder="Verify clinic / chamber..."
                      value={diagnosticCenter}
                      onChange={(e) => setDiagnosticCenter(e.target.value)}
                    />
                  </div>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor="rx-rev-raw">Raw Recognized Transcription (Editable)</label>
                    <textarea
                      id="rx-rev-raw"
                      rows={5}
                      className="input-field"
                      style={{ fontFamily: 'monospace', fontSize: '12px' }}
                      value={ocrRawText}
                      onChange={(e) => setOcrRawText(e.target.value)}
                      placeholder="No confident text extracted — review original image manually."
                    />
                  </div>
                </div>
              </div>

              {/* Recognized Lines Beside Cropped Regions */}
              {prescriptionReview.recognizedLines?.length > 0 && (
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--black)', marginBottom: '10px' }}>
                    Line Regions & Extracted Candidates ({prescriptionReview.recognizedLines.length})
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {prescriptionReview.recognizedLines.map((line) => (
                      <div
                        key={line.lineIndex}
                        style={{
                          padding: '12px',
                          borderRadius: 'var(--radius-md)',
                          border: `1px solid ${line.lowConfidence ? '#F2C99B' : 'var(--cream-border)'}`,
                          backgroundColor: line.lowConfidence ? '#FFFDF8' : 'var(--warm-white)',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '8px'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                          <span style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--charcoal)' }}>
                            Line #{line.lineIndex}
                          </span>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {line.dosageCandidate && <span className="badge badge-neutral" style={{ fontSize: '10.5px' }}>Dose: {line.dosageCandidate}</span>}
                            {line.frequencyCandidate && <span className="badge badge-neutral" style={{ fontSize: '10.5px' }}>Freq: {line.frequencyCandidate}</span>}
                            {line.durationCandidate && <span className="badge badge-neutral" style={{ fontSize: '10.5px' }}>Dur: {line.durationCandidate}</span>}
                            <span className={`badge ${line.lowConfidence ? 'badge-attention' : 'badge-normal'}`} style={{ fontSize: '10.5px' }}>
                              {line.confidence}% {line.lowConfidence ? '• Low Confidence' : ''}
                            </span>
                          </div>
                        </div>

                        {line.cropDataUrl && (
                          <img
                            src={line.cropDataUrl}
                            alt={`Cropped region for line ${line.lineIndex}`}
                            style={{ maxHeight: '64px', maxWidth: '100%', objectFit: 'contain', alignSelf: 'flex-start', border: '1px solid var(--cream-border)', borderRadius: '4px', backgroundColor: '#fff' }}
                          />
                        )}

                        <input
                          type="text"
                          className="input-field"
                          value={line.text}
                          onChange={(e) => handlePrescriptionLineEdit(line.lineIndex, e.target.value)}
                          aria-label={`Edit transcription for line ${line.lineIndex}`}
                          style={{ fontSize: '13px' }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Explicit Human Verification & Safe Local Export */}
              <div style={{ padding: '14px 16px', backgroundColor: 'var(--cream-light)', borderRadius: 'var(--radius-md)', border: '1px solid var(--cream-border)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={prescriptionConfirmed}
                    onChange={(e) => setPrescriptionConfirmed(e.target.checked)}
                    style={{ width: '17px', height: '17px', marginTop: '2px', accentColor: 'var(--orange)' }}
                  />
                  <span style={{ fontSize: '13px', color: 'var(--black)', lineHeight: 1.45 }}>
                    <strong>Human Review Confirmation:</strong> I confirm I checked this raw text and any candidate medication lines against the original physical prescription image.
                  </span>
                </label>

                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    Prescriptions are never converted into medication orders automatically.
                  </span>
                  <button
                    type="button"
                    disabled={!prescriptionConfirmed}
                    onClick={handleExportPrescriptionReview}
                    className="btn btn-brand btn-sm"
                    style={{ gap: '6px' }}
                  >
                    <Download size={14} />
                    <span>Download Verified Prescription JSON</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
      /* STEP C: EDITABLE METADATA & CANDIDATE TEST ROWS */
      <div className="card" style={{ padding: 'clamp(14px, 3.5vw, 24px)' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ width: 22, height: 22, borderRadius: '50%', backgroundColor: 'var(--orange)', color: '#fff', fontSize: '12px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>2</span>
          Review & Verify Extracted Content
        </h2>

        {/* Report Metadata Inputs */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '22px' }}>
          
          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="upload-test-type">
              Test Name / Report Title *
            </label>
            <input
              id="upload-test-type"
              type="text"
              placeholder="e.g. Complete Blood Count (CBC)"
              className="input-field"
              value={testType}
              onChange={(e) => setTestType(e.target.value)}
              required
            />
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="upload-category">
              Diagnostic Category
            </label>
            <select
              id="upload-category"
              className="select-field"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {STANDARD_CATEGORIES.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="upload-date">
              Test Date (Cannot be future) *
            </label>
            <input
              id="upload-date"
              type="date"
              max={getLocalTodayIso()}
              className="input-field"
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
              required
            />
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="upload-center">
              Diagnostic Center / Laboratory *
            </label>
            <input
              id="upload-center"
              type="text"
              placeholder="e.g. Popular Diagnostic, Evercare, LabCorp"
              className="input-field"
              value={diagnosticCenter}
              onChange={(e) => setDiagnosticCenter(e.target.value)}
              required
            />
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="upload-doctor">
              Attending Physician (Optional)
            </label>
            <input
              id="upload-doctor"
              type="text"
              placeholder="e.g. Dr. Jane Smith"
              className="input-field"
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
            />
          </div>

          <div className="input-group" style={{ marginBottom: 0 }}>
            <label className="input-label" htmlFor="upload-notes">
              Notes (Optional)
            </label>
            <input
              id="upload-notes"
              type="text"
              placeholder="e.g. Fasting sample, 12 hours"
              className="input-field"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
        </div>

        {/* Candidate Parameter Rows Container */}
        <div style={{ marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '6px' }}>
            <h3 style={{ fontSize: '14.5px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Extracted Candidate Parameters ({verificationParameters.length})
            </h3>
            <span style={{ fontSize: '11.5px', color: 'var(--dark-muted)' }}>
              Check each parameter value and unit against your report
            </span>
          </div>

          {/* Desktop Table Presentation (>= 769px) */}
          <div className="desktop-table-view table-responsive">
            <table className="table-custom">
              <thead>
                <tr>
                  <th style={{ width: '28%' }}>Parameter</th>
                  <th style={{ width: '18%' }}>Result</th>
                  <th style={{ width: '14%' }}>Unit</th>
                  <th style={{ width: '18%' }}>Reference Range</th>
                  <th style={{ width: '12%' }}>Status</th>
                  <th style={{ width: '10%', textAlign: 'center' }}>Remove</th>
                </tr>
              </thead>
              <tbody>
                {verificationParameters.map((param) => (
                  <tr key={param.id}>
                    <td>
                      <input
                        type="text"
                        className="input-field"
                        value={param.name}
                        onChange={(e) => handleParamChange(param.id, 'name', e.target.value)}
                        placeholder="e.g. Hemoglobin"
                        style={{ padding: '6px 8px', fontSize: '12.5px' }}
                        required
                      />
                      {param.ocrConfidence !== null && (
                        <div style={{ fontSize: '10.5px', color: param.ocrConfidence < 70 ? 'var(--yellow-dark)' : 'var(--text-secondary)', marginTop: '2px' }}>
                          OCR Conf: {param.ocrConfidence}% {param.ocrConfidence < 70 ? '(Review carefully)' : ''}
                        </div>
                      )}
                    </td>
                    <td>
                      <input
                        type="text"
                        className="input-field"
                        value={param.result}
                        onChange={(e) => handleParamChange(param.id, 'result', e.target.value)}
                        placeholder="e.g. 14.2"
                        style={{ padding: '6px 8px', fontSize: '12.5px', fontWeight: 700 }}
                        required
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="input-field"
                        value={param.unit}
                        onChange={(e) => handleParamChange(param.id, 'unit', e.target.value)}
                        placeholder="e.g. g/dL"
                        style={{ padding: '6px 8px', fontSize: '12.5px' }}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="input-field"
                        value={param.reference}
                        onChange={(e) => handleParamChange(param.id, 'reference', e.target.value)}
                        placeholder="e.g. 13.8 - 17.2"
                        style={{ padding: '6px 8px', fontSize: '12.5px' }}
                      />
                    </td>
                    <td>
                      <select
                        className="select-field"
                        value={param.status}
                        onChange={(e) => handleParamChange(param.id, 'status', e.target.value)}
                        style={{ padding: '6px 6px', fontSize: '12px' }}
                      >
                        <option value="Normal">Normal</option>
                        <option value="Borderline">Borderline</option>
                        <option value="High">High</option>
                        <option value="Low">Low</option>
                        <option value="Abnormal">Abnormal</option>
                      </select>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={() => handleRemoveParam(param.id)}
                        className="btn btn-ghost btn-sm"
                        style={{ color: '#C97A7A', padding: '6px', minWidth: '36px', minHeight: '36px' }}
                        title="Delete parameter row"
                        aria-label={`Delete ${param.name || 'parameter'}`}
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Parameter Cards Presentation (< 769px) */}
          <div className="mobile-cards-view">
            {verificationParameters.map((param, pIdx) => (
              <div
                key={param.id}
                className="card"
                style={{
                  padding: '14px',
                  backgroundColor: 'var(--warm-white)',
                  border: '1px solid var(--cream-border)',
                  borderRadius: 'var(--radius-md)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        backgroundColor: 'var(--cream)',
                        color: 'var(--charcoal)',
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-full)'
                      }}
                    >
                      #{pIdx + 1}
                    </span>
                    {param.ocrConfidence !== null && (
                      <span
                        style={{
                          fontSize: '10.5px',
                          color: param.ocrConfidence < 70 ? 'var(--orange-deep)' : 'var(--green-dark)',
                          fontWeight: 600
                        }}
                      >
                        OCR: {param.ocrConfidence}%
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveParam(param.id)}
                    className="btn btn-ghost btn-sm"
                    style={{
                      color: '#C97A7A',
                      padding: '8px',
                      minWidth: '44px',
                      minHeight: '44px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    title="Delete parameter row"
                    aria-label={`Delete parameter #${pIdx + 1}`}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label" style={{ fontSize: '11.5px' }}>Parameter Name *</label>
                  <input
                    type="text"
                    className="input-field"
                    value={param.name}
                    onChange={(e) => handleParamChange(param.id, 'name', e.target.value)}
                    placeholder="e.g. Hemoglobin"
                    style={{ fontSize: '13px' }}
                    required
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" style={{ fontSize: '11.5px' }}>Measured Value *</label>
                    <input
                      type="text"
                      className="input-field"
                      value={param.result}
                      onChange={(e) => handleParamChange(param.id, 'result', e.target.value)}
                      placeholder="e.g. 14.2"
                      style={{ fontSize: '13px', fontWeight: 700 }}
                      required
                    />
                  </div>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" style={{ fontSize: '11.5px' }}>Unit</label>
                    <input
                      type="text"
                      className="input-field"
                      value={param.unit}
                      onChange={(e) => handleParamChange(param.id, 'unit', e.target.value)}
                      placeholder="e.g. g/dL"
                      style={{ fontSize: '13px' }}
                    />
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px' }}>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" style={{ fontSize: '11.5px' }}>Reference Interval</label>
                    <input
                      type="text"
                      className="input-field"
                      value={param.reference}
                      onChange={(e) => handleParamChange(param.id, 'reference', e.target.value)}
                      placeholder="e.g. 13.8 - 17.2"
                      style={{ fontSize: '13px' }}
                    />
                  </div>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" style={{ fontSize: '11.5px' }}>Status</label>
                    <select
                      className="select-field"
                      value={param.status}
                      onChange={(e) => handleParamChange(param.id, 'status', e.target.value)}
                      style={{ fontSize: '12.5px' }}
                    >
                      <option value="Normal">Normal</option>
                      <option value="Borderline">Borderline</option>
                      <option value="High">High</option>
                      <option value="Low">Low</option>
                      <option value="Abnormal">Abnormal</option>
                    </select>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: '12px' }}>
            <button
              type="button"
              onClick={handleAddParam}
              className="btn btn-secondary btn-sm"
              style={{ gap: '6px', minHeight: '40px' }}
            >
              <Plus size={14} />
              <span>Add Another Parameter Row</span>
            </button>
          </div>
        </div>

        {/* Collapsible Raw Recognized Text Panel */}
        {ocrRawText && (
          <div
            style={{
              marginTop: '18px',
              border: '1px solid var(--cream-border)',
              borderRadius: 'var(--radius-md)',
              overflow: 'hidden'
            }}
          >
            <button
              type="button"
              onClick={() => setShowRawTextPanel(!showRawTextPanel)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                backgroundColor: 'var(--cream-light)',
                border: 'none',
                cursor: 'pointer',
                fontSize: '12.5px',
                fontWeight: 600,
                color: 'var(--charcoal)'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <FileCode size={14} />
                Raw Recognized OCR Text & Unmatched Lines ({ocrPages.length} {ocrPages.length === 1 ? 'page' : 'pages'})
              </span>
              {showRawTextPanel ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showRawTextPanel && (
              <div style={{ padding: '14px', backgroundColor: 'var(--white)' }}>
                {ocrUnmatchedLines.length > 0 && (
                  <div style={{ marginBottom: '12px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--yellow-dark)', marginBottom: '4px' }}>
                      Unmatched Lines (Text not converted into parameter rows):
                    </div>
                    <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                      {ocrUnmatchedLines.slice(0, 10).map((u, i) => (
                        <li key={i}>{u.text}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--black)', marginBottom: '4px' }}>
                  Full Text Output:
                </div>
                <pre
                  style={{
                    backgroundColor: 'var(--warm-white)',
                    padding: '10px',
                    borderRadius: '4px',
                    fontSize: '11px',
                    fontFamily: 'monospace',
                    maxHeight: '220px',
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    margin: 0
                  }}
                >
                  {ocrRawText}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* STEP D: VERIFICATION CONFIRMATION & SAVE */}
        <div
          style={{
            marginTop: '24px',
            padding: '16px',
            backgroundColor: 'var(--cream-light)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--cream-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px'
          }}
        >
          <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={hasUserVerifiedValues}
              onChange={(e) => setHasUserVerifiedValues(e.target.checked)}
              style={{ width: '17px', height: '17px', marginTop: '2px', accentColor: 'var(--orange)' }}
            />
            <span style={{ fontSize: '13px', color: 'var(--black)', lineHeight: 1.45 }}>
              <strong>Verification Confirmation:</strong> I have reviewed each extracted parameter, unit, and measured value against my official laboratory report and confirm these values are accurate.
            </span>
          </label>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
            <button
              type="button"
              onClick={handleExportLocalJson}
              className="btn btn-secondary btn-sm"
              style={{ gap: '6px' }}
              title="Save a verified copy to your computer even if cloud backend is disconnected"
            >
              <Download size={14} />
              <span>Download Local JSON Archive</span>
            </button>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => navigate('/dashboard')}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isSaving || !hasUserVerifiedValues}
                onClick={handleConfirmAndSave}
                className="btn btn-brand btn-sm"
                style={{ gap: '6px' }}
              >
                {isSaving ? <LoadingSpinner size="xs" color="#fff" /> : <FileCheck size={14} />}
                <span>{isSaving ? 'Archiving to Vault...' : 'Confirm & Save to Health Vault'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      )}

      {/* REPEAT TEST REMINDER MODAL */}
      <Modal
        isOpen={showReminderModal}
        onClose={() => setShowReminderModal(false)}
        title="Set Repeat Test Reminder"
        maxWidth="500px"
      >
        <form onSubmit={handleSaveReminder}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
              Schedule a future reminder to repeat this medical test for longitudinal tracking.
            </p>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="rem-test-name">Test Name</label>
              <input
                id="rem-test-name"
                type="text"
                className="input-field"
                value={reminderConfig.testName}
                onChange={(e) => setReminderConfig({ ...reminderConfig, testName: e.target.value })}
                required
              />
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="rem-due-date">Recommended Next Test Date</label>
              <input
                id="rem-due-date"
                type="date"
                className="input-field"
                value={reminderConfig.dueDate}
                onChange={(e) => setReminderConfig({ ...reminderConfig, dueDate: e.target.value })}
                required
              />
            </div>

            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="rem-before">Advance Notice</label>
              <select
                id="rem-before"
                className="select-field"
                value={reminderConfig.reminderBefore}
                onChange={(e) => setReminderConfig({ ...reminderConfig, reminderBefore: e.target.value })}
              >
                {SRS_LEAD_TIME_OPTIONS.map(opt => (
                  <option key={opt} value={opt}>{opt} before</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
              <button
                type="button"
                onClick={() => setShowReminderModal(false)}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-brand btn-sm"
              >
                Schedule Reminder
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
