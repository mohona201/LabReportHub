import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import AppLayout from './layouts/AppLayout';
import ErrorBoundary from './components/ErrorBoundary';
import { useApp } from './context/AppContext';

// Eager landing page for optimal LCP; route-split all secondary & role-specific pages
import WelcomePage from './pages/WelcomePage';

const SignUpPage = lazy(() => import('./pages/SignUpPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const PublicSharePage = lazy(() => import('./pages/PublicSharePage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const UploadPage = lazy(() => import('./pages/UploadPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const VaccinePage = lazy(() => import('./pages/VaccinePage'));
const ReportDetailsPage = lazy(() => import('./pages/ReportDetailsPage'));
const ComparePage = lazy(() => import('./pages/ComparePage'));
const CompareTableView = lazy(() => import('./pages/CompareTableView'));
const CompareGraphView = lazy(() => import('./pages/CompareGraphView'));
const SharePage = lazy(() => import('./pages/SharePage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const EmptyStatesPage = lazy(() => import('./pages/EmptyStatesPage'));
const PatientDoctorsPage = lazy(() => import('./pages/PatientDoctorsPage'));
const PatientPrescriptionsPage = lazy(() => import('./pages/PatientPrescriptionsPage'));
const PatientReferralsPage = lazy(() => import('./pages/PatientReferralsPage'));
const DoctorDashboardPage = lazy(() => import('./pages/DoctorDashboardPage'));
const DoctorConnectionsPage = lazy(() => import('./pages/DoctorConnectionsPage'));
const DoctorPatientsPage = lazy(() => import('./pages/DoctorPatientsPage'));
const DoctorPatientDetailPage = lazy(() => import('./pages/DoctorPatientDetailPage'));
const DoctorPrescriptionsPage = lazy(() => import('./pages/DoctorPrescriptionsPage'));
const DoctorReferralsPage = lazy(() => import('./pages/DoctorReferralsPage'));
const DoctorProfilePage = lazy(() => import('./pages/DoctorProfilePage'));
const AdminDoctorsPage = lazy(() => import('./pages/AdminDoctorsPage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'));
const AdminPlatformDataPage = lazy(() => import('./pages/AdminPlatformDataPage'));
const AdminFirstPasswordPage = lazy(() => import('./pages/AdminFirstPasswordPage'));
const DiagnosticCenterDashboardPage = lazy(() => import('./pages/DiagnosticCenterDashboardPage'));
const DiagnosticCenterPatientsPage = lazy(() => import('./pages/DiagnosticCenterPatientsPage'));
const DiagnosticCenterReferralsPage = lazy(() => import('./pages/DiagnosticCenterReferralsPage'));
const DiagnosticCenterOrdersPaymentsPage = lazy(() => import('./pages/DiagnosticCenterOrdersPaymentsPage'));
const DiagnosticCenterReportsPage = lazy(() => import('./pages/DiagnosticCenterReportsPage'));
const DiagnosticCenterProfilePage = lazy(() => import('./pages/DiagnosticCenterProfilePage'));

function RouteLoadingFallback() {
  return (
    <div style={{ minHeight: '45vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--warm-white)' }}>
      <p style={{ fontSize: '14px', color: 'var(--text-secondary)' }}>Loading workspace...</p>
    </div>
  );
}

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
  const { user, doctorProfile, diagnosticCenterProfile, isSupabaseConfigured, isLoadingData, profileLoadError, retrySync, logout } = useApp();

  if (!isSupabaseConfigured || isE2EBypassActive()) {
    return children;
  }

  const preliminaryRole = user?.role || 'patient';
  const waitingForRoleProfile =
    isLoadingData &&
    (!user ||
      (preliminaryRole === 'doctor' && !doctorProfile) ||
      (preliminaryRole === 'diagnostic_center' && !diagnosticCenterProfile));

  if (waitingForRoleProfile || (!user && !profileLoadError)) {
    return <RouteLoadingFallback />;
  }

  if (!user && profileLoadError) {
    return (
      <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', backgroundColor: 'var(--warm-white)' }}>
        <div className="card" style={{ maxWidth: '420px', width: '100%' }}>
          <div className="card-body" style={{ padding: '28px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0 }}>Could not load account profile</h2>
            <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>{profileLoadError}</p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button type="button" className="btn btn-brand" onClick={() => retrySync()}>Retry Sync</button>
              <button type="button" className="btn btn-secondary" onClick={() => logout()}>Sign Out</button>
            </div>
          </div>
        </div>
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
      <Suspense fallback={<RouteLoadingFallback />}>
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

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
