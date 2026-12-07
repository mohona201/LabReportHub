import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import config from '../config/env';
import authService from '../services/authService';
import profileService from '../services/profileService';
import reportsService from '../services/reportsService';
import vaccinesService from '../services/vaccinesService';
import remindersService from '../services/remindersService';
import notificationsService from '../services/notificationsService';
import doctorService from '../services/doctorService';
import connectionsService from '../services/connectionsService';
import prescriptionsService from '../services/prescriptionsService';
import referralsService from '../services/referralsService';
import diagnosticCenterService from '../services/diagnosticCenterService';
import diagnosticOrdersService from '../services/diagnosticOrdersService';

const AppContext = createContext();

function formatRelativeTime(isoString) {
  if (!isoString) return 'Recently';
  const parsed = Date.parse(isoString);
  if (Number.isNaN(parsed)) return 'Recently';
  const diffSeconds = Math.max(0, Math.floor((Date.now() - parsed) / 1000));
  if (diffSeconds < 60) return 'Just now';
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(parsed).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function buildInitials(fullName, role) {
  return (
    String(fullName || '')
      .split(' ')
      .filter(Boolean)
      .map(n => n[0])
      .join('')
      .substring(0, 2)
      .toUpperCase() ||
    (role === 'doctor' ? 'DR' : role === 'diagnostic_center' ? 'DC' : role === 'admin' ? 'AD' : 'PT')
  );
}

function mapReportRow(r) {
  return {
    id: r.id,
    testName: r.test_name,
    shortName: r.short_name || (r.test_name ? r.test_name.split(' ')[0] : 'Report'),
    category: r.category || 'General',
    date: r.test_date,
    isoDate: r.test_date,
    diagnosticCenter: r.diagnostic_center || 'Clinic',
    doctor: r.doctor || 'Attending Physician',
    fileType: r.file_type || 'PDF',
    fileSize: r.file_size || 'N/A',
    filePath: r.file_path,
    notes: r.notes || '',
    status: r.status || 'Verified',
    ocrStatus: r.ocr_status || 'manual_entry',
    parameters: (r.test_results || []).map(res => ({
      id: res.id,
      name: res.parameter_name,
      result: res.result_value,
      unit: res.unit || '',
      reference: res.reference_range || '',
      status: res.status || 'Verified'
    }))
  };
}

function mapNotificationRow(n) {
  return {
    id: n.id,
    title: n.title,
    description: n.description,
    category: n.category,
    timestamp: n.created_at,
    timeAgo: formatRelativeTime(n.created_at),
    read: Boolean(n.read),
    icon: n.icon || 'bell',
    actionUrl: n.action_url || null,
    metadata: n.metadata || {}
  };
}

function parseMetricNumber(explicitNumeric, rawText) {
  if (explicitNumeric !== undefined && explicitNumeric !== null && explicitNumeric !== '') {
    const num = Number(explicitNumeric);
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  if (rawText === undefined || rawText === null || rawText === '') return null;
  const num = Number.parseFloat(String(rawText));
  return Number.isFinite(num) && num > 0 ? num : null;
}

export function AppProvider({ children }) {
  const isSupabaseConfigured = config.isSupabaseConfigured;
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState(null);
  const loadSeqRef = useRef(0);
  const inFlightLoadRef = useRef(null);

  // Authentication State
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Patient Health Records
  const [reports, setReports] = useState([]);
  const [vaccines, setVaccines] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Doctor-Patient Care Workflow State
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [doctorOverview, setDoctorOverview] = useState(null);
  const [connections, setConnections] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [referrals, setReferrals] = useState([]);

  // Diagnostic Center & Order/Payment State
  const [diagnosticCenterProfile, setDiagnosticCenterProfile] = useState(null);
  const [diagnosticCenterOverview, setDiagnosticCenterOverview] = useState(null);
  const [diagnosticCatalog, setDiagnosticCatalog] = useState([]);
  const [diagnosticOrders, setDiagnosticOrders] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [centerReferrals, setCenterReferrals] = useState([]);
  const [centerUploadedReports, setCenterUploadedReports] = useState([]);
  const [diagnosticDirectory, setDiagnosticDirectory] = useState([]);

  // Comparison Selection
  const [selectedForComparison, setSelectedForComparison] = useState([]);
  const [selectedTestType, setSelectedTestType] = useState('All');

  // Toast feedback state
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'info', duration = 3500) => {
    const id = Date.now() + Math.random();
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type, id });
    toastTimerRef.current = setTimeout(() => {
      setToast(prev => (prev?.id === id ? null : prev));
      toastTimerRef.current = null;
    }, duration);
  }, []);

  const closeToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const resetAllDataState = useCallback(() => {
    loadSeqRef.current += 1;
    inFlightLoadRef.current = null;
    setProfileLoadError(null);
    setUser(null);
    setReports([]);
    setVaccines([]);
    setReminders([]);
    setNotifications([]);
    setDoctorProfile(null);
    setDoctorOverview(null);
    setConnections([]);
    setPrescriptions([]);
    setReferrals([]);
    setDiagnosticCenterProfile(null);
    setDiagnosticCenterOverview(null);
    setDiagnosticCatalog([]);
    setDiagnosticOrders([]);
    setPaymentHistory([]);
    setCenterReferrals([]);
    setCenterUploadedReports([]);
    setDiagnosticDirectory([]);
    setSelectedForComparison([]);
  }, []);

  const loadCareData = useCallback(async (role, verificationStatus = null) => {
    if (!isSupabaseConfigured) return;

    if (role === 'admin') {
      setConnections([]);
      setPrescriptions([]);
      setReferrals([]);
      setDiagnosticOrders([]);
      setPaymentHistory([]);
      setCenterReferrals([]);
      setCenterUploadedReports([]);
      return;
    }

    if (role === 'diagnostic_center') {
      if (verificationStatus !== 'approved') {
        setDiagnosticOrders([]);
        setPaymentHistory([]);
        setCenterReferrals([]);
        setCenterUploadedReports([]);
        return;
      }
      const orderData = await diagnosticOrdersService.listData().catch(() => ({}));
      setCenterReferrals(orderData.referrals || []);
      setDiagnosticOrders(orderData.orders || []);
      setPaymentHistory(orderData.transactions || []);
      setCenterUploadedReports(orderData.uploadedReports || []);
      return;
    }

    if (role === 'doctor' && verificationStatus !== 'approved') {
      setConnections([]);
      setPrescriptions([]);
      setReferrals([]);
      setDiagnosticDirectory([]);
      return;
    }

    const requests = [
      connectionsService.listConnections(),
      prescriptionsService.listPrescriptions(),
      referralsService.listReferrals(),
      diagnosticCenterService.listApprovedDirectory()
    ];

    if (role === 'patient') {
      requests.push(diagnosticOrdersService.listData());
    }

    const results = await Promise.allSettled(requests);

    setConnections(results[0].status === 'fulfilled' ? (results[0].value || []) : []);
    setPrescriptions(results[1].status === 'fulfilled' ? (results[1].value || []) : []);
    setReferrals(results[2].status === 'fulfilled' ? (results[2].value || []) : []);
    setDiagnosticDirectory(results[3].status === 'fulfilled' ? (results[3].value || []) : []);
    if (role === 'patient' && results[4]?.status === 'fulfilled') {
      setDiagnosticOrders(results[4].value?.orders || []);
      setPaymentHistory(results[4].value?.transactions || []);
    } else if (role !== 'patient') {
      setDiagnosticOrders([]);
      setPaymentHistory([]);
    }
  }, [isSupabaseConfigured]);

  const loadUserData = useCallback(async (userId, userEmail, userMeta = {}, appMeta = {}, { dedupe = false } = {}) => {
    if (!isSupabaseConfigured || !userId) return;
    if (dedupe && inFlightLoadRef.current?.userId === userId) {
      return inFlightLoadRef.current.promise;
    }

    const seq = ++loadSeqRef.current;
    setIsLoadingData(true);
    setProfileLoadError(null);

    const run = (async () => {
      try {
        let profile = await profileService.getProfile(userId);
        if (!profile) {
          profile = await profileService.ensureProfileExists(userId, {
            email: userEmail,
            full_name: userMeta?.full_name,
            username: userMeta?.username
          });
        }
        if (seq !== loadSeqRef.current) return;

        if (!profile) {
          throw new Error('Unable to load user profile record.');
        }

        const accountStatus = profile.account_status || 'active';
        if (accountStatus !== 'active') {
          await authService.signOut().catch(() => {});
          if (seq !== loadSeqRef.current) return;
          setIsAuthenticated(false);
          setSession(null);
          resetAllDataState();
          showToast(`Your account is currently ${accountStatus}. Contact an administrator.`, 'error', 6000);
          return;
        }

        const role = profile.role || 'patient';
        const mustChangePassword = Boolean(profile.must_change_password || appMeta?.must_change_password);
        const fullName =
          profile.full_name ||
          userMeta?.full_name ||
          (role === 'doctor' ? 'Doctor' : role === 'diagnostic_center' ? 'Diagnostic Center' : role === 'admin' ? 'Administrator' : 'Patient');
        const initials = buildInitials(fullName, role);

        setUser({
          id: userId,
          role,
          accountStatus,
          mustChangePassword,
          passwordChangedAt: profile.password_changed_at || null,
          name: fullName,
          email: userEmail || '',
          phone: profile.phone || '',
          address: profile.address || '',
          username: profile.username || (userEmail ? userEmail.split('@')[0] : role),
          initials,
          bloodGroup: profile.blood_group || '',
          height: profile.height_cm ? `${profile.height_cm} cm` : '',
          height_cm: profile.height_cm ?? null,
          weight: profile.weight_kg ? `${profile.weight_kg} kg` : '',
          weight_kg: profile.weight_kg ?? null,
          timezone: profile.timezone || 'UTC',
          status:
            role === 'doctor'
              ? 'Medical Practitioner'
              : role === 'diagnostic_center'
                ? 'Diagnostic Center'
                : role === 'admin'
                  ? 'System Administrator'
                  : 'Verified Patient',
          memberSince: new Date().getFullYear().toString()
        });

        // Fetch Notifications for all roles
        const liveNotifs = await notificationsService.getNotifications(userId).catch(() => []);
        if (seq !== loadSeqRef.current) return;
        setNotifications((liveNotifs || []).map(mapNotificationRow));

        if (role === 'doctor') {
          setReports([]);
          setVaccines([]);
          setReminders([]);
          setDiagnosticCenterProfile(null);
          setDiagnosticCenterOverview(null);

          try {
            const docData = await doctorService.getOverview();
            if (seq !== loadSeqRef.current) return;
            setDoctorProfile(docData.doctorProfile || null);
            setDoctorOverview(docData.overview || null);
            await loadCareData('doctor', docData.doctorProfile?.verification_status);
          } catch (docErr) {
            if (seq !== loadSeqRef.current) return;
            if (import.meta.env.DEV) {
              console.warn('Doctor overview load notice:', docErr.message);
            }
            setDoctorProfile(null);
            setDoctorOverview(null);
          }
          return;
        }

        if (role === 'diagnostic_center') {
          setReports([]);
          setVaccines([]);
          setReminders([]);
          setDoctorProfile(null);
          setDoctorOverview(null);
          setConnections([]);
          setPrescriptions([]);
          setReferrals([]);

          try {
            const dcData = await diagnosticCenterService.getOverview();
            if (seq !== loadSeqRef.current) return;
            setDiagnosticCenterProfile(dcData.centerProfile || null);
            setDiagnosticCenterOverview(dcData.overview || null);
            setDiagnosticCatalog(dcData.catalog || []);
            await loadCareData('diagnostic_center', dcData.centerProfile?.verification_status);
          } catch (dcErr) {
            if (seq !== loadSeqRef.current) return;
            if (import.meta.env.DEV) {
              console.warn('Diagnostic center overview load notice:', dcErr.message);
            }
            setDiagnosticCenterProfile(null);
            setDiagnosticCenterOverview(null);
            setDiagnosticCatalog([]);
          }
          return;
        }

        if (role === 'admin') {
          setReports([]);
          setVaccines([]);
          setReminders([]);
          setDoctorProfile(null);
          setDoctorOverview(null);
          setDiagnosticCenterProfile(null);
          setDiagnosticCenterOverview(null);
          setDiagnosticCatalog([]);
          setConnections([]);
          setPrescriptions([]);
          setReferrals([]);
          setDiagnosticOrders([]);
          setPaymentHistory([]);
          return;
        }

        // Patient role
        setDoctorProfile(null);
        setDoctorOverview(null);
        setDiagnosticCenterProfile(null);
        setDiagnosticCenterOverview(null);
        setDiagnosticCatalog([]);

        const [liveReports, liveVaccines, liveReminders] = await Promise.all([
          reportsService.getReports(userId),
          vaccinesService.getVaccines(userId),
          remindersService.getReminders(userId)
        ]);
        if (seq !== loadSeqRef.current) return;

        setReports((liveReports || []).map(mapReportRow));
        setVaccines(
          (liveVaccines || []).map(v => ({
            id: v.id,
            vaccine: v.vaccine_name,
            dose: v.dose_label,
            dateGiven: v.date_given,
            nextDueDate: v.next_due_date,
            diagnosticCenter: v.provider_center || 'Clinic',
            notes: v.notes || '',
            status: v.status || 'Completed',
            attachmentPath: v.attachment_path
          }))
        );
        setReminders(
          (liveReminders || []).map(rem => ({
            id: rem.id,
            type: rem.type,
            title: rem.title,
            category: rem.category,
            description: rem.description || '',
            dueDate: rem.due_date,
            formattedDueDate: rem.due_date,
            reminderTime: rem.reminder_time,
            reminderBefore: rem.advance_notice,
            status: rem.status,
            reportId: rem.linked_report_id,
            vaccineId: rem.linked_vaccine_id
          }))
        );

        await loadCareData('patient');
      } catch (err) {
        if (seq !== loadSeqRef.current) return;
        if (import.meta.env.DEV) {
          console.error('Error synchronizing user records:', err);
        }
        setProfileLoadError(err.message || 'Could not synchronize account records.');
        showToast('Could not synchronize cloud records: ' + (err.message || 'Network error'), 'error');
      } finally {
        if (inFlightLoadRef.current?.promise === run) {
          inFlightLoadRef.current = null;
        }
        if (seq === loadSeqRef.current) {
          setIsLoadingData(false);
        }
      }
    })();

    inFlightLoadRef.current = { userId, promise: run };
    return run;
  }, [isSupabaseConfigured, loadCareData, resetAllDataState, showToast]);

  const refreshCareData = async () => {
    if (!isSupabaseConfigured || !session?.user) return;
    const latestProfile = await profileService.getProfile(session.user.id).catch(() => null);
    const role = latestProfile?.role || user?.role || 'patient';
    if (latestProfile) {
      const updatedName =
        latestProfile.full_name ||
        user?.name ||
        (role === 'doctor' ? 'Doctor' : role === 'diagnostic_center' ? 'Diagnostic Center' : role === 'admin' ? 'Administrator' : 'Patient');
      setUser(prev =>
        prev
          ? {
              ...prev,
              role,
              accountStatus: latestProfile.account_status || prev.accountStatus,
              mustChangePassword: Boolean(latestProfile.must_change_password || session.user?.app_metadata?.must_change_password),
              passwordChangedAt: latestProfile.password_changed_at || prev.passwordChangedAt,
              name: updatedName,
              initials: buildInitials(updatedName, role),
              phone: latestProfile.phone || '',
              address: latestProfile.address || '',
              username: latestProfile.username || prev.username,
              bloodGroup: latestProfile.blood_group || '',
              height: latestProfile.height_cm ? `${latestProfile.height_cm} cm` : '',
              height_cm: latestProfile.height_cm ?? null,
              weight: latestProfile.weight_kg ? `${latestProfile.weight_kg} kg` : '',
              weight_kg: latestProfile.weight_kg ?? null,
              timezone: latestProfile.timezone || 'UTC'
            }
          : prev
      );
    }

    if (role === 'doctor') {
      const docData = await doctorService.getOverview();
      setDoctorProfile(docData.doctorProfile || null);
      setDoctorOverview(docData.overview || null);
      await loadCareData('doctor', docData.doctorProfile?.verification_status);
    } else if (role === 'diagnostic_center') {
      const dcData = await diagnosticCenterService.getOverview();
      setDiagnosticCenterProfile(dcData.centerProfile || null);
      setDiagnosticCenterOverview(dcData.overview || null);
      setDiagnosticCatalog(dcData.catalog || []);
      await loadCareData('diagnostic_center', dcData.centerProfile?.verification_status);
    } else if (role === 'patient') {
      const [liveReports, liveVaccines, liveReminders] = await Promise.all([
        reportsService.getReports(session.user.id).catch(() => null),
        vaccinesService.getVaccines(session.user.id).catch(() => null),
        remindersService.getReminders(session.user.id).catch(() => null)
      ]);
      if (liveReports) {
        setReports(liveReports.map(mapReportRow));
      }
      if (liveVaccines) {
        setVaccines(
          liveVaccines.map(v => ({
            id: v.id,
            vaccine: v.vaccine_name,
            dose: v.dose_label,
            dateGiven: v.date_given,
            nextDueDate: v.next_due_date,
            diagnosticCenter: v.provider_center || 'Clinic',
            notes: v.notes || '',
            status: v.status || 'Completed',
            attachmentPath: v.attachment_path
          }))
        );
      }
      if (liveReminders) {
        setReminders(
          liveReminders.map(rem => ({
            id: rem.id,
            type: rem.type,
            title: rem.title,
            category: rem.category,
            description: rem.description || '',
            dueDate: rem.due_date,
            formattedDueDate: rem.due_date,
            reminderTime: rem.reminder_time,
            reminderBefore: rem.advance_notice,
            status: rem.status,
            reportId: rem.linked_report_id,
            vaccineId: rem.linked_vaccine_id
          }))
        );
      }
      await loadCareData('patient');
    } else {
      await loadCareData(role);
    }
    const liveNotifs = await notificationsService.getNotifications(session.user.id).catch(() => []);
    setNotifications((liveNotifs || []).map(mapNotificationRow));
  };

  const retrySync = useCallback(() => {
    if (!session?.user) return Promise.resolve();
    return loadUserData(
      session.user.id,
      session.user.email,
      session.user.user_metadata,
      session.user.app_metadata,
      { dedupe: false }
    );
  }, [loadUserData, session]);

  // Auth State Listener
  useEffect(() => {
    let subscription = null;

    if (isSupabaseConfigured) {
      authService.getSession()
        .then((activeSession) => {
          setSession(activeSession);
          if (activeSession?.user) {
            setIsAuthenticated(true);
            loadUserData(
              activeSession.user.id,
              activeSession.user.email,
              activeSession.user.user_metadata,
              activeSession.user.app_metadata,
              { dedupe: true }
            );
          } else {
            setIsAuthenticated(false);
            resetAllDataState();
          }
          setIsLoadingSession(false);
        })
        .catch(err => {
          if (import.meta.env.DEV) {
            console.error('Failed to resolve session:', err);
          }
          setIsLoadingSession(false);
        });

      const { data } = authService.onAuthStateChange(async (event, newSession) => {
        setSession(newSession);
        if (newSession?.user) {
          setIsAuthenticated(true);
          loadUserData(
            newSession.user.id,
            newSession.user.email,
            newSession.user.user_metadata,
            newSession.user.app_metadata,
            { dedupe: true }
          );
        } else if (event === 'SIGNED_OUT') {
          setIsAuthenticated(false);
          resetAllDataState();
        }
      });
      subscription = data?.subscription;
    } else {
      setIsLoadingSession(false);
    }

    return () => {
      subscription?.unsubscribe();
    };
  }, [isSupabaseConfigured]);

  // Report actions
  const addReport = async (newReport, rawFile = null) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured. Real records require Supabase credentials.');
    }

    try {
      const created = await reportsService.createReport(
        session.user.id,
        {
          test_name: newReport.testName,
          short_name: newReport.shortName,
          category: newReport.category || 'General',
          test_date: newReport.isoDate || newReport.date,
          diagnostic_center: newReport.diagnosticCenter,
          doctor: newReport.doctor,
          notes: newReport.notes,
          file_size: newReport.fileSize,
          file_type: newReport.fileType,
          ocr_status: newReport.ocrStatus || 'manual_entry'
        },
        newReport.parameters || [],
        rawFile
      );

      await loadUserData(session.user.id, session.user.email);
      showToast(`Report "${newReport.testName}" saved successfully.`, 'success');
      return created;
    } catch (err) {
      showToast(err.message || 'Failed to save report.', 'error');
      throw err;
    }
  };

  const deleteReport = async (reportId) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured.');
    }

    const reportToDelete = reports.find(r => r.id === reportId);
    try {
      await reportsService.deleteReport(reportId, reportToDelete?.filePath);
      setReports(prev => prev.filter(r => r.id !== reportId));
      setSelectedForComparison(prev => prev.filter(id => id !== reportId));
      showToast('Report removed from records.', 'info');
    } catch (err) {
      showToast('Failed to delete report: ' + err.message, 'error');
      throw err;
    }
  };

  const toggleComparisonReport = (reportId) => {
    setSelectedForComparison(prev => {
      if (prev.includes(reportId)) {
        return prev.filter(id => id !== reportId);
      }
      if (prev.length >= 3) {
        showToast('Maximum of 3 reports can be selected for comparison.', 'warning');
        return prev;
      }
      return [...prev, reportId];
    });
  };

  const addVaccine = async (newVaccine, rawFile = null) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured.');
    }

    try {
      const created = await vaccinesService.createVaccine(
        session.user.id,
        {
          vaccine_name: newVaccine.vaccine,
          dose_label: newVaccine.dose,
          date_given: newVaccine.dateGiven,
          next_due_date: newVaccine.nextDueDate,
          provider_center: newVaccine.diagnosticCenter,
          notes: newVaccine.notes,
          status: newVaccine.status
        },
        rawFile
      );
      await loadUserData(session.user.id, session.user.email);
      showToast(`Vaccine "${newVaccine.vaccine}" recorded.`, 'success');
      return created;
    } catch (err) {
      showToast(err.message || 'Failed to record vaccine.', 'error');
      throw err;
    }
  };

  const updateVaccine = async (vaccineId, updatedFields) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured.');
    }

    try {
      await vaccinesService.updateVaccine(vaccineId, {
        vaccine_name: updatedFields.vaccine,
        dose_label: updatedFields.dose,
        date_given: updatedFields.dateGiven,
        next_due_date: updatedFields.nextDueDate,
        provider_center: updatedFields.diagnosticCenter,
        notes: updatedFields.notes,
        status: updatedFields.status
      });
      await loadUserData(session.user.id, session.user.email);
      showToast('Vaccine details updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update vaccine.', 'error');
      throw err;
    }
  };

  const deleteVaccine = async (vaccineId, attachmentPath = null) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured.');
    }

    try {
      await vaccinesService.deleteVaccine(vaccineId, attachmentPath);
      setVaccines(prev => prev.filter(v => v.id !== vaccineId));
      showToast('Vaccine record removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to delete vaccine.', 'error');
      throw err;
    }
  };

  const addReminder = async (newReminder) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured.');
    }

    try {
      await remindersService.createReminder(session.user.id, {
        type: newReminder.type,
        title: newReminder.title,
        category: newReminder.category,
        description: newReminder.description,
        due_date: newReminder.dueDate,
        reminder_time: newReminder.reminderTime,
        advance_notice: newReminder.reminderBefore,
        linked_report_id: newReminder.reportId || null,
        linked_vaccine_id: newReminder.vaccineId || null
      });
      await loadUserData(session.user.id, session.user.email);
      showToast(`Reminder scheduled for ${newReminder.formattedDueDate || newReminder.dueDate}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to schedule reminder.', 'error');
      throw err;
    }
  };

  const removeReminder = async (reminderId) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured.');
    }

    try {
      await remindersService.deleteReminder(reminderId);
      setReminders(prev => prev.filter(r => r.id !== reminderId));
      showToast('Reminder removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Failed to delete reminder.', 'error');
      throw err;
    }
  };

  const markAsRead = async (id) => {
    if (isSupabaseConfigured && session?.user) {
      try {
        await notificationsService.markAsRead(id);
      } catch (err) {
        if (import.meta.env.DEV) console.warn('markAsRead notice:', err.message);
      }
    }
    setNotifications(prev => prev.map(n => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsAsRead = async () => {
    if (isSupabaseConfigured && session?.user) {
      try {
        await notificationsService.markAllRead(session.user.id);
      } catch (err) {
        if (import.meta.env.DEV) console.warn('markAllRead notice:', err.message);
      }
    }
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    showToast('All notifications marked as read.', 'success');
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  const updateUserProfile = async (updatedFields) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured.');
    }

    try {
      await profileService.ensureProfileExists(session.user.id, {
        email: session.user.email,
        full_name: updatedFields.name || session.user.user_metadata?.full_name,
        username: updatedFields.username
      });
      await profileService.updateProfile(session.user.id, {
        full_name: updatedFields.name,
        blood_group: updatedFields.bloodGroup,
        height_cm: parseMetricNumber(updatedFields.height_cm, updatedFields.height),
        weight_kg: parseMetricNumber(updatedFields.weight_kg, updatedFields.weight),
        phone: updatedFields.phone,
        address: updatedFields.address,
        username: updatedFields.username,
        timezone: updatedFields.timezone
      });
      await loadUserData(session.user.id, session.user.email);
      showToast('Profile information updated in cloud vault.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update profile.', 'error');
      throw err;
    }
  };

  const logout = async () => {
    if (isSupabaseConfigured) {
      try {
        await authService.signOut();
      } catch (err) {
        if (import.meta.env.DEV) console.warn('Sign out warning:', err.message);
      }
    }
    setIsAuthenticated(false);
    resetAllDataState();
    showToast('Signed out of LabReportHub.', 'info');
  };

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        updateUserProfile,
        session,
        setSession,
        isAuthenticated,
        setIsAuthenticated,
        loadUserData,
        refreshCareData,
        retrySync,
        profileLoadError,
        logout,
        isSupabaseConfigured,
        isLoadingSession,
        isLoadingData,
        reports,
        addReport,
        deleteReport,
        vaccines,
        addVaccine,
        updateVaccine,
        deleteVaccine,
        reminders,
        addReminder,
        removeReminder,
        doctorProfile,
        setDoctorProfile,
        doctorOverview,
        diagnosticCenterProfile,
        setDiagnosticCenterProfile,
        diagnosticCenterOverview,
        diagnosticCatalog,
        diagnosticOrders,
        paymentHistory,
        centerReferrals,
        centerUploadedReports,
        diagnosticDirectory,
        connections,
        prescriptions,
        referrals,
        selectedForComparison,
        setSelectedForComparison,
        toggleComparisonReport,
        selectedTestType,
        setSelectedTestType,
        notifications,
        markAsRead,
        markAllNotificationsAsRead,
        unreadCount,
        toast,
        showToast,
        closeToast
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}

export default AppContext;
