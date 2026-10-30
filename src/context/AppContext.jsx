import React, { createContext, useContext, useState, useEffect } from 'react';
import config from '../config/env';
import authService from '../services/authService';
import profileService from '../services/profileService';
import reportsService from '../services/reportsService';
import vaccinesService from '../services/vaccinesService';
import remindersService from '../services/remindersService';
import notificationsService from '../services/notificationsService';

const AppContext = createContext();

export function AppProvider({ children }) {
  // Connection state
  const isSupabaseConfigured = config.isSupabaseConfigured;
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Authentication State
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // User Health Records (Initializes empty - strictly no mock data)
  const [reports, setReports] = useState([]);
  const [vaccines, setVaccines] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [notifications, setNotifications] = useState([]);

  // Comparison Selection
  const [selectedForComparison, setSelectedForComparison] = useState([]);
  const [selectedTestType, setSelectedTestType] = useState('All');

  // Toast feedback state
  const [toast, setToast] = useState(null);

  const showToast = (message, type = 'info', duration = 3500) => {
    setToast({ message, type, id: Date.now() });
    setTimeout(() => {
      setToast(prev => (prev?.id ? null : prev));
    }, duration);
  };

  const closeToast = () => setToast(null);

  // Synchronize live user records from Supabase
  const loadUserData = async (userId, userEmail, userMeta = {}) => {
    if (!isSupabaseConfigured) return;
    setIsLoadingData(true);

    try {
      // 1. Fetch Profile
      let profile = null;
      try {
        profile = await profileService.getProfile(userId);
      } catch (pErr) {
        // Safe warning in development
        if (import.meta.env.DEV) {
          console.warn('Profile fetch notice:', pErr.message);
        }
      }

      const fullName = profile?.full_name || userMeta.full_name || 'Patient';
      const initials = fullName
        .split(' ')
        .filter(Boolean)
        .map(n => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase() || 'PT';

      setUser({
        id: userId,
        name: fullName,
        email: userEmail || '',
        phone: profile?.phone || '',
        address: profile?.address || '',
        username: profile?.username || (userEmail ? userEmail.split('@')[0] : 'patient'),
        initials,
        bloodGroup: profile?.blood_group || '',
        height: profile?.height_cm ? `${profile.height_cm} cm` : '',
        height_cm: profile?.height_cm || null,
        weight: profile?.weight_kg ? `${profile.weight_kg} kg` : '',
        weight_kg: profile?.weight_kg || null,
        timezone: profile?.timezone || 'UTC',
        status: 'Verified Patient',
        memberSince: new Date().getFullYear().toString()
      });

      // 2. Fetch Reports
      const liveReports = await reportsService.getReports(userId);
      setReports(
        (liveReports || []).map(r => ({
          id: r.id,
          testName: r.test_name,
          shortName: r.short_name || r.test_name.split(' ')[0],
          category: r.category || 'General',
          date: r.test_date,
          isoDate: r.test_date,
          diagnosticCenter: r.diagnostic_center || 'Clinic',
          doctor: r.doctor || 'Attending Physician',
          fileType: r.file_type || 'PDF',
          fileSize: r.file_size || 'N/A',
          filePath: r.file_path,
          notes: r.notes || '',
          parameters: (r.test_results || []).map(res => ({
            id: res.id,
            name: res.parameter_name,
            result: res.result_value,
            unit: res.unit || '',
            reference: res.reference_range || '',
            status: res.status || 'Verified'
          }))
        }))
      );

      // 3. Fetch Vaccines
      const liveVaccines = await vaccinesService.getVaccines(userId);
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

      // 4. Fetch Reminders
      const liveReminders = await remindersService.getReminders(userId);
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

      // 5. Fetch Notifications
      const liveNotifs = await notificationsService.getNotifications(userId);
      setNotifications(
        (liveNotifs || []).map(n => ({
          id: n.id,
          title: n.title,
          description: n.description,
          category: n.category,
          timestamp: n.created_at,
          timeAgo: 'Recently',
          read: Boolean(n.read),
          icon: n.icon || 'bell'
        }))
      );
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('Error synchronizing patient records:', err);
      }
      showToast('Could not synchronize cloud records: ' + (err.message || 'Network error'), 'error');
    } finally {
      setIsLoadingData(false);
    }
  };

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
              activeSession.user.user_metadata
            );
          } else {
            setIsAuthenticated(false);
            setUser(null);
            setReports([]);
            setVaccines([]);
            setReminders([]);
            setNotifications([]);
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
            newSession.user.user_metadata
          );
        } else if (event === 'SIGNED_OUT') {
          setIsAuthenticated(false);
          setUser(null);
          setReports([]);
          setVaccines([]);
          setReminders([]);
          setNotifications([]);
          setSelectedForComparison([]);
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

  // Comparison toggle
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

  // Vaccine actions
  const addVaccine = async (newVaccine, rawFile = null) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured.');
    }

    try {
      await vaccinesService.createVaccine(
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

  // Reminder actions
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

  // Notification actions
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

  // Profile update
  const updateUserProfile = async (updatedFields) => {
    if (!isSupabaseConfigured || !session?.user) {
      throw new Error('Supabase cloud backend is not configured.');
    }

    try {
      await profileService.updateProfile(session.user.id, {
        full_name: updatedFields.name,
        blood_group: updatedFields.bloodGroup,
        height_cm: updatedFields.height_cm || (updatedFields.height ? parseInt(updatedFields.height, 10) : null),
        weight_kg: updatedFields.weight_kg || (updatedFields.weight ? parseInt(updatedFields.weight, 10) : null),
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

  // Sign out
  const logout = async () => {
    if (isSupabaseConfigured) {
      try {
        await authService.signOut();
      } catch (err) {
        if (import.meta.env.DEV) console.warn('Sign out warning:', err.message);
      }
    }
    setIsAuthenticated(false);
    setUser(null);
    setReports([]);
    setVaccines([]);
    setReminders([]);
    setNotifications([]);
    setSelectedForComparison([]);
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
