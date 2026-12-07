import React, { useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Table,
  LineChart,
  ArrowLeft,
  Share2,
  Download,
  Info,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
  Calendar,
  Building,
  ArrowUpRight,
  ChevronRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { calculateDifference, calculatePercentageChange, areUnitsCompatible } from '../utils/mathUtils';
import { formatDisplayDate } from '../utils/dateUtils';
import { exportComparisonToCsv } from '../utils/csvExport';

export default function CompareTableView() {
  const navigate = useNavigate();
  const { reports, selectedForComparison, showToast } = useApp();

  // Selected report objects sorted by test date ascending for chronological trajectory
  const selectedReports = useMemo(() => {
    return reports
      .filter(r => selectedForComparison.includes(r.id))
      .sort((a, b) => new Date(a.isoDate || a.date).getTime() - new Date(b.isoDate || b.date).getTime());
  }, [reports, selectedForComparison]);

  // Extract and align all unique parameter names across selected reports
  const alignedParameters = useMemo(() => {
    const paramMap = new Map();

    selectedReports.forEach((rep, repIndex) => {
      (rep.parameters || []).forEach(p => {
        const normKey = p.name.trim().toLowerCase();
        if (!paramMap.has(normKey)) {
          paramMap.set(normKey, {
            name: p.name.trim(),
            unit: p.unit || '',
            reference: p.reference || '',
            values: new Array(selectedReports.length).fill(null)
          });
        }
        const entry = paramMap.get(normKey);
        entry.values[repIndex] = {
          result: p.result,
          unit: p.unit || entry.unit,
          reference: p.reference || entry.reference,
          status: p.status || 'Verified'
        };
      });
    });

    // Compute difference and percentage change across the earliest vs latest measured values
    return Array.from(paramMap.values()).map(param => {
      const measuredValues = param.values.filter(Boolean);
      const baseline = measuredValues[0];
      const latest = measuredValues[measuredValues.length - 1];

      let diffResult = null;
      let pctResult = null;

      if (baseline && latest && measuredValues.length >= 2) {
        diffResult = calculateDifference(baseline.result, latest.result, baseline.unit, latest.unit);
        pctResult = calculatePercentageChange(baseline.result, latest.result, baseline.unit, latest.unit);
      }

      return {
        ...param,
        diffResult,
        pctResult
      };
    });
  }, [selectedReports]);

  const handleShare = () => {
    navigate('/share');
  };

  const handleExportCSV = () => {
    try {
      const filename = exportComparisonToCsv(selectedReports, alignedParameters);
      showToast(`Comparison matrix downloaded as "${filename}".`, 'success');
    } catch (err) {
      showToast('Export failed: ' + err.message, 'error');
    }
  };

  if (selectedReports.length < 2) {
    return (
      <div style={{ maxWidth: '720px', margin: '40px auto', textAlign: 'center' }}>
        <div className="card" style={{ padding: '36px' }}>
          <AlertCircle size={36} color="var(--orange)" style={{ margin: '0 auto 12px auto' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
            Insufficient Reports Selected
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '20px' }}>
            Please select at least 2 reports from the same test type to generate a comparative analysis.
          </p>
          <Link to="/compare" className="btn btn-primary btn-sm">
            Select Reports to Compare
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      
      {/* Top Header & Navigation */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ fontSize: '24px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
              Longitudinal Report Comparison
            </h1>
            <span className="badge badge-orange" style={{ fontSize: '11px', padding: '3px 8px' }}>
              {selectedReports.length} reports selected
            </span>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
            Chronological comparison across diagnostic centers with parameter alignment.
          </p>
        </div>

        {/* View Switcher Tabs & Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'flex',
              backgroundColor: 'var(--cream)',
              padding: '3px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--cream-border)'
            }}
          >
            <button
              className="btn btn-sm"
              style={{
                backgroundColor: 'var(--white)',
                color: 'var(--black)',
                boxShadow: 'var(--shadow-sm)',
                padding: '6px 12px',
                fontWeight: 700,
                fontSize: '12px'
              }}
            >
              <Table size={13} />
              <span>Table Matrix</span>
            </button>
            <button
              onClick={() => navigate('/compare/graph')}
              className="btn btn-ghost btn-sm"
              style={{ padding: '6px 12px', color: 'var(--graphite)', fontWeight: 600, fontSize: '12px' }}
            >
              <LineChart size={13} />
              <span>Trend Graph</span>
            </button>
          </div>

          <button onClick={handleShare} className="btn btn-secondary btn-sm" style={{ gap: '5px' }}>
            <Share2 size={13} />
            <span>Share</span>
          </button>
          <button onClick={handleExportCSV} className="btn btn-secondary btn-sm" style={{ gap: '5px' }}>
            <Download size={13} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Non-Diagnostic Safety Notice */}
      <div className="disclaimer-banner" style={{ margin: 0 }}>
        <Info size={16} color="var(--orange)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Comparative Context:</strong> Mathematical differences and percentages illustrate historical changes in recorded laboratory metrics. They do not infer prognosis, diagnostic certainty, or clinical progression. Consult your physician to interpret these trends.
        </span>
      </div>

      {/* Selected Reports Metadata Chips Bar */}
      <div
        className="card grid-3-col-responsive"
        style={{
          padding: '12px 16px',
          display: 'grid',
          gridTemplateColumns: `repeat(${selectedReports.length}, 1fr)`,
          gap: '12px',
          backgroundColor: 'var(--warm-white)'
        }}
      >
        {selectedReports.map((rep, idx) => (
          <div
            key={rep.id}
            style={{
              padding: '10px 14px',
              backgroundColor: 'var(--white)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--cream-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '2px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--dark-muted)', textTransform: 'uppercase' }}>
                Timeline Point #{idx + 1}
              </span>
              <span className="badge badge-neutral" style={{ fontSize: '10px' }}>{rep.fileType || 'Report'}</span>
            </div>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--black)' }}>
              {formatDisplayDate(rep.isoDate || rep.date)}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
              {rep.diagnosticCenter}
            </div>
          </div>
        ))}
      </div>

      {/* Main Comparison Table Card */}
      <div className="card">
        <div className="card-header" style={{ padding: '12px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
              Side-by-Side Parameter Matrix
            </h3>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
              Chronological metrics with baseline-to-latest absolute difference and percentage shift
            </p>
          </div>
        </div>

        {/* Desktop Comparison Table Matrix (>= 769px) */}
        <div className="desktop-table-view table-responsive">
          <table className="table-custom">
            <thead>
              <tr>
                <th style={{ width: '25%' }}>Parameter & Unit</th>
                {selectedReports.map((rep, rIdx) => (
                  <th key={rep.id} style={{ textAlign: 'center', width: `${50 / selectedReports.length}%` }}>
                    <div>{formatDisplayDate(rep.isoDate || rep.date)}</div>
                    <div style={{ fontSize: '10.5px', fontWeight: 500, color: 'var(--dark-muted)' }}>
                      {rep.diagnosticCenter}
                    </div>
                  </th>
                ))}
                <th style={{ textAlign: 'center', width: '15%' }}>Standard Ref</th>
                <th style={{ textAlign: 'center', width: '15%' }}>Trajectory</th>
              </tr>
            </thead>
            <tbody>
              {alignedParameters.map((param, index) => (
                <tr key={index}>
                  <td>
                    <div style={{ fontWeight: 700, color: 'var(--black)', fontSize: '13.5px' }}>
                      {param.name}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--dark-muted)' }}>
                      Unit: {param.unit || '—'}
                    </div>
                  </td>

                  {/* Value columns per selected report */}
                  {param.values.map((v, vIdx) => (
                    <td key={vIdx} style={{ textAlign: 'center' }}>
                      {v ? (
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--black)' }}>
                            {v.result}
                          </div>
                          <span
                            className={`badge ${
                              v.status === 'Normal'
                                ? 'badge-normal'
                                : v.status === 'Borderline'
                                  ? 'badge-attention'
                                  : ['High', 'Low', 'Abnormal'].includes(v.status)
                                    ? 'badge-danger'
                                    : 'badge-neutral'
                            }`}
                            style={{ fontSize: '10px', marginTop: '3px' }}
                          >
                            {v.status || 'Verified'}
                          </span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '12px' }}>—</span>
                      )}
                    </td>
                  ))}

                  {/* Reference Range */}
                  <td style={{ textAlign: 'center', fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {param.reference || '—'}
                  </td>

                  {/* Trajectory / Shift */}
                  <td style={{ textAlign: 'center' }}>
                    {param.pctResult?.error ? (
                      <span style={{ fontSize: '11px', color: 'var(--dark-muted)' }}>
                        {param.pctResult.message}
                      </span>
                    ) : param.pctResult ? (
                      <div>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '12.5px',
                            color: param.pctResult.percentChange > 0 ? 'var(--orange-deep)' :
                                   param.pctResult.percentChange < 0 ? 'var(--green-dark)' : 'var(--graphite)'
                          }}
                        >
                          {param.pctResult.message}
                        </div>
                        <div style={{ fontSize: '10.5px', color: 'var(--dark-muted)' }}>
                          Δ {param.diffResult?.message || '0'} {param.unit}
                        </div>
                      </div>
                    ) : (
                      <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Baseline</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Comparison Cards Presentation (< 769px) */}
        <div className="mobile-cards-view" style={{ padding: '14px' }}>
          {alignedParameters.map((param, index) => (
            <div
              key={index}
              className="card"
              style={{
                padding: '14px',
                backgroundColor: 'var(--warm-white)',
                border: '1px solid var(--cream-border)',
                borderRadius: 'var(--radius-md)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                <div>
                  <div style={{ fontSize: '14.5px', fontWeight: 800, color: 'var(--black)' }}>
                    {param.name}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--dark-muted)' }}>
                    Unit: {param.unit || '—'} • Ref: {param.reference || '—'}
                  </div>
                </div>

                {param.pctResult && !param.pctResult.error ? (
                  <span
                    className={`badge ${param.pctResult.percentChange > 0 ? 'badge-orange' : 'badge-normal'}`}
                    style={{ fontSize: '11px', flexShrink: 0 }}
                  >
                    {param.pctResult.message}
                  </span>
                ) : (
                  <span className="badge badge-neutral" style={{ fontSize: '10px', flexShrink: 0 }}>
                    Baseline
                  </span>
                )}
              </div>

              {/* Grid of timeline points */}
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${selectedReports.length}, 1fr)`, gap: '8px', borderTop: '1px solid var(--cream-border)', paddingTop: '10px' }}>
                {param.values.map((v, vIdx) => {
                  const rep = selectedReports[vIdx];
                  return (
                    <div
                      key={vIdx}
                      style={{
                        padding: '8px',
                        backgroundColor: 'var(--white)',
                        borderRadius: 'var(--radius-sm)',
                        border: '1px solid var(--cream-border)',
                        textAlign: 'center'
                      }}
                    >
                      <div style={{ fontSize: '10px', color: 'var(--dark-muted)', marginBottom: '2px' }}>
                        {formatDisplayDate(rep.isoDate || rep.date)}
                      </div>
                      {v ? (
                        <>
                          <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--black)' }}>
                            {v.result}
                          </div>
                          <span
                            className={`badge ${
                              v.status === 'Normal'
                                ? 'badge-normal'
                                : v.status === 'Borderline'
                                  ? 'badge-attention'
                                  : ['High', 'Low', 'Abnormal'].includes(v.status)
                                    ? 'badge-danger'
                                    : 'badge-neutral'
                            }`}
                            style={{ fontSize: '9px', marginTop: '3px', padding: '1px 5px' }}
                          >
                            {v.status || 'Verified'}
                          </span>
                        </>
                      ) : (
                        <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>—</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {param.diffResult && !param.pctResult?.error && (
                <div style={{ fontSize: '11.5px', color: 'var(--dark-muted)', textAlign: 'right' }}>
                  Net change: <strong>Δ {param.diffResult.message} {param.unit}</strong>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
