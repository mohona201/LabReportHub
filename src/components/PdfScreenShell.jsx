import React from 'react';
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
  Search,
  Upload,
  ChevronRight,
  ShieldCheck,
  Syringe
} from 'lucide-react';
import BrandLogo from './BrandLogo';

export default function PdfScreenShell({
  activePath,
  pageTitle,
  breadcrumbParent,
  patientName = 'Verified Patient',
  patientEmail = 'patient@vault.local',
  patientInitials = 'VP',
  children
}) {
  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'My Reports', path: '/reports', icon: FileText },
    { label: 'Vaccine Records', path: '/vaccines', icon: Syringe },
    { label: 'Compare Reports', path: '/compare', icon: GitCompare },
    { label: 'Share Reports', path: '/share', icon: Share2 },
    { label: 'Notifications', path: '/notifications', icon: Bell, badge: 1 },
    { label: 'Profile', path: '/profile', icon: User },
    { label: 'Settings', path: '/settings', icon: Settings },
    { label: 'System States', path: '/states', icon: AlertOctagon }
  ];

  return (
    <div
      style={{
        width: '1440px',
        height: '1018px',
        display: 'flex',
        backgroundColor: 'var(--warm-white)',
        overflow: 'hidden',
        position: 'relative'
      }}
    >
      {/* Left Desktop Sidebar: Formal Dark */}
      <aside
        style={{
          width: '240px',
          height: '100%',
          backgroundColor: '#151515',
          borderRight: '1px solid #242424',
          display: 'flex',
          flexDirection: 'column',
          flexShrink: 0
        }}
      >
        <div style={{ padding: '24px 20px', borderBottom: '1px solid #1F1F1F' }}>
          <BrandLogo size="medium" clickable={false} theme="dark" />
        </div>

        <nav style={{ flex: 1, padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#6E6E6E',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              padding: '4px 12px 10px 12px'
            }}
          >
            Menu
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.path === activePath ||
              (activePath.startsWith('/compare') && item.path === '/compare') ||
              (activePath.startsWith('/reports') && item.path === '/reports') ||
              (activePath.startsWith('/vaccines') && item.path === '/vaccines');

            return (
              <div
                key={item.path}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '9px 14px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '13px',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? '#FFFFFF' : '#A8A8A8',
                  backgroundColor: isActive ? 'rgba(212, 106, 31, 0.12)' : 'transparent',
                  borderLeft: isActive ? '3px solid #D46A1F' : '3px solid transparent'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Icon size={17} strokeWidth={2.1} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span
                    style={{
                      backgroundColor: '#D46A1F',
                      color: '#FFFFFF',
                      fontSize: '10.5px',
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: 'var(--radius-full)'
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </div>
            );
          })}
        </nav>

        {/* User Mini Profile */}
        <div
          style={{
            padding: '16px 14px',
            borderTop: '1px solid #1F1F1F',
            backgroundColor: '#0F0F0F',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px'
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
              {patientInitials}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#FFFFFF' }}>
                {patientName}
              </span>
              <span style={{ fontSize: '11px', color: '#8E8E8E' }}>
                {patientEmail}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Area */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, height: '100%' }}>
        {/* Top Navbar: Warm White with Dark Text & Charcoal Icons */}
        <header
          style={{
            height: '62px',
            backgroundColor: 'var(--white)',
            borderBottom: '1px solid var(--cream-border)',
            padding: '0 32px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0
          }}
        >
          <div className="breadcrumb" style={{ fontSize: '12.5px' }}>
            <span style={{ fontWeight: 600, color: 'var(--medium-gray)' }}>LabReportHub</span>
            <ChevronRight size={13} color="var(--muted-gray)" />
            {breadcrumbParent && (
              <>
                <span style={{ color: 'var(--charcoal)', fontWeight: 500 }}>{breadcrumbParent}</span>
                <ChevronRight size={13} color="var(--muted-gray)" />
              </>
            )}
            <span style={{ fontWeight: 700, color: 'var(--black)' }}>{pageTitle}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div style={{ position: 'relative', width: '220px' }}>
              <Search
                size={14}
                color="var(--muted-gray)"
                style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                readOnly
                placeholder="Search reports or tests..."
                style={{
                  width: '100%',
                  padding: '6px 12px 6px 30px',
                  borderRadius: 'var(--radius-full)',
                  border: '1px solid var(--cream-border)',
                  backgroundColor: 'var(--cream)',
                  fontSize: '12px'
                }}
              />
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '4px 8px',
                borderRadius: 'var(--radius-md)'
              }}
            >
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--charcoal)',
                  color: 'var(--white)',
                  fontWeight: 700,
                  fontSize: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {patientInitials}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--black)' }}>
                  {patientName}
                </span>
                <span style={{ fontSize: '10px', color: 'var(--green)', fontWeight: 600 }}>Verified</span>
              </div>
            </div>
          </div>
        </header>

        {/* Content Area - Optimized padding for presentation density */}
        <main style={{ flex: 1, padding: '16px 28px', overflow: 'hidden' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
