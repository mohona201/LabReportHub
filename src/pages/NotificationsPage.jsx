import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  FileCheck,
  GitCompare,
  Share2,
  Clock,
  CheckCheck,
  Filter,
  CheckCircle2,
  Trash2,
  ArrowRight,
  Syringe,
  FileText
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import SkeletonLoader from '../components/animations/SkeletonLoader';

export default function NotificationsPage() {
  const navigate = useNavigate();
  const {
    notifications,
    markAsRead,
    markAllNotificationsAsRead,
    unreadCount,
    showToast,
    isLoadingData
  } = useApp();

  const [activeFilter, setActiveFilter] = useState('ALL');

  const getCategoryDetails = (category) => {
    switch (category) {
      case 'Test Reminder':
        return {
          icon: <Clock size={18} color="var(--yellow-dark)" />,
          label: 'Test Reminder',
          badgeClass: 'badge-attention',
          route: '/reports/rep-001'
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
      default:
        return {
          icon: <Bell size={18} color="var(--charcoal)" />,
          label: 'Notice',
          badgeClass: 'badge-neutral',
          route: '/dashboard'
        };
    }
  };

  const filteredNotifs = notifications.filter(n => {
    if (activeFilter === 'ALL') return true;
    if (activeFilter === 'UNREAD') return !n.read;
    return n.category === activeFilter;
  });

  return (
    <div style={{ maxWidth: '840px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--dark-black)', letterSpacing: '-0.025em' }}>
              Notifications & Reminders
            </h1>
            {unreadCount > 0 && (
              <span className="badge badge-orange" style={{ fontSize: '12px' }}>
                {unreadCount} unread
              </span>
            )}
          </div>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Updates on report uploads, comparison summaries, vaccine schedules, and repeat test reminders.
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
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {[
          { id: 'ALL', label: 'All Notifications' },
          { id: 'UNREAD', label: `Unread (${unreadCount})` },
          { id: 'Test Reminder', label: 'Test Reminders' },
          { id: 'Vaccine Reminder', label: 'Vaccine Reminders' },
          { id: 'Report Uploaded', label: 'Uploads' },
          { id: 'Comparison Complete', label: 'Comparisons' },
          { id: 'Report Shared', label: 'Shared' }
        ].map((tab) => (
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
              const cat = getCategoryDetails(item.category);
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    markAsRead(item.id);
                    navigate(cat.route);
                  }}
                  style={{
                    padding: '16px 20px',
                    borderBottom: '1px solid var(--border-subtle)',
                    backgroundColor: !item.read ? 'var(--orange-light)' : 'var(--pure-white)',
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    transition: 'background-color 0.15s ease',
                    position: 'relative'
                  }}
                >
                  {/* Subtle orange indicator bar on unread */}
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

                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px' }}>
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

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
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
                        {item.timestamp}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px', flexShrink: 0 }}>
                    <span style={{ fontSize: '12px', color: 'var(--primary-orange)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span>View</span>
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
              You are completely up to date with your laboratory records and immunization reminders!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
