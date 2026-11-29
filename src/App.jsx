import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import ErrorBoundary from './components/ErrorBoundary';
import { useApp } from './context/AppContext';

// Pages
import WelcomePage from './pages/WelcomePage';
import SignUpPage from './pages/SignUpPage';
import LoginPage from './pages/LoginPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import PublicSharePage from './pages/PublicSharePage';
import DashboardPage from './pages/DashboardPage';
import UploadPage from './pages/UploadPage';
import ReportsPage from './pages/ReportsPage';
import VaccinePage from './pages/VaccinePage';
import ReportDetailsPage from './pages/ReportDetailsPage';
import ComparePage from './pages/ComparePage';
import CompareTableView from './pages/CompareTableView';
import CompareGraphView from './pages/CompareGraphView';
import SharePage from './pages/SharePage';
import ProfilePage from './pages/ProfilePage';
import SettingsPage from './pages/SettingsPage';
import NotificationsPage from './pages/NotificationsPage';
import EmptyStatesPage from './pages/EmptyStatesPage';
import DesignPdfPage from './pages/DesignPdfPage';
import PatientDoctorsPage from './pages/PatientDoctorsPage';
import PatientPrescriptionsPage from './pages/PatientPrescriptionsPage';
import PatientReferralsPage from './pages/PatientReferralsPage';
import DoctorDashboardPage from './pages/DoctorDashboardPage';
import DoctorConnectionsPage from './pages/DoctorConnectionsPage';
import DoctorPatientsPage from './pages/DoctorPatientsPage';
import DoctorPatientDetailPage from './pages/DoctorPatientDetailPage';
import DoctorPrescriptionsPage from './pages/DoctorPrescriptionsPage';
import DoctorReferralsPage from './pages/DoctorReferralsPage';
import DoctorProfilePage from './pages/DoctorProfilePage';
import AdminDoctorsPage from './pages/AdminDoctorsPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminPlatformDataPage from './pages/AdminPlatformDataPage';
import AdminFirstPasswordPage from './pages/AdminFirstPasswordPage';
import DiagnosticCenterDashboardPage from './pages/DiagnosticCenterDashboardPage';
import DiagnosticCenterPatientsPage from './pages/DiagnosticCenterPatientsPage';
import DiagnosticCenterReferralsPage from './pages/DiagnosticCenterReferralsPage';
import DiagnosticCenterOrdersPaymentsPage from './pages/DiagnosticCenterOrdersPaymentsPage';
import DiagnosticCenterReportsPage from './pages/DiagnosticCenterReportsPage';
import DiagnosticCenterProfilePage from './pages/DiagnosticCenterProfilePage';

function isE2EBypassActive() {
  return (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    (localStorage.getItem('e2e_auth') === 'true' || Boolean(window.__E2E_TEST__))
  );
}

function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoadingSession, isSupabaseConfigured } = useApp();
  const location = useLocation();

  if (isLoadingSession) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--warm-white)' }}>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>Checking session...</p>
      </div>
    );
  }

  // If Supabase backend credentials are not yet configured, or running under dev automated tests, allow in-browser access
  if (!isSupabaseConfigured || isE2EBypassActive()) {
    return children;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}

