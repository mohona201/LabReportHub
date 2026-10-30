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
  const isE2EBypass = import.meta.env.DEV && typeof window !== 'undefined' && (localStorage.getItem('e2e_auth') === 'true' || window.__E2E_TEST__);
  if (!isSupabaseConfigured || isE2EBypass) {
    return children;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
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
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/upload" element={<UploadPage />} />
          <Route path="/reports/upload" element={<UploadPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/reports/:id" element={<ReportDetailsPage />} />
          <Route path="/vaccines" element={<VaccinePage />} />
          <Route path="/compare" element={<ComparePage />} />
          <Route path="/compare/table" element={<CompareTableView />} />
          <Route path="/compare/graph" element={<CompareGraphView />} />
          <Route path="/share" element={<SharePage />} />
          <Route path="/sharing" element={<SharePage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/states" element={<EmptyStatesPage />} />
        </Route>

        {/* Dedicated Print-Ready 15-Page PDF Route */}
        <Route path="/design-pdf" element={<DesignPdfPage />} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ErrorBoundary>
  );
}
