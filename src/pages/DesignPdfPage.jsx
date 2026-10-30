import React from 'react';
import { Link } from 'react-router-dom';
import { Printer, ArrowLeft } from 'lucide-react';

import WelcomePage from './WelcomePage';
import SignUpPage from './SignUpPage';
import LoginPage from './LoginPage';
import DashboardPage from './DashboardPage';
import UploadPage from './UploadPage';
import ReportsPage from './ReportsPage';
import ReportDetailsPage from './ReportDetailsPage';
import ComparePage from './ComparePage';
import CompareTableView from './CompareTableView';
import CompareGraphView from './CompareGraphView';
import VaccinePage from './VaccinePage';
import SharePage from './SharePage';
import ProfilePage from './ProfilePage';
import SettingsPage from './SettingsPage';
import NotificationsPage from './NotificationsPage';
import EmptyStatesPage from './EmptyStatesPage';

import PdfScreenShell from '../components/PdfScreenShell';

export default function DesignPdfPage() {
  const handlePrint = () => {
    window.print();
  };

  const screens = [
    { id: 1, title: 'Splash / Welcome Page', component: <WelcomePage /> },
    { id: 2, title: 'Sign Up Page', component: <SignUpPage /> },
    { id: 3, title: 'Log In Page', component: <LoginPage /> },
    {
      id: 4,
      title: 'Dashboard',
      component: (
        <PdfScreenShell activePath="/dashboard" pageTitle="Dashboard">
          <DashboardPage />
        </PdfScreenShell>
      )
    },
    {
      id: 5,
      title: 'Upload Report',
      component: (
        <PdfScreenShell activePath="/upload" pageTitle="Upload Report">
          <UploadPage />
        </PdfScreenShell>
      )
    },
    {
      id: 6,
      title: 'My Reports',
      component: (
        <PdfScreenShell activePath="/reports" pageTitle="My Reports">
          <ReportsPage />
        </PdfScreenShell>
      )
    },
    {
      id: 7,
      title: 'Report Details',
      component: (
        <PdfScreenShell activePath="/reports" breadcrumbParent="My Reports" pageTitle="Report Details">
          <ReportDetailsPage />
        </PdfScreenShell>
      )
    },
    {
      id: 8,
      title: 'Compare Reports',
      component: (
        <PdfScreenShell activePath="/compare" pageTitle="Compare Reports">
          <ComparePage />
        </PdfScreenShell>
      )
    },
    {
      id: 9,
      title: 'Comparison Result – Table View',
      component: (
        <PdfScreenShell activePath="/compare" breadcrumbParent="Compare Reports" pageTitle="Comparison Result (Table)">
          <CompareTableView />
        </PdfScreenShell>
      )
    },
    {
      id: 10,
      title: 'Comparison Result – Graph View',
      component: (
        <PdfScreenShell activePath="/compare" breadcrumbParent="Compare Reports" pageTitle="Comparison Result (Graph)">
          <CompareGraphView />
        </PdfScreenShell>
      )
    },
    {
      id: 11,
      title: 'Vaccine Records',
      component: (
        <PdfScreenShell activePath="/vaccines" pageTitle="Vaccine Records">
          <VaccinePage />
        </PdfScreenShell>
      )
    },
    {
      id: 12,
      title: 'Share Report',
      component: (
        <PdfScreenShell activePath="/share" pageTitle="Share Report">
          <SharePage />
        </PdfScreenShell>
      )
    },
    {
      id: 13,
      title: 'Profile',
      component: (
        <PdfScreenShell activePath="/profile" pageTitle="Profile">
          <ProfilePage />
        </PdfScreenShell>
      )
    },
    {
      id: 14,
      title: 'Settings',
      component: (
        <PdfScreenShell activePath="/settings" pageTitle="Settings">
          <SettingsPage />
        </PdfScreenShell>
      )
    },
    {
      id: 15,
      title: 'Notifications',
      component: (
        <PdfScreenShell activePath="/notifications" pageTitle="Notifications">
          <NotificationsPage />
        </PdfScreenShell>
      )
    },
    {
      id: 16,
      title: 'Empty / Error States',
      component: (
        <PdfScreenShell activePath="/states" pageTitle="System States">
          <EmptyStatesPage />
        </PdfScreenShell>
      )
    }
  ];

  return (
    <div>
      {/* Fixed Screen Toolbar for Print & Quick Jumps (Hidden in @media print) */}
      <div
        className="no-print"
        style={{
          position: 'sticky',
          top: 0,
          left: 0,
          right: 0,
          zIndex: 1000,
          backgroundColor: '#151515',
          color: '#FFFFFF',
          padding: '12px 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
          borderBottom: '1px solid #242424'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <Link
            to="/dashboard"
            className="btn btn-secondary btn-sm"
            style={{ backgroundColor: '#1D1D1D', color: '#FFF', borderColor: '#292929', gap: '6px' }}
          >
            <ArrowLeft size={14} />
            <span>Back to Dashboard</span>
          </Link>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '14px', fontWeight: 700, color: '#FFF' }}>
              LabReportHub — High-Fidelity Design Presentation (16 Pages)
            </span>
            <span style={{ fontSize: '11px', color: '#A8A8A8' }}>
              A4 Landscape (297mm × 210mm) • Zero Margin • Clean Presentation Format
            </span>
          </div>
        </div>

        {/* Quick jump to page selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <select
            onChange={(e) => {
              const el = document.getElementById(e.target.value);
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              backgroundColor: '#1D1D1D',
              color: '#FFF',
              border: '1px solid #292929',
              fontSize: '12.5px',
              outline: 'none',
              cursor: 'pointer'
            }}
          >
            {screens.map((s) => (
              <option key={s.id} value={`page-${s.id}`}>
                Page {s.id}: {s.title}
              </option>
            ))}
          </select>

          <button
            onClick={handlePrint}
            className="btn btn-brand btn-sm"
            style={{ gap: '8px', padding: '8px 18px', fontSize: '13px' }}
          >
            <Printer size={16} />
            <span>Print to PDF / Save PDF</span>
          </button>
        </div>
      </div>

      {/* Main Container rendering all 16 pages */}
      <div className="pdf-container">
        {screens.map((screen) => (
          <section
            key={screen.id}
            className="pdf-page"
            id={`page-${screen.id}`}
            style={screen.id === 1 ? { backgroundColor: '#151515' } : undefined}
          >
            {/* Screen Preview Badge (Hidden in Print) */}
            <div className="pdf-page-screen-badge no-print">
              PAGE {screen.id} OF 16 • {screen.title.toUpperCase()}
            </div>

            {/* Desktop viewport container scaled to 297mm x 210mm */}
            <div
              className="pdf-screen-viewport"
              style={screen.id === 1 ? { backgroundColor: '#151515' } : undefined}
            >
              {screen.component}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
