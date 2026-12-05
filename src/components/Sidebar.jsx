import React, { useEffect } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  GitCompare,
  Share2,
  User,
  Settings,
  Bell,
  AlertOctagon,
  LogOut,
  HelpCircle,
  Printer,
  Syringe,
  X,
  Stethoscope,
  Users,
  UserPlus,
  ClipboardList,
  FilePlus2,
  ShieldCheck,
  Lock,
  Building2,
  CreditCard,
  FileUp,
  FlaskConical,
  Database
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useApp } from '../context/AppContext';

export default function Sidebar({ isOpen = false, onClose = () => {} }) {
  const {
    user,
    doctorProfile,
    diagnosticCenterProfile,
    centerReferrals,
    diagnosticOrders,
    connections,
    referrals,
    unreadCount,
    logout,
    showToast
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const role = user?.role || 'patient';
  const isApprovedDoctor = role === 'doctor' && doctorProfile?.verification_status === 'approved';
  const isApprovedCenter = role === 'diagnostic_center' && diagnosticCenterProfile?.verification_status === 'approved';

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const handleSupportClick = () => {
    showToast('LabReportHub Support: support@labreporthub.edu | Department of CSE Capstone', 'info', 5000);
  };

  const pendingPatientInvites = (connections || []).filter(
    c => c.status === 'pending' && c.requestedBy === 'doctor'
  ).length;
  const pendingPatientReferrals = (referrals || []).filter(r => r.status === 'pending').length;

  const pendingDoctorRequests = (connections || []).filter(
    c => c.status === 'pending' && c.requestedBy === 'patient'
  ).length;
  const uploadedDoctorReferrals = (referrals || []).filter(r => r.status === 'result_uploaded').length;
  const pendingCenterReferrals = (centerReferrals || []).filter(r => ['pending', 'accepted', 'in_progress'].includes(r.status)).length;
  const pendingCenterDues = (diagnosticOrders || []).filter(o => o.order_status !== 'cancelled' && o.payment_status !== 'fully_paid').length;

  let navSections = [];

  if (role === 'doctor') {
    navSections = [
      {
        heading: 'Clinical Workspace',
        items: [
          { label: 'Overview', path: '/doctor/dashboard', icon: LayoutDashboard },
          { label: 'My Patients', path: '/doctor/patients', icon: Users, locked: !isApprovedDoctor },
          {
            label: 'Connection Requests',
            path: '/doctor/connections',
            icon: UserPlus,
            badge: isApprovedDoctor && pendingDoctorRequests > 0 ? pendingDoctorRequests : null,
            locked: !isApprovedDoctor
          },
          { label: 'Prescriptions', path: '/doctor/prescriptions', icon: FilePlus2, locked: !isApprovedDoctor },
          {
            label: 'Test Referrals',
            path: '/doctor/referrals',
            icon: ClipboardList,
            badge: isApprovedDoctor && uploadedDoctorReferrals > 0 ? uploadedDoctorReferrals : null,
            locked: !isApprovedDoctor
          }
        ]
      },
      {
        heading: 'Account',
        items: [
          { label: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount > 0 ? unreadCount : null },
          { label: 'Professional Profile', path: '/doctor/profile', icon: Stethoscope },
          { label: 'Settings', path: '/settings', icon: Settings }
        ]
      }
    ];
  } else if (role === 'diagnostic_center') {
    navSections = [
      {
        heading: 'Diagnostic Operations',
        items: [
          { label: 'Overview', path: '/diagnostic-center/dashboard', icon: LayoutDashboard },
          { label: 'Patients', path: '/diagnostic-center/patients', icon: Users, locked: !isApprovedCenter },
          {
            label: 'Doctor Referrals',
            path: '/diagnostic-center/referrals',
            icon: FlaskConical,
            badge: isApprovedCenter && pendingCenterReferrals > 0 ? pendingCenterReferrals : null,
            locked: !isApprovedCenter
          },
          {
            label: 'Tests & Payments',
            path: '/diagnostic-center/orders',
            icon: CreditCard,
            badge: isApprovedCenter && pendingCenterDues > 0 ? pendingCenterDues : null,
            locked: !isApprovedCenter
          },
          { label: 'Report Uploads', path: '/diagnostic-center/reports', icon: FileUp, locked: !isApprovedCenter }
        ]
      },
      {
        heading: 'Account',
        items: [
          { label: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount > 0 ? unreadCount : null },
          { label: 'Center Profile', path: '/diagnostic-center/profile', icon: Building2 },
          { label: 'Settings', path: '/settings', icon: Settings }
        ]
      }
    ];
  } else if (role === 'admin') {
    if (user?.mustChangePassword) {
      navSections = [
        {
          heading: 'Security Setup',
          items: [
            { label: 'Set Permanent Password', path: '/admin/change-password', icon: Lock }
          ]
        }
      ];
    } else {
      navSections = [
        {
          heading: 'Administration',
          items: [
            { label: 'Admin Dashboard', path: '/admin/dashboard', icon: LayoutDashboard },
            { label: 'User Management', path: '/admin/users', icon: Users },
            { label: 'Verification Queue', path: '/admin/doctors', icon: ShieldCheck },
            { label: 'Platform Data', path: '/admin/data', icon: Database },
            { label: 'Audit & Activity', path: '/admin/data?tab=audit_logs', icon: FileText }
          ]
        },
        {
          heading: 'Account',
          items: [
            { label: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount > 0 ? unreadCount : null },
            { label: 'Settings', path: '/settings', icon: Settings }
          ]
        }
      ];
    }
  } else {
    navSections = [
      {
        heading: 'Health Records',
        items: [
          { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
          { label: 'My Reports', path: '/reports', icon: FileText },
          { label: 'Compare Reports', path: '/compare', icon: GitCompare },
          { label: 'Vaccine Records', path: '/vaccines', icon: Syringe }
        ]
      },
      {
        heading: 'Doctor Care',
        items: [
          {
            label: 'My Doctors',
            path: '/doctors',
            icon: Stethoscope,
            badge: pendingPatientInvites > 0 ? pendingPatientInvites : null
          },
          { label: 'Prescriptions', path: '/prescriptions', icon: FilePlus2 },
          {
            label: 'Requested Tests',
            path: '/referrals',
            icon: ClipboardList,
            badge: pendingPatientReferrals > 0 ? pendingPatientReferrals : null
          }
        ]
      },
      {
        heading: 'Account',
        items: [
          { label: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount > 0 ? unreadCount : null },
          { label: 'Share Reports', path: '/share', icon: Share2 },
          { label: 'Profile', path: '/profile', icon: User },
          { label: 'Settings', path: '/settings', icon: Settings },
          { label: 'System States', path: '/states', icon: AlertOctagon }
        ]
      }
    ];
  }

  return (
    <aside
      className={`app-sidebar ${isOpen ? 'sidebar-open' : ''}`}
      aria-label="Application navigation"
      style={{
        width: 'var(--sidebar-width)',
        height: '100vh',
        position: 'fixed',
        left: 0,
        top: 0,
        backgroundColor: '#151515',
        borderRight: '1px solid #242424',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 1000,
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
        transition: 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
        paddingTop: 'env(safe-area-inset-top, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)'
      }}
    >
      {/* Brand Header */}
      <div
        style={{
          padding: '20px',
          borderBottom: '1px solid #1F1F1F',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0
        }}
      >
        <BrandLogo
          size="medium"
          theme="dark"
          to={
            role === 'doctor'
              ? '/doctor/dashboard'
              : role === 'diagnostic_center'
                ? '/diagnostic-center/dashboard'
                : role === 'admin'
                  ? '/admin/dashboard'
                  : '/dashboard'
          }
        />
        <button
          className="mobile-close-btn"
          onClick={onClose}
          aria-label="Close navigation drawer"
          style={{
            background: 'transparent',
            border: 'none',
            color: '#8E8E8E',
            cursor: 'pointer',
            padding: '10px',
            minWidth: '44px',
            minHeight: '44px',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <X size={22} />
        </button>
      </div>

      {/* Main Navigation Links */}
      <nav
        style={{
          flex: 1,
          padding: '12px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px'
        }}
      >
        {navSections.map((section) => (
          <div key={section.heading} style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
            <div
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                color: '#6E6E6E',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                padding: '4px 12px 6px 12px'
              }}
            >
              {section.heading}
            </div>

            {section.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.locked ? (role === 'diagnostic_center' ? '/diagnostic-center/dashboard' : '/doctor/dashboard') : item.path}
                  onClick={onClose}
                  style={({ isActive }) => {
                    const active = item.path.includes('?tab=audit_logs')
                      ? location.pathname === '/admin/data' && location.search.includes('tab=audit_logs')
                      : item.path === '/admin/data'
                        ? location.pathname === '/admin/data' && !location.search.includes('tab=audit_logs')
                        : isActive;
                    return {
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '9px 14px',
                      minHeight: '44px',
                      borderRadius: 'var(--radius-md)',
                      textDecoration: 'none',
                      fontSize: '13.5px',
                      fontWeight: active && !item.locked ? 600 : 500,
                      color: item.locked ? '#666666' : active ? '#FFFFFF' : '#A8A8A8',
                      backgroundColor: active && !item.locked ? 'rgba(212, 106, 31, 0.12)' : 'transparent',
                      borderLeft: active && !item.locked ? '3px solid #D46A1F' : '3px solid transparent',
                      transition: 'all 0.15s ease'
                    };
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                    <Icon size={17} strokeWidth={2.1} />
                    <span>{item.label}</span>
                  </div>
                  {item.locked ? (
                    <Lock size={13} color="#666666" />
                  ) : item.badge ? (
                    <span
                      style={{
                        backgroundColor: '#D46A1F',
                        color: '#FFFFFF',
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 'var(--radius-full)'
                      }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </div>
        ))}

        {role === 'patient' && (
          <div style={{ marginTop: '8px', paddingTop: '12px', borderTop: '1px solid #222222' }}>
            <NavLink
              to="/design-pdf"
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '11px',
                padding: '10px 14px',
                minHeight: '44px',
                borderRadius: 'var(--radius-md)',
                textDecoration: 'none',
                fontSize: '13px',
                fontWeight: 600,
                color: '#E8F1EB',
                backgroundColor: 'rgba(57, 115, 90, 0.18)',
                border: '1px solid rgba(57, 115, 90, 0.4)',
                transition: 'all 0.15s ease'
              }}
            >
              <Printer size={16} strokeWidth={2.2} color="#5BAA86" />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ color: '#FFFFFF' }}>15-Page PDF Export</span>
                <span style={{ fontSize: '10px', color: '#97D5B6', fontWeight: 500 }}>Print / A4 Presentation</span>
              </div>
            </NavLink>
          </div>
        )}
      </nav>

      {/* User Section & Bottom Actions */}
      <div
        style={{
          padding: '16px 14px',
          borderTop: '1px solid #1F1F1F',
          backgroundColor: '#0F0F0F',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 'var(--radius-full)',
              backgroundColor: '#1D1D1D',
              color: '#FFFFFF',
              border: '1px solid #292929',
              fontWeight: 700,
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}
          >
            {user?.initials || (role === 'doctor' ? 'DR' : role === 'diagnostic_center' ? 'DC' : role === 'admin' ? 'AD' : 'PT')}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: '#FFFFFF',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
                overflow: 'hidden'
              }}
            >
              {user?.name || (role === 'doctor' ? 'Doctor' : role === 'diagnostic_center' ? 'Diagnostic Center' : role === 'admin' ? 'Administrator' : 'Patient')}
            </span>
            <span
              style={{
                fontSize: '11px',
                color: '#8E8E8E',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
                overflow: 'hidden'
              }}
            >
              {role === 'doctor'
                ? `${doctorProfile?.doctor_code || 'Doctor Account'}`
                : role === 'diagnostic_center'
                  ? `${diagnosticCenterProfile?.center_code || 'Diagnostic Center'}`
                  : role === 'admin'
                    ? 'Administrator'
                    : (user?.email || 'patient@example.com')}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '2px' }}>
          <button
            onClick={handleSupportClick}
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '8px 10px', minHeight: '38px', fontSize: '12px', gap: '5px', color: '#A0A0A0' }}
          >
            <HelpCircle size={14} />
            <span>Support</span>
          </button>
          <button
            onClick={handleLogout}
            type="button"
            className="btn btn-ghost btn-sm"
            style={{ padding: '8px 10px', minHeight: '38px', fontSize: '12px', gap: '5px', color: '#C97A7A' }}
          >
            <LogOut size={14} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
