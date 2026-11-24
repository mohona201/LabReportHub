import React, { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  Users,
  UserPlus,
  FileText,
  ClipboardList,
  ArrowRight,
  Droplets
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import StatusBadge from '../components/StatusBadge';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { formatDisplayDate } from '../utils/dateUtils';

export default function DoctorPatientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const { connections, isLoadingData } = useApp();

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'needs_review' | 'pending_tests'

  useEffect(() => {
    const q = searchParams.get('q') || '';
    if (q !== searchQuery) {
      setSearchQuery(q);
    }
  }, [searchParams]);

  const activePatients = useMemo(() => {
    return (connections || [])
      .filter(c => c.status === 'active' && c.patient)
      .map(c => ({
        connectionId: c.id,
        activatedAt: c.activatedAt || c.createdAt,
        lastViewedAt: c.lastViewedAt,
        patient: c.patient
      }));
  }, [connections]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activePatients.filter(item => {
      const p = item.patient;
      if (filterMode === 'needs_review' && !(p.referralStats?.resultUploaded > 0)) {
        return false;
      }
      if (filterMode === 'pending_tests' && !(p.referralStats?.pending > 0)) {
        return false;
      }
      if (!q) return true;
      return (
        (p.fullName || '').toLowerCase().includes(q) ||
        (p.bloodGroup || '').toLowerCase().includes(q) ||
        (p.latestReport?.testName || '').toLowerCase().includes(q)
      );
    });
  }, [activePatients, searchQuery, filterMode]);

  const handleSearchChange = (value) => {
    setSearchQuery(value);
    if (value.trim()) {
      setSearchParams({ q: value }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  return (
    <div style={{ maxWidth: '1080px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            My Connected Patients
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Patients who have explicitly authorized you to review their medical reports, vaccines, and care workflow.
          </p>
        </div>

        <Link to="/doctor/connections" className="btn btn-primary btn-sm" style={{ gap: '6px', textDecoration: 'none', minHeight: '42px' }}>
          <UserPlus size={15} />
          <span>Connect New Patient</span>
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="tab-strip-scroll">
        {[
          { id: 'all', label: `All Connected (${activePatients.length})` },
          {
            id: 'needs_review',
            label: `Results Ready (${activePatients.filter(x => x.patient.referralStats?.resultUploaded > 0).length})`
          },
          {
            id: 'pending_tests',
            label: `Pending Referrals (${activePatients.filter(x => x.patient.referralStats?.pending > 0).length})`
          }
        ].map(tab => {
          const active = filterMode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              style={{
                padding: '9px 15px',
                borderRadius: '999px',
                border: active ? '1px solid var(--black)' : '1px solid var(--cream-border)',
                backgroundColor: active ? 'var(--black)' : '#FFFFFF',
                color: active ? '#FFFFFF' : 'var(--text-primary)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                minHeight: '40px'
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search */}
      {activePatients.length > 0 && (
        <div className="card" style={{ padding: '12px 16px' }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '12px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)'
              }}
            />
            <input
              type="text"
              className="input"
              placeholder="Search patients by name, blood group, or recent lab report..."
              value={searchQuery}
              onChange={(e) => handleSearchChange(e.target.value)}
              style={{ paddingLeft: '36px' }}
              aria-label="Search connected patients"
            />
          </div>
        </div>
      )}

      {/* List */}
      {isLoadingData && activePatients.length === 0 ? (
        <SkeletonLoader height="200px" />
      ) : filteredPatients.length === 0 ? (
        <div className="card" style={{ padding: '44px 24px', textAlign: 'center' }}>
          <div
            style={{
              width: '52px',
              height: '52px',
              borderRadius: '14px',
              backgroundColor: 'var(--cream)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              marginBottom: '12px'
            }}
          >
            <Users size={24} />
          </div>
          <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--black)', margin: '0 0 6px 0' }}>
            {activePatients.length === 0 ? 'No connected patients yet' : 'No matching patients'}
          </h2>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: '0 auto 18px auto', maxWidth: '460px' }}>
            {activePatients.length === 0
              ? 'Send a patient invitation by email or share your doctor code from Patient Connections to begin authorized care.'
              : 'Try adjusting your search keywords or filter tabs.'}
          </p>
          {activePatients.length === 0 && (
            <Link to="/doctor/connections" className="btn btn-primary btn-sm" style={{ textDecoration: 'none' }}>
              <span>Go to Connections</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="grid-2">
          {filteredPatients.map(({ connectionId, activatedAt, patient }) => {
            const stats = patient.referralStats || { pending: 0, resultUploaded: 0, completed: 0 };
            return (
              <div
                key={connectionId}
                className="card"
                style={{
                  padding: '20px 22px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '14px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
                    <div>
                      <h2 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                        {patient.fullName}
                      </h2>
                      <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '3px 0 0 0' }}>
                        Connected {formatDisplayDate(activatedAt)}
                      </p>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {patient.bloodGroup && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '11.5px',
                            fontWeight: 700,
                            padding: '3px 8px',
                            borderRadius: '999px',
                            backgroundColor: '#FDECE8',
                            color: '#8A2A1A'
                          }}
                        >
                          <Droplets size={11} />
                          {patient.bloodGroup}
                        </span>
                      )}
                      <StatusBadge status="active" />
                    </div>
                  </div>

                  {/* Latest Medical Activity */}
                  <div
                    style={{
                      marginTop: '14px',
                      padding: '10px 12px',
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--warm-white)',
                      border: '1px solid var(--cream-border)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px',
                      fontSize: '12.5px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-primary)' }}>
                      <FileText size={13} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
                      <span>
                        Latest report:{' '}
                        <strong>
                          {patient.latestReport
                            ? `${patient.latestReport.testName} (${formatDisplayDate(patient.latestReport.testDate)})`
                            : 'None uploaded'}
                        </strong>
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-secondary)', flexWrap: 'wrap' }}>
                      <ClipboardList size={13} style={{ flexShrink: 0 }} />
                      <span>Referrals: {stats.pending} pending</span>
                      <span>•</span>
                      <span style={{ color: stats.resultUploaded > 0 ? '#8A2A1A' : 'inherit', fontWeight: stats.resultUploaded > 0 ? 700 : 400 }}>
                        {stats.resultUploaded} ready for review
                      </span>
                      <span>•</span>
                      <span>{stats.completed} completed</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <Link
                    to={`/doctor/patients/${patient.id}`}
                    className="btn btn-primary btn-sm"
                    style={{ textDecoration: 'none', minHeight: '42px', gap: '6px' }}
                  >
                    <span>Open Medical Profile</span>
                    <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
