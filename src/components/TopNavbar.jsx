import React, { useState, useRef, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  Search,
  Upload,
  ChevronRight,
  UserPlus,
  Menu
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { dropdownVariants } from './animations/variants';

export default function TopNavbar({ onMenuClick = () => {} }) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, doctorProfile, diagnosticCenterProfile, notifications, unreadCount, markAsRead } = useApp();
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const notifContainerRef = useRef(null);

  useEffect(() => {
    if (!showNotifMenu) return;
    const handlePointerDown = (event) => {
      if (notifContainerRef.current && !notifContainerRef.current.contains(event.target)) {
        setShowNotifMenu(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowNotifMenu(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showNotifMenu]);

  const role = user?.role || 'patient';
  const isApprovedDoctor = role === 'doctor' && doctorProfile?.verification_status === 'approved';
  const isApprovedCenter = role === 'diagnostic_center' && diagnosticCenterProfile?.verification_status === 'approved';
  const isUnlockedAdmin = role === 'admin' && !user?.mustChangePassword;

  const path = location.pathname;
  let pageTitle = 'Dashboard';
  let parent = null;

  if (path === '/dashboard') pageTitle = 'Dashboard';
  else if (path === '/reports') pageTitle = 'My Reports';
  else if (path === '/vaccines') pageTitle = 'Vaccine Records';
  else if (path.startsWith('/reports/')) {
    parent = { title: 'My Reports', path: '/reports' };
    pageTitle = 'Report Details';
  }
  else if (path === '/upload' || path === '/reports/upload') pageTitle = 'Upload Report';
  else if (path === '/compare') pageTitle = 'Compare Reports';
  else if (path === '/compare/table') {
    parent = { title: 'Compare Reports', path: '/compare' };
    pageTitle = 'Comparison Result (Table)';
  }
  else if (path === '/compare/graph') {
    parent = { title: 'Compare Reports', path: '/compare' };
    pageTitle = 'Comparison Result (Graph)';
  }
  else if (path === '/share' || path === '/sharing') pageTitle = 'Share Report';
  else if (path === '/doctors') pageTitle = 'My Doctors';
  else if (path === '/prescriptions') pageTitle = 'Prescriptions';
  else if (path === '/referrals') pageTitle = 'Requested Tests';
  else if (path === '/doctor/dashboard') pageTitle = 'Doctor Overview';
  else if (path === '/doctor/patients') pageTitle = 'My Patients';
  else if (path.startsWith('/doctor/patients/')) {
    parent = { title: 'My Patients', path: '/doctor/patients' };
    pageTitle = 'Patient Medical Profile';
  }
  else if (path === '/doctor/connections') pageTitle = 'Connection Requests';
  else if (path === '/doctor/prescriptions') pageTitle = 'Doctor Prescriptions';
  else if (path === '/doctor/referrals') pageTitle = 'Test Referrals';
  else if (path === '/doctor/profile') pageTitle = 'Professional Profile';
  else if (path === '/diagnostic-center/dashboard') pageTitle = 'Diagnostic Center Overview';
  else if (path === '/diagnostic-center/patients') pageTitle = 'Center Patients';
  else if (path === '/diagnostic-center/referrals') pageTitle = 'Incoming Doctor Referrals';
  else if (path === '/diagnostic-center/orders') pageTitle = 'Test Orders & Payments';
  else if (path === '/diagnostic-center/reports') pageTitle = 'Diagnostic Report Uploads';
  else if (path === '/diagnostic-center/profile') pageTitle = 'Diagnostic Center Profile';
  else if (path === '/admin/dashboard') pageTitle = 'Admin Dashboard';
  else if (path === '/admin/users') pageTitle = 'User Management';
  else if (path === '/admin/doctors') pageTitle = 'Verification Queue';
  else if (path === '/admin/data') pageTitle = 'Platform Data';
  else if (path === '/admin/change-password') pageTitle = 'Set Permanent Password';
  else if (path === '/profile') pageTitle = 'Profile';
  else if (path === '/settings') pageTitle = 'Settings';
  else if (path === '/notifications') pageTitle = 'Notifications';
  else if (path === '/states') pageTitle = 'System States';

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    if (role === 'doctor' && isApprovedDoctor) {
      navigate(`/doctor/patients?q=${encodeURIComponent(searchQuery.trim())}`);
    } else if (role === 'diagnostic_center' && isApprovedCenter) {
      navigate(`/diagnostic-center/patients?q=${encodeURIComponent(searchQuery.trim())}`);
    } else if (isUnlockedAdmin) {
      navigate(`/admin/users?q=${encodeURIComponent(searchQuery.trim())}`);
    } else if (role === 'patient') {
      navigate(`/reports?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <header
      className="top-navbar"
      style={{
        height: 'var(--topbar-height)',
        backgroundColor: 'var(--white)',
        borderBottom: '1px solid var(--cream-border)',
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        zIndex: 90
      }}
    >
      {/* Left side: Hamburger button on mobile + Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button
          className="mobile-menu-btn"
          onClick={onMenuClick}
          aria-label="Toggle navigation drawer"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--black)',
            cursor: 'pointer',
            padding: '8px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '44px',
            minWidth: '44px'
          }}
        >
          <Menu size={22} />
        </button>

        <div className="breadcrumb">
          <span style={{ fontWeight: 600, color: 'var(--medium-gray)' }}>LabReportHub</span>
          <ChevronRight size={14} color="var(--muted-gray)" />
          {parent && (
            <>
              <Link to={parent.path} style={{ color: 'var(--charcoal)', fontWeight: 500 }}>
                {parent.title}
              </Link>
              <ChevronRight size={14} color="var(--muted-gray)" />
            </>
          )}
          <span style={{ fontWeight: 700, color: 'var(--black)' }}>{pageTitle}</span>
        </div>
      </div>

      {/* Center/Right Utilities */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {(role === 'patient' || isApprovedDoctor || isApprovedCenter || isUnlockedAdmin) && (
          <form onSubmit={handleSearchSubmit} className="desktop-search" style={{ position: 'relative', width: '240px' }}>
            <Search
              size={16}
              color="var(--muted-gray)"
              style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              placeholder={
                role === 'doctor'
                  ? 'Search connected patients...'
                  : role === 'diagnostic_center'
                    ? 'Search patients by name...'
                    : role === 'admin'
                      ? 'Search platform users...'
                      : 'Search reports or tests...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 12px 8px 36px',
                borderRadius: 'var(--radius-full)',
                border: '1px solid var(--cream-border)',
                backgroundColor: 'var(--cream)',
                fontSize: '13px',
                outline: 'none',
                transition: 'all 0.15s ease'
              }}
            />
          </form>
        )}

        {role === 'patient' && path !== '/upload' && (
          <Link to="/upload" className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
            <Upload size={14} strokeWidth={2.4} />
            <span className="btn-label-desktop">Upload</span>
          </Link>
        )}

        {isApprovedDoctor && path !== '/doctor/connections' && (
          <Link to="/doctor/connections" className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
            <UserPlus size={14} strokeWidth={2.4} />
            <span className="btn-label-desktop">Connect Patient</span>
          </Link>
        )}

        {isApprovedCenter && path !== '/diagnostic-center/orders' && (
          <Link to="/diagnostic-center/orders" className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
            <Upload size={14} strokeWidth={2.4} />
            <span className="btn-label-desktop">Orders & Billing</span>
          </Link>
        )}

        {/* Notification Bell with Badge */}
        <div ref={notifContainerRef} style={{ position: 'relative' }}>
          <button
            type="button"
            onClick={() => setShowNotifMenu(prev => !prev)}
            className="icon-btn"
            aria-label="View notifications"
            aria-expanded={showNotifMenu}
            aria-haspopup="true"
          >
            <Bell size={18} />
            {unreadCount > 0 && <span className="notification-indicator" />}
          </button>

          <AnimatePresence>
            {showNotifMenu && (
              <motion.div
                initial="hidden"
                animate="visible"
                exit="exit"
                variants={dropdownVariants}
                className="card"
                style={{
                  position: 'absolute',
                  right: 0,
                  top: '48px',
                  width: '320px',
                  maxWidth: 'calc(100vw - 32px)',
                  padding: '0',
                  zIndex: 100,
                  boxShadow: 'var(--shadow-floating)'
                }}
              >
                <div
                  style={{
                    padding: '12px 16px',
                    borderBottom: '1px solid var(--cream-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: 'var(--cream-light)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 700, fontSize: '13px', color: 'var(--black)' }}>Notifications</span>
                    {unreadCount > 0 && (
                      <span className="badge badge-orange" style={{ fontSize: '10px', padding: '1px 6px' }}>
                        {unreadCount} new
                      </span>
                    )}
                  </div>
                  <Link
                    to="/notifications"
                    onClick={() => setShowNotifMenu(false)}
                    style={{ fontSize: '11.5px', color: 'var(--orange)', fontWeight: 600 }}
                  >
                    View all
                  </Link>
                </div>

                <div style={{ maxHeight: '280px', overflowY: 'auto' }}>
                  {notifications.length === 0 ? (
                    <div style={{ padding: '18px', textAlign: 'center', fontSize: '12px', color: 'var(--text-secondary)' }}>
                      No notifications yet.
                    </div>
                  ) : (
                    notifications.slice(0, 5).map((n) => (
                      <div
                        key={n.id}
                        onClick={() => {
                          markAsRead(n.id);
                          setShowNotifMenu(false);
                          navigate(n.actionUrl || '/notifications');
                        }}
                        style={{
                          padding: '10px 14px',
                          borderBottom: '1px solid var(--cream-border)',
                          cursor: 'pointer',
                          backgroundColor: n.read ? 'transparent' : 'rgba(212, 106, 31, 0.04)',
                          transition: 'background 0.15s ease'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ fontSize: '12.5px', fontWeight: n.read ? 600 : 700, color: 'var(--black)' }}>
                            {n.title}
                          </span>
                          <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>{n.timeAgo || 'Recent'}</span>
                        </div>
                        <p
                          style={{
                            fontSize: '11.5px',
                            color: 'var(--text-secondary)',
                            margin: '2px 0 0 0',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {n.description}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}
