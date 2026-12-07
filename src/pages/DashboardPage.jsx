import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FileText,
  Clock,
  Layers,
  Upload,
  GitCompare,
  ArrowRight,
  Eye,
  TrendingUp,
  ShieldAlert,
  ChevronRight,
  Activity,
  CheckCircle2,
  FileCheck2,
  Syringe,
  Scan,
  Bell,
  Calendar,
  AlertCircle,
  Plus
} from 'lucide-react';
import { motion } from 'framer-motion';
import StatCard from '../components/StatCard';
import StatusBadge from '../components/StatusBadge';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { useApp } from '../context/AppContext';

export default function DashboardPage() {
  const { user, reports, vaccines, reminders, referrals, diagnosticOrders, isLoadingData } = useApp();
  const navigate = useNavigate();

  const openReferralsCount = (referrals || []).filter(r => !['completed', 'cancelled'].includes(r.status)).length;
  const awaitingCenterCount = (referrals || []).filter(
    r => ['pending', 'accepted'].includes(r.status) && !r.diagnostic_center_id
  ).length;
  const pendingOrders = (diagnosticOrders || []).filter(
    o => o.order_status !== 'cancelled' && Number(o.due_amount) > 0
  );
  const outstandingDueTotal = pendingOrders.reduce((sum, o) => sum + Number(o.due_amount || 0), 0);

  // Distinct categories count
  const testCategories = Array.from(new Set(reports.map(r => r.category || r.shortName).filter(Boolean)));
  const recentReports = reports.slice(0, 4);
  const upcomingReminders = (reminders || []).filter(r => !r.status || r.status === 'upcoming');

  // Latest report parameters for trend preview
  const latestReport = reports[0];
  const trackedParameters = latestReport?.parameters?.slice(0, 3) || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      {/* Welcome Area & Quick Actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 style={{ fontSize: '23px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Hello, {user?.name ? user.name.split(' ')[0] : 'there'}!
          </h1>
          <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)', margin: '1px 0 0 0' }}>
            Here is your health report summary and record overview.
          </p>
        </div>

        {/* 4 Primary Quick Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', flexWrap: 'wrap' }}>
          <Link to="/upload" className="btn btn-brand btn-sm" style={{ gap: '5px', padding: '6px 12px', fontSize: '12px' }}>
            <Upload size={13} strokeWidth={2.4} />
            <span>Upload Report</span>
          </Link>
          <Link to="/compare" className="btn btn-secondary btn-sm" style={{ gap: '5px', padding: '6px 12px', fontSize: '12px' }}>
            <GitCompare size={13} />
            <span>Compare Reports</span>
          </Link>
          <Link to="/vaccines" className="btn btn-secondary btn-sm" style={{ gap: '5px', padding: '6px 12px', fontSize: '12px' }}>
            <Syringe size={13} />
            <span>Vaccines</span>
          </Link>
          <Link to="/share" className="btn btn-subtle btn-sm" style={{ gap: '5px', padding: '6px 12px', fontSize: '12px' }}>
            <FileCheck2 size={13} />
            <span>Share</span>
          </Link>
        </div>
      </div>

      {/* Medical Safety Disclaimer Banner */}
      <div className="disclaimer-banner" style={{ padding: '7px 14px', fontSize: '12px' }}>
        <Activity size={15} color="var(--orange)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Patient Records Notice:</strong> LabReportHub organizes clinical data points and historical laboratory metrics. It does not provide medical diagnoses or automated clinical judgments. Consult your doctor for medical advice.
        </span>
      </div>

      {/* Summary Stat Cards */}
      <div
        className="stat-grid-responsive"
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '10px'
        }}
      >
        <StatCard
          title="Total Reports"
          value={reports.length}
          subtitle={reports.length > 0 ? "Diagnostic documents cataloged" : "No reports added yet"}
          icon={FileText}
          iconBg="var(--cream)"
          iconColor="var(--charcoal)"
          badgeText="Vault Active"
          badgeType="neutral"
          isLoading={isLoadingData}
        />
        <StatCard
          title="Test Categories"
          value={testCategories.length}
          subtitle={testCategories.length > 0 ? testCategories.slice(0, 2).join(', ') : "None categorized"}
          icon={Layers}
          iconBg="var(--orange-soft)"
          iconColor="var(--orange)"
          badgeText="Categorized"
          badgeType="orange"
          isLoading={isLoadingData}
        />
        <StatCard
          title="Upcoming Reminders"
          value={upcomingReminders.length}
          subtitle={upcomingReminders.length > 0 ? `Next: ${upcomingReminders[0].formattedDueDate || upcomingReminders[0].dueDate}` : "No reminders due"}
          icon={Bell}
          iconBg="var(--yellow-soft)"
          iconColor="var(--yellow-dark)"
          badgeText={upcomingReminders.length > 0 ? "Scheduled" : "Clear"}
          badgeType="attention"
          isLoading={isLoadingData}
        />
        <StatCard
          title="Completed Vaccines"
          value={`${vaccines.filter(v => v.status === 'Completed').length} Doses`}
          subtitle="Immunization records logged"
          icon={Syringe}
          iconBg="var(--green-soft)"
          iconColor="var(--green)"
          badgeText="Immunized"
          badgeType="normal"
          isLoading={isLoadingData}
        />
      </div>

      {/* Active Doctor Referrals & Diagnostic Billing Banner */}
      {(openReferralsCount > 0 || pendingOrders.length > 0) && (
        <div
          className="card"
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--cream-light)',
            border: '1px solid var(--cream-border)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '10px'
          }}
        >
          <div style={{ fontSize: '13px', color: 'var(--charcoal)' }}>
            <strong>Diagnostic Referrals &amp; Billing:</strong>{' '}
            {openReferralsCount > 0 && (
              <span>
                {openReferralsCount} active test referral{openReferralsCount > 1 ? 's' : ''}
                {awaitingCenterCount > 0 ? ` (${awaitingCenterCount} awaiting Diagnostic Center selection)` : ''}
              </span>
            )}
            {openReferralsCount > 0 && pendingOrders.length > 0 && ' • '}
            {pendingOrders.length > 0 && (
              <span>
                {pendingOrders.length} active diagnostic order{pendingOrders.length > 1 ? 's' : ''} (Due:{' '}
                <strong>{outstandingDueTotal.toFixed(2)}</strong>)
              </span>
            )}
          </div>
          <Link to="/referrals" className="btn btn-brand btn-sm" style={{ gap: '6px' }}>
            <span>Open Test Referrals</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      )}

      {/* UPCOMING HEALTH REMINDERS SECTION */}
      <div
        className="card"
        style={{
          padding: '14px 18px',
          backgroundColor: 'var(--white)',
          border: '1px solid var(--cream-border)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                width: 28,
                height: 28,
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'var(--cream)',
                color: 'var(--charcoal)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--cream-border)'
              }}
            >
              <Bell size={14} strokeWidth={2.3} />
            </div>
            <div>
              <h3 style={{ fontSize: '14px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                Upcoming Health Reminders
              </h3>
              <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', margin: '1px 0 0 0' }}>
                Follow-up alerts for repeating diagnostic tests and scheduled vaccine boosters
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Link to="/notifications" className="btn btn-secondary btn-sm" style={{ fontSize: '11px', padding: '4px 8px' }}>
              View All Reminders
            </Link>
          </div>
        </div>

        {/* Reminder Items List */}
        {isLoadingData ? (
          <SkeletonLoader type="list" count={2} />
        ) : upcomingReminders.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }} className="grid-3-col-responsive">
            {upcomingReminders.slice(0, 4).map((rem) => (
              <div
                key={rem.id}
                style={{
                  padding: '10px 14px',
                  backgroundColor: 'var(--white)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--cream-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: rem.type === 'vaccine' ? 'var(--yellow-soft)' : 'var(--orange-soft)',
                      color: rem.type === 'vaccine' ? 'var(--yellow-dark)' : 'var(--orange)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    {rem.type === 'vaccine' ? <Syringe size={14} /> : <FileText size={14} />}
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)' }}>
                        {rem.title}
                      </span>
                      <span className="badge badge-attention" style={{ fontSize: '9.5px', padding: '1px 5px' }}>
                        Scheduled
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--dark-muted)', marginTop: '2px' }}>
                      Due <strong>{rem.formattedDueDate || rem.dueDate}</strong> • {rem.reminderBefore || '1 week'} notice
                    </div>
                  </div>
                </div>
                <Link
                  to={rem.type === 'vaccine' ? '/vaccines' : '/reports'}
                  className="btn btn-ghost btn-sm"
                  style={{ fontSize: '11.5px', color: 'var(--orange)' }}
                >
                  View
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ padding: '16px', textAlign: 'center', fontSize: '12.5px', color: 'var(--text-secondary)' }}>
            No upcoming repeat test or vaccine reminders scheduled.
          </div>
        )}
      </div>

      {/* Split Grid: Health Overview (Trend Activity) & Quick Actions */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1.45fr 1fr',
          gap: '10px'
        }}
        className="hero-two-column-grid"
      >
        {/* Recent Test Parameters Preview */}
        <div className="card">
          <div className="card-header" style={{ padding: '10px 16px' }}>
            <div>
              <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                Latest Biomarker Readings
              </h3>
              <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '1px', margin: 0 }}>
                {latestReport ? `${latestReport.testName} (${latestReport.date})` : 'Recent laboratory test parameters'}
              </p>
            </div>
            <Link
              to="/compare"
              style={{
                fontSize: '11.5px',
                fontWeight: 600,
                color: 'var(--orange)',
                display: 'flex',
                alignItems: 'center',
                gap: '3px'
              }}
            >
              <span>Compare Hub</span>
              <ChevronRight size={13} />
            </Link>
          </div>
          <div className="card-body" style={{ padding: '12px 16px' }}>
            {isLoadingData ? (
              <SkeletonLoader type="text" count={3} height="16px" />
            ) : trackedParameters.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {trackedParameters.map((p, idx) => (
                  <div key={idx} style={{ paddingBottom: '8px', borderBottom: idx < trackedParameters.length - 1 ? '1px solid var(--cream)' : 'none' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                      <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--black)' }}>
                        {p.name}
                      </span>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '12.5px', fontWeight: 800, color: 'var(--black)' }}>
                          {p.result} {p.unit || ''}
                        </span>
                        <StatusBadge status={p.status || 'Verified'} />
                      </div>
                    </div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                      Reference interval: {p.reference || 'Clinical standard'}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '12.5px' }}>
                No clinical parameters tracked yet. Upload a diagnostic report to review biomarkers here.
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions & Vault Highlights */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div className="card" style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
                <span className="badge badge-orange" style={{ fontSize: '9.5px', padding: '1px 5px' }}>Comparison Engine</span>
              </div>
              <h4 style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                Compare Multi-Lab Reports
              </h4>
              <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '4px', lineHeight: 1.4, margin: 0 }}>
                Align matching tests across different clinical laboratories to observe changes over time.
              </p>
            </div>
            <div style={{ marginTop: '12px' }}>
              <Link to="/compare" className="btn btn-secondary btn-sm" style={{ width: '100%', padding: '6px 10px', fontSize: '12px', justifyContent: 'center', gap: '6px' }}>
                <span>Open Comparison Matrix</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div
            className="card"
            style={{
              padding: '12px 16px',
              backgroundColor: 'var(--white)',
              border: '1px solid var(--cream-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 'var(--radius-md)',
                  backgroundColor: 'var(--cream)',
                  color: 'var(--charcoal)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid var(--cream-border)'
                }}
              >
                <FileCheck2 size={16} />
              </div>
              <div>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--black)' }}>
                  Doctor Sharing Gateway
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                  Generate expiring, PIN-protected report links
                </div>
              </div>
            </div>
            <Link to="/share" className="btn btn-secondary btn-sm" style={{ fontSize: '11.5px', padding: '4px 10px' }}>
              Share
            </Link>
          </div>
        </div>
      </div>

      {/* Recent Reports Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="card-header" style={{ padding: '10px 16px', borderBottom: '1px solid var(--cream-border)' }}>
          <div>
            <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Recent Reports
            </h3>
            <p style={{ fontSize: '11px', color: 'var(--text-secondary)', marginTop: '1px', margin: 0 }}>
              Showing latest clinical documents synced to your account
            </p>
          </div>
          <Link
            to="/reports"
            className="btn btn-secondary btn-sm"
            style={{ gap: '4px', padding: '4px 10px', fontSize: '11.5px' }}
          >
            <span>View All Reports ({reports.length})</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        {isLoadingData ? (
          <div style={{ padding: '16px' }}>
            <SkeletonLoader type="table" count={3} />
          </div>
        ) : recentReports.length > 0 ? (
          <>
            {/* Desktop Table (>= 769px) */}
            <div className="desktop-table-view table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th style={{ padding: '8px 14px', fontSize: '11.5px' }}>Test Name</th>
                    <th style={{ padding: '8px 14px', fontSize: '11.5px' }}>Test Date</th>
                    <th style={{ padding: '8px 14px', fontSize: '11.5px' }}>Diagnostic Center</th>
                    <th style={{ padding: '8px 14px', fontSize: '11.5px' }}>Parameters</th>
                    <th style={{ padding: '8px 14px', fontSize: '11.5px' }}>Status</th>
                    <th style={{ textAlign: 'right', padding: '8px 14px', fontSize: '11.5px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {recentReports.map((report) => (
                    <tr key={report.id}>
                      <td style={{ padding: '8px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <div
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: 'var(--radius-sm)',
                              backgroundColor: 'var(--cream)',
                              color: 'var(--charcoal)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}
                          >
                            <FileText size={14} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: 'var(--black)', fontSize: '12.5px' }}>
                              {report.testName}
                            </div>
                            <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                              {report.category}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ fontWeight: 600, fontSize: '12px', padding: '8px 14px' }}>{report.date}</td>
                      <td style={{ padding: '8px 14px' }}>
                        <span style={{ color: 'var(--black)', fontWeight: 600, fontSize: '12px' }}>{report.diagnosticCenter}</span>
                      </td>
                      <td style={{ padding: '8px 14px' }}>
                        <span className="badge badge-neutral" style={{ fontSize: '10px' }}>
                          {(report.parameters || []).length} parameters
                        </span>
                      </td>
                      <td style={{ padding: '8px 14px' }}>
                        <StatusBadge status={report.status || 'Available'} />
                      </td>
                      <td style={{ textAlign: 'right', padding: '8px 14px' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <Link
                            to={`/reports/${report.id}`}
                            className="btn btn-secondary btn-sm"
                            style={{ padding: '3px 8px', fontSize: '11px', gap: '3px' }}
                          >
                            <Eye size={12} />
                            <span>View</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards View (< 769px) */}
            <div className="mobile-cards-view" style={{ padding: '12px' }}>
              {recentReports.map((report) => (
                <div
                  key={report.id}
                  style={{
                    padding: '10px 12px',
                    backgroundColor: 'var(--white)',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--cream-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: 'var(--cream)',
                        color: 'var(--charcoal)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}
                    >
                      <FileText size={14} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 700,
                          color: 'var(--black)',
                          fontSize: '12.5px',
                          whiteSpace: 'nowrap',
                          textOverflow: 'ellipsis',
                          overflow: 'hidden'
                        }}
                      >
                        {report.testName}
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                        {report.date} • {report.diagnosticCenter}
                      </div>
                    </div>
                  </div>
                  <Link
                    to={`/reports/${report.id}`}
                    className="btn btn-secondary btn-sm"
                    style={{ padding: '4px 8px', fontSize: '11px', flexShrink: 0 }}
                  >
                    View
                  </Link>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div style={{ padding: '36px 16px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: '13px' }}>
            <p style={{ marginBottom: '12px' }}>No medical test reports stored yet.</p>
            <Link to="/upload" className="btn btn-primary btn-sm" style={{ gap: '6px', margin: '0 auto' }}>
              <Plus size={14} />
              <span>Upload Your First Report</span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
