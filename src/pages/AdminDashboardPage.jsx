import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Stethoscope,
  Building2,
  FileText,
  FlaskConical,
  CreditCard,
  ShieldCheck,
  Activity,
  RefreshCw,
  ArrowRight,
  Database,
  Clock
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import adminService from '../services/adminService';
import StatCard from '../components/StatCard';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

export default function AdminDashboardPage() {
  const { isSupabaseConfigured, showToast } = useApp();
  const [summary, setSummary] = useState(null);
  const [recentActivities, setRecentActivities] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const data = await adminService.getDashboardSummary();
      setSummary(data.summary || null);
      setRecentActivities(data.recentActivities || []);
    } catch (err) {
      showToast(err.message || 'Unable to load admin summary.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [isSupabaseConfigured, showToast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const s = summary || {};
  const pendingTotal = (s.pendingDoctors || 0) + (s.pendingDiagnosticCenters || 0);

  return (
    <div style={{ maxWidth: '1120px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Platform Administration Dashboard
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Real-time oversight of users, verification queues, diagnostic orders, payments, medical records, and audit trails.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" onClick={loadDashboard} className="btn btn-secondary btn-sm" style={{ gap: '6px', minHeight: '40px' }}>
            <RefreshCw size={14} />
            <span>Refresh Metrics</span>
          </button>
          <Link to="/admin/users" className="btn btn-brand btn-sm" style={{ gap: '6px', minHeight: '40px' }}>
            <Users size={14} />
            <span>Manage Users</span>
          </Link>
        </div>
      </div>

      {/* Retained Synthetic Verification Data Notice (if any) */}
      {(s.retainedSyntheticTestAccounts > 0 || s.retainedSyntheticOrders > 0) && (
        <div
          className="card"
          style={{
            padding: '12px 16px',
            borderLeft: '4px solid var(--orange)',
            backgroundColor: '#FFF9F2',
            fontSize: '13px',
            color: 'var(--charcoal)'
          }}
        >
          <strong>Verification Containment Active:</strong>{' '}
          {s.retainedSyntheticTestAccounts} suspended synthetic test account(s) and{' '}
          {s.retainedSyntheticOrders} synthetic order(s) remain locked by immutable ledger history and are excluded from the live platform KPI totals below until purged via SQL Editor.
        </div>
      )}

      {/* Primary KPI Grid */}
      <div className="stat-grid-responsive" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px' }}>
        <StatCard
          title="Total Users"
          value={s.totalUsers || 0}
          subtitle={`${s.totalPatients || 0} Patients • ${s.totalAdmins || 0} Admins`}
          icon={Users}
          iconBg="var(--cream)"
          iconColor="var(--charcoal)"
          badgeText={s.inactiveAccounts ? `${s.inactiveAccounts} Restricted` : 'All Active'}
          badgeType={s.inactiveAccounts ? 'attention' : 'normal'}
          isLoading={isLoading}
        />
        <StatCard
          title="Providers & Centers"
          value={(s.totalDoctors || 0) + (s.totalDiagnosticCenters || 0)}
          subtitle={`${s.totalDoctors || 0} Doctors • ${s.totalDiagnosticCenters || 0} Centers`}
          icon={Building2}
          iconBg="var(--orange-soft)"
          iconColor="var(--orange)"
          badgeText={pendingTotal > 0 ? `${pendingTotal} Pending` : 'Queue Clear'}
          badgeType={pendingTotal > 0 ? 'attention' : 'normal'}
          isLoading={isLoading}
        />
        <StatCard
          title="Medical Reports & Referrals"
          value={s.totalMedicalReports || 0}
          subtitle={`${s.activeReferrals || 0} active referrals • ${s.totalVaccines || 0} vaccines`}
          icon={FileText}
          iconBg="var(--cream)"
          iconColor="var(--charcoal)"
          badgeText={`${s.activeConnections || 0} Care Links`}
          badgeType="neutral"
          isLoading={isLoading}
        />
        <StatCard
          title="Outstanding Dues"
          value={(s.outstandingAmount || 0).toFixed(2)}
          subtitle={`${s.diagnosticOrders || 0} orders • Collected ${(s.collectedAmount || 0).toFixed(2)}`}
          icon={CreditCard}
          iconBg="var(--yellow-soft)"
          iconColor="var(--yellow-dark)"
          badgeText="Receivables"
          badgeType={s.outstandingAmount > 0 ? 'attention' : 'normal'}
          isLoading={isLoading}
        />
      </div>

      {/* Breakdown & Verification Queues */}
      <div className="grid-2" style={{ gap: '16px', alignItems: 'start' }}>
        <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
              Verification & Role Distribution
            </h2>
            <Link to="/admin/doctors" style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--orange)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span>Open Verification Queue</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {isLoading ? (
            <SkeletonLoader height="140px" />
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
              <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)', backgroundColor: 'var(--warm-white)' }}>
                <div style={{ fontSize: '12px', color: 'var(--dark-muted)', fontWeight: 600 }}>Pending Doctor Reviews</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--black)', marginTop: '2px' }}>{s.pendingDoctors || 0}</div>
              </div>
              <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)', backgroundColor: 'var(--warm-white)' }}>
                <div style={{ fontSize: '12px', color: 'var(--dark-muted)', fontWeight: 600 }}>Pending Center Reviews</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--black)', marginTop: '2px' }}>{s.pendingDiagnosticCenters || 0}</div>
              </div>
              <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)', backgroundColor: 'var(--warm-white)' }}>
                <div style={{ fontSize: '12px', color: 'var(--dark-muted)', fontWeight: 600 }}>Total Patients</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--black)', marginTop: '2px' }}>{s.totalPatients || 0}</div>
              </div>
              <div style={{ padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--cream-border)', backgroundColor: 'var(--warm-white)' }}>
                <div style={{ fontSize: '12px', color: 'var(--dark-muted)', fontWeight: 600 }}>Prescriptions & Orders</div>
                <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--black)', marginTop: '2px' }}>
                  {(s.totalPrescriptions || 0)} / {(s.diagnosticOrders || 0)}
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
            <Link to="/admin/users" className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
              <Users size={14} />
              <span>Directory & Account Governance</span>
            </Link>
            <Link to="/admin/data" className="btn btn-secondary btn-sm" style={{ gap: '6px' }}>
              <Database size={14} />
              <span>Platform Data Manager</span>
            </Link>
          </div>
        </div>

        {/* Recent Administrative Activity */}
        <div className="card" style={{ padding: '18px 20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Activity size={16} color="var(--orange)" />
              <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                Recent Administrative Activity
              </h2>
            </div>
            <Link to="/admin/data?tab=audit_logs" style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--orange)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <span>Full Audit Log</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {isLoading ? (
            <SkeletonLoader height="160px" />
          ) : recentActivities.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '300px', overflowY: 'auto' }}>
              {recentActivities.slice(0, 10).map(log => (
                <div
                  key={log.id}
                  style={{
                    padding: '9px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--cream-border)',
                    backgroundColor: 'var(--warm-white)',
                    fontSize: '12.5px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, color: 'var(--black)' }}>
                      {log.action.replace(/_/g, ' ')}
                    </span>
                    <span style={{ fontSize: '11.5px', color: 'var(--dark-muted)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                      <Clock size={11} />
                      {formatDisplayDate(log.created_at?.slice(0, 10))}
                    </span>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                    Actor: <strong>{log.actorName}</strong> ({log.actor_role || 'system'}) • Entity: {log.entity_type}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: '13px', color: 'var(--text-muted)', margin: 0 }}>
              No system activity logged yet.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