function RoleRoute({ allowedRoles, requireApprovedDoctor = false, requireApprovedCenter = false, allowTempPasswordAdmin = false, children }) {
  const { user, doctorProfile, diagnosticCenterProfile, isSupabaseConfigured, isLoadingData } = useApp();

  if (!isSupabaseConfigured || isE2EBypassActive()) {
    return children;
  }

  if (isLoadingData && !user) {
    return (
      <div style={{ minHeight: '40vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>Loading workspace...</p>
      </div>
    );
  }

  const role = user?.role || 'patient';

  if (role === 'admin' && user?.mustChangePassword && !allowTempPasswordAdmin) {
    return <Navigate to="/admin/change-password" replace />;
  }

  if (!allowedRoles.includes(role)) {
    if (role === 'doctor') return <Navigate to="/doctor/dashboard" replace />;
    if (role === 'diagnostic_center') return <Navigate to="/diagnostic-center/dashboard" replace />;
    if (role === 'admin') return <Navigate to={user?.mustChangePassword ? '/admin/change-password' : '/admin/dashboard'} replace />;
    return <Navigate to="/dashboard" replace />;
  }

  if (requireApprovedDoctor && role === 'doctor' && doctorProfile?.verification_status !== 'approved') {
    return <Navigate to="/doctor/dashboard" replace />;
  }

  if (requireApprovedCenter && role === 'diagnostic_center' && diagnosticCenterProfile?.verification_status !== 'approved') {
    return <Navigate to="/diagnostic-center/dashboard" replace />;
  }

  return children;
}

export default function App() {
  return (
    <ErrorBoundary>
      <Routes>
        {/* Public / Unauthenticated routes */}
        <Route path="/" element={<WelcomePage />} />
        <Route path="/signup" element={<SignUpPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />

        {/* Public Doctor / Specialist Share Route (Server Verified) */}
        <Route path="/share/:token" element={<PublicSharePage />} />

        {/* Main Authenticated Application Routes (Protected Shell) */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          {/* Patient Core & Doctor-Care Routes */}
          <Route path="/dashboard" element={<RoleRoute allowedRoles={['patient']}><DashboardPage /></RoleRoute>} />
          <Route path="/upload" element={<RoleRoute allowedRoles={['patient']}><UploadPage /></RoleRoute>} />
          <Route path="/reports/upload" element={<RoleRoute allowedRoles={['patient']}><UploadPage /></RoleRoute>} />
          <Route path="/reports" element={<RoleRoute allowedRoles={['patient']}><ReportsPage /></RoleRoute>} />
          <Route path="/reports/:id" element={<RoleRoute allowedRoles={['patient']}><ReportDetailsPage /></RoleRoute>} />
          <Route path="/vaccines" element={<RoleRoute allowedRoles={['patient']}><VaccinePage /></RoleRoute>} />
          <Route path="/compare" element={<RoleRoute allowedRoles={['patient']}><ComparePage /></RoleRoute>} />
          <Route path="/compare/table" element={<RoleRoute allowedRoles={['patient']}><CompareTableView /></RoleRoute>} />
          <Route path="/compare/graph" element={<RoleRoute allowedRoles={['patient']}><CompareGraphView /></RoleRoute>} />
          <Route path="/share" element={<RoleRoute allowedRoles={['patient']}><SharePage /></RoleRoute>} />
          <Route path="/sharing" element={<RoleRoute allowedRoles={['patient']}><SharePage /></RoleRoute>} />
          <Route path="/profile" element={<RoleRoute allowedRoles={['patient']}><ProfilePage /></RoleRoute>} />
          <Route path="/states" element={<RoleRoute allowedRoles={['patient']}><EmptyStatesPage /></RoleRoute>} />
          <Route path="/doctors" element={<RoleRoute allowedRoles={['patient']}><PatientDoctorsPage /></RoleRoute>} />
          <Route path="/prescriptions" element={<RoleRoute allowedRoles={['patient']}><PatientPrescriptionsPage /></RoleRoute>} />
          <Route path="/referrals" element={<RoleRoute allowedRoles={['patient']}><PatientReferralsPage /></RoleRoute>} />

          {/* Dedicated Doctor Routes */}
          <Route path="/doctor" element={<Navigate to="/doctor/dashboard" replace />} />
          <Route path="/doctor/dashboard" element={<RoleRoute allowedRoles={['doctor']}><DoctorDashboardPage /></RoleRoute>} />
          <Route path="/doctor/profile" element={<RoleRoute allowedRoles={['doctor']}><DoctorProfilePage /></RoleRoute>} />
          <Route path="/doctor/patients" element={<RoleRoute allowedRoles={['doctor']} requireApprovedDoctor><DoctorPatientsPage /></RoleRoute>} />
          <Route path="/doctor/patients/:patientId" element={<RoleRoute allowedRoles={['doctor']} requireApprovedDoctor><DoctorPatientDetailPage /></RoleRoute>} />
          <Route path="/doctor/connections" element={<RoleRoute allowedRoles={['doctor']} requireApprovedDoctor><DoctorConnectionsPage /></RoleRoute>} />
          <Route path="/doctor/prescriptions" element={<RoleRoute allowedRoles={['doctor']} requireApprovedDoctor><DoctorPrescriptionsPage /></RoleRoute>} />
          <Route path="/doctor/referrals" element={<RoleRoute allowedRoles={['doctor']} requireApprovedDoctor><DoctorReferralsPage /></RoleRoute>} />

          {/* Dedicated Diagnostic Center Routes */}
          <Route path="/diagnostic-center" element={<Navigate to="/diagnostic-center/dashboard" replace />} />
          <Route path="/diagnostic-center/dashboard" element={<RoleRoute allowedRoles={['diagnostic_center']}><DiagnosticCenterDashboardPage /></RoleRoute>} />
          <Route path="/diagnostic-center/profile" element={<RoleRoute allowedRoles={['diagnostic_center']}><DiagnosticCenterProfilePage /></RoleRoute>} />
          <Route path="/diagnostic-center/patients" element={<RoleRoute allowedRoles={['diagnostic_center']} requireApprovedCenter><DiagnosticCenterPatientsPage /></RoleRoute>} />
          <Route path="/diagnostic-center/referrals" element={<RoleRoute allowedRoles={['diagnostic_center']} requireApprovedCenter><DiagnosticCenterReferralsPage /></RoleRoute>} />
          <Route path="/diagnostic-center/orders" element={<RoleRoute allowedRoles={['diagnostic_center']} requireApprovedCenter><DiagnosticCenterOrdersPaymentsPage /></RoleRoute>} />
          <Route path="/diagnostic-center/reports" element={<RoleRoute allowedRoles={['diagnostic_center']} requireApprovedCenter><DiagnosticCenterReportsPage /></RoleRoute>} />

          {/* Administrator Routes */}
          <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/change-password" element={<RoleRoute allowedRoles={['admin']} allowTempPasswordAdmin><AdminFirstPasswordPage /></RoleRoute>} />
          <Route path="/admin/dashboard" element={<RoleRoute allowedRoles={['admin']}><AdminDashboardPage /></RoleRoute>} />
          <Route path="/admin/users" element={<RoleRoute allowedRoles={['admin']}><AdminUsersPage /></RoleRoute>} />
          <Route path="/admin/doctors" element={<RoleRoute allowedRoles={['admin']}><AdminDoctorsPage /></RoleRoute>} />
          <Route path="/admin/data" element={<RoleRoute allowedRoles={['admin']}><AdminPlatformDataPage /></RoleRoute>} />

          {/* Multi-role Shared Routes */}
          <Route path="/settings" element={<RoleRoute allowedRoles={['patient', 'doctor', 'diagnostic_center', 'admin']}><SettingsPage /></RoleRoute>} />
          <Route path="/notifications" element={<RoleRoute allowedRoles={['patient', 'doctor', 'diagnostic_center', 'admin']}><NotificationsPage /></RoleRoute>} />
        </Route>

        {/* Dedicated Print-Ready 15-Page PDF Route */}
        <Route path="/design-pdf" element={<DesignPdfPage />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
