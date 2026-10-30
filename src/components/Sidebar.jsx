import React, { useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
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
  X
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useApp } from '../context/AppContext';

export default function Sidebar({ isOpen = false, onClose = () => {} }) {
  const { user, unreadCount, logout, showToast } = useApp();
  const navigate = useNavigate();

  // Close sidebar on Escape key when open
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

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'My Reports', path: '/reports', icon: FileText },
    { label: 'Vaccine Records', path: '/vaccines', icon: Syringe },
    { label: 'Compare Reports', path: '/compare', icon: GitCompare },
    { label: 'Share Reports', path: '/share', icon: Share2 },
    { label: 'Notifications', path: '/notifications', icon: Bell, badge: unreadCount > 0 ? unreadCount : null },
    { label: 'Profile', path: '/profile', icon: User },
    { label: 'Settings', path: '/settings', icon: Settings },
    { label: 'System States', path: '/states', icon: AlertOctagon }
  ];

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
        <BrandLogo size="medium" theme="dark" />
        {/* Mobile close button with 44px tap target */}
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
            display: 'flex',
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
          padding: '16px 12px',
          display: 'flex',
          flexDirection: 'column',
          gap: '4px'
        }}
      >
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: '#6E6E6E',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            padding: '4px 12px 8px 12px'
          }}
        >
          Menu
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              onClick={onClose}
              style={({ isActive }) => ({
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 14px',
                minHeight: '44px',
                borderRadius: 'var(--radius-md)',
                textDecoration: 'none',
                fontSize: '13.5px',
                fontWeight: isActive ? 600 : 500,
                color: isActive ? '#FFFFFF' : '#A8A8A8',
                backgroundColor: isActive ? 'rgba(212, 106, 31, 0.12)' : 'transparent',
                borderLeft: isActive ? '3px solid #D46A1F' : '3px solid transparent',
                transition: 'all 0.15s ease'
              })}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                <Icon size={18} strokeWidth={2.1} />
                <span>{item.label}</span>
              </div>
              {item.badge && (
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
              )}
            </NavLink>
          );
        })}

        {/* Presentation PDF direct link */}
        <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid #222222' }}>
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
        {/* User Mini Profile */}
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
            {user?.initials || 'PT'}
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
              {user?.name || 'Patient'}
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
              {user?.email || 'patient@example.com'}
            </span>
          </div>
        </div>

        {/* Footer controls: Support & Logout with touch targets */}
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
