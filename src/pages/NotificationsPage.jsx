import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  FileCheck,
  GitCompare,
  Share2,
  Clock,
  CheckCheck,
  ArrowRight,
  Syringe,
  Stethoscope,
  FilePlus2,
  ClipboardList,
  ShieldCheck
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import SkeletonLoader from '../components/animations/SkeletonLoader';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const {
    user,
    notifications,
    markAsRead,
    markAllNotificationsAsRead,
    unreadCount,
    isLoadingData
  } = useApp();

  const [activeFilter, setActiveFilter] = useState('ALL');
  const isDoctor = user?.role === 'doctor';

  const getCategoryDetails = (item) => {
    const category = item.category;
    switch (category) {
      case 'Test Reminder':
        return {
          icon: <Clock size={18} color="var(--yellow-dark)" />,
          label: 'Test Reminder',
          badgeClass: 'badge-attention',
          route: '/reports'
        };
      case 'Vaccine Reminder':
        return {
          icon: <Syringe size={18} color="var(--orange)" />,
          label: 'Vaccine Reminder',
          badgeClass: 'badge-orange',
          route: '/vaccines'
        };
      case 'Report Uploaded':
        return {
          icon: <FileCheck size={18} color="var(--charcoal)" />,
          label: 'Report Uploaded',
          badgeClass: 'badge-neutral',
          route: '/reports'
        };
      case 'Comparison Complete':
        return {
          icon: <GitCompare size={18} color="var(--charcoal)" />,
          label: 'Comparison Complete',
          badgeClass: 'badge-neutral',
          route: '/compare/table'
        };
      case 'Report Shared':
        return {
          icon: <Share2 size={18} color="var(--green)" />,
          label: 'Report Shared',
          badgeClass: 'badge-normal',
          route: '/share'
        };
      case 'Connection Request':
      case 'Connection Accepted':
      case 'Connection Rejected':
      case 'Connection Revoked':
        return {
          icon: <Stethoscope size={18} color={category === 'Connection Accepted' ? 'var(--green)' : 'var(--orange)'} />,
          label: category,
          badgeClass: category === 'Connection Accepted' ? 'badge-normal' : category === 'Connection Request' ? 'badge-attention' : 'badge-orange',
          route: isDoctor ? '/doctor/connections' : '/doctors'
        };
      case 'Prescription':
        return {
          icon: <FilePlus2 size={18} color="var(--green)" />,
          label: 'Prescription',
          badgeClass: 'badge-normal',
          route: '/prescriptions'
        };
      case 'Test Referral':
      case 'Referral Completed':
      case 'Referral Cancelled':
        return {
          icon: <ClipboardList size={18} color={category === 'Referral Completed' ? 'var(--green)' : 'var(--orange)'} />,
          label: category,
          badgeClass: category === 'Referral Completed' ? 'badge-normal' : category === 'Test Referral' ? 'badge-attention' : 'badge-orange',
          route: '/referrals'
        };
      case 'Referral Result':
        return {
          icon: <FileCheck size={18} color="var(--orange)" />,
          label: 'Result Uploaded',
          badgeClass: 'badge-orange',
          route: '/doctor/referrals'
        };
      case 'Doctor Verification':
        return {
          icon: <ShieldCheck size={18} color="var(--green)" />,
          label: 'Verification',
          badgeClass: 'badge-normal',
          route: '/doctor/dashboard'
        };
      default:
        return {
          icon: <Bell size={18} color="var(--charcoal)" />,
          label: category || 'Notice',
          badgeClass: 'badge-neutral',
          route: isDoctor ? '/doctor/dashboard' : '/dashboard'
        };
    }
  };

  const filteredNotifs = notifications.filter(n => {
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'UNREAD') return !n.read;
    if (activeFilter === 'Connections') {
      return ['Connection Request', 'Connection Accepted', 'Connection Rejected', 'Connection Revoked'].includes(n.category);
    }
    if (activeFilter === 'Referrals') {
      return ['Test Referral', 'Referral Result', 'Referral Completed', 'Referral Cancelled'].includes(n.category);
    }
    return n.category === activeFilter;
  });

  const filterTabs = isDoctor
    ? [
        { id: 'ALL', label: 'All Notifications' },
        { id: 'UNREAD', label: `Unread (${unreadCount})` },
        { id: 'Connections', label: 'Connections' },
        { id: 'Referrals', label: 'Test Referrals' },
        { id: 'Doctor Verification', label: 'Verification' }
      ]
    : [
        { id: 'ALL', label: 'All Notifications' },
        { id: 'UNREAD', label: `Unread (${unreadCount})` },
        { id: 'Connections', label: 'Doctors' },
        { id: 'Prescription', label: 'Prescriptions' },
        { id: 'Referrals', label: 'Requested Tests' },
        { id: 'Test Reminder', label: 'Test Reminders' },
        { id: 'Vaccine Reminder', label: 'Vaccine Reminders' }
      ];

  return (
    <div style={{ maxWidth: '840px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--dark-black)', letterSpacing: '-0.025em' }}>
              Notifications & Activity
            </h1>
            {unreadCount > 0 && (
              <span className="badge badge-orange" style={{ fontSize: '12px' }}>
                {unreadCount} unread
              </span>
            )}
          </div>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            {isDoctor
              ? 'Updates on patient connection requests, submitted referral results, and account verification.'
              : 'Updates on doctor connections, prescriptions, test referrals, report uploads, and reminders.'}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            onClick={markAllNotificationsAsRead}
            className="btn btn-secondary btn-sm"
            style={{ gap: '6px' }}
          >
            <CheckCheck size={15} />
            <span>Mark All as Read</span>
          </button>
        )}
      </div>

      {/* Filter Tabs */}
      <div className="tab-strip-scroll">
        {filterTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveFilter(tab.id)}
            className={`btn btn-sm ${activeFilter === tab.id ? 'btn-primary' : 'btn-secondary'}`}
            style={{ padding: '6px 14px', fontSize: '12.5px' }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Notifications List Card */}
      <div className="card" style={{ overflow: 'hidden' }}>
        {isLoadingData ? (
          <div style={{ padding: '16px' }}>
            <SkeletonLoader type="list" count={4} />
          </div>
        ) : filteredNotifs.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {filteredNotifs.map((item) => {
              const cat = getCategoryDetails(item);
              const targetRoute = item.actionUrl || cat.route;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    markAsRead(item.id);
                    navigate(targetRoute);
                  }}
                  style={{
                    padding: '16px 20px',
                    borderBottom: '1px solid var(--border-subtle)',
                    backgroundColor: !item.read ? 'var(--orange-subtle)' : 'var(--pure-white)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: '12px',
                    cursor: 'pointer',
                    transition: 'background-color 0.15s ease',
                    position: 'relative'
                  }}
                >
                  {!item.read && (
                    <div
                      style={{
                        position: 'absolute',
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: '4px',
                        backgroundColor: 'var(--primary-orange)'
                      }}
                    />
                  )}

                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', minWidth: 0 }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: !item.read ? 'var(--pure-white)' : 'var(--bg-subtle)',
                        border: '1px solid var(--border-neutral)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      {cat.icon}
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '14px', fontWeight: 700, color: 'var(--dark-black)' }}>
                          {item.title}
                        </span>
                        <span className={`badge ${cat.badgeClass}`} style={{ fontSize: '10.5px', padding: '1px 6px' }}>
                          {cat.label}
                        </span>
                        {!item.read && (
                          <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: 'var(--primary-orange)' }} />
                        )}
                      </div>
                      <p style={{ fontSize: '13px', color: 'var(--charcoal)', marginTop: '3px', lineHeight: 1.45, margin: '3px 0 0 0' }}>
                        {item.description}
                      </p>
                      <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginTop: '5px' }}>
                        {item.timestamp ? new Date(item.timestamp).toLocaleString() : ''}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', flexShrink: 0 }}>
                    <span style={{ fontSize: '12px', color: 'var(--primary-orange)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>Open</span>
                      <ArrowRight size={13} />
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ padding: '48px 24px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            <Bell size={32} color="var(--text-muted)" style={{ margin: '0 auto 12px auto' }} />
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--dark-black)' }}>
              No notifications in this filter
            </h3>
            <p style={{ fontSize: '13px', marginTop: '4px' }}>
              You are completely up to date!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
