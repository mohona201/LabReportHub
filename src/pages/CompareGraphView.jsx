import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Table,
  LineChart,
  ArrowLeft,
  Share2,
  Download,
  Info,
  TrendingUp,
  Activity,
  CheckCircle2,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { parseNumericValue } from '../utils/mathUtils';
import { formatDisplayDate } from '../utils/dateUtils';

export default function CompareGraphView() {
  const navigate = useNavigate();
  const { reports, selectedForComparison, showToast } = useApp();

  // Selected reports sorted chronologically
  const selectedReports = useMemo(() => {
    return reports
      .filter(r => selectedForComparison.includes(r.id))
      .sort((a, b) => new Date(a.isoDate || a.date).getTime() - new Date(b.isoDate || b.date).getTime());
  }, [reports, selectedForComparison]);

  // Extract all parameters present in the selected reports
  const availableParameters = useMemo(() => {
    const map = new Map();
    selectedReports.forEach(r => {
      (r.parameters || []).forEach(p => {
        const name = p.name.trim();
        if (!map.has(name)) {
          map.set(name, {
            name,
            unit: p.unit || '',
            reference: p.reference || ''
          });
        }
      });
    });
    return Array.from(map.values());
  }, [selectedReports]);

  const [activeParamName, setActiveParamName] = useState(
    availableParameters[0]?.name || ''
  );

  // Update active param if availableParameters changes
  useEffect(() => {
    if (availableParameters.length > 0 && !availableParameters.some(p => p.name === activeParamName)) {
      setActiveParamName(availableParameters[0].name);
    }
  }, [availableParameters, activeParamName]);

  // Currently selected parameter data points
  const activeParamMeta = availableParameters.find(p => p.name === activeParamName) || availableParameters[0];

  const graphPoints = useMemo(() => {
    if (!activeParamMeta) return [];
    return selectedReports.map(rep => {
      const match = (rep.parameters || []).find(
        p => p.name.trim().toLowerCase() === activeParamMeta.name.toLowerCase()
      );
      const numVal = match ? parseNumericValue(match.result) : NaN;
      return {
        reportId: rep.id,
        dateStr: formatDisplayDate(rep.isoDate || rep.date),
        center: rep.diagnosticCenter,
        value: numVal,
        rawResult: match ? match.result : '—',
        unit: match?.unit || activeParamMeta.unit,
        status: match?.status || 'Verified'
      };
    });
  }, [selectedReports, activeParamMeta]);

  // Check for incompatible units across selected reports
  const distinctUnits = useMemo(
    () =>
      Array.from(
        new Set(
          graphPoints
            .filter(p => p.unit && Number.isFinite(p.value))
            .map(p => String(p.unit).trim().toLowerCase())
        )
      ),
    [graphPoints]
  );
  const hasMixedUnits = distinctUnits.length > 1;

  // Parse optional numeric lower/upper reference bounds (e.g. "13.8 - 17.2")
  const referenceBounds = useMemo(() => {
    const rawRef = activeParamMeta?.reference;
    if (!rawRef) return null;
    const m = String(rawRef).match(/(\d+(?:\.\d+)?)\s*(?:-|to)\s*(\d+(?:\.\d+)?)/i);
    if (!m) return null;
    const low = Number(m[1]);
    const high = Number(m[2]);
    if (!Number.isFinite(low) || !Number.isFinite(high) || high <= low) return null;
    return { low, high };
  }, [activeParamMeta]);

  // Calculate min/max for SVG scaling (safely handling flat/single-value series)
  const validValues = graphPoints.map(p => p.value).filter(v => Number.isFinite(v));
  const rawMin = validValues.length > 0 ? Math.min(...validValues) : 0;
  const rawMax = validValues.length > 0 ? Math.max(...validValues) : 100;
  const combinedMin = referenceBounds ? Math.min(rawMin, referenceBounds.low) : rawMin;
  const combinedMax = referenceBounds ? Math.max(rawMax, referenceBounds.high) : rawMax;
  const isFlatSeries = combinedMin === combinedMax;
  const minVal = isFlatSeries ? combinedMin - 1 : combinedMin;
  const maxVal = isFlatSeries ? combinedMax + 1 : combinedMax;
  const valRange = maxVal - minVal || 1;

  // SVG coordinate calculation with sufficient bottom margin for date & center labels
  const svgWidth = 800;
  const svgHeight = 250;
  const paddingX = 90;
  const paddingTop = 34;
  const paddingBottom = 56;
  const plotHeight = svgHeight - paddingTop - paddingBottom;

  const valueToY = (val) => paddingTop + plotHeight - ((val - minVal) / valRange) * plotHeight;

  const plottedPoints = graphPoints.map((pt, idx) => {
    const x = paddingX + (idx / Math.max(graphPoints.length - 1, 1)) * (svgWidth - 2 * paddingX);
    const y = Number.isFinite(pt.value) ? valueToY(pt.value) : null;
    return { ...pt, x, y };
  });

  const validPlotted = plottedPoints.filter(p => p.y !== null);
  const pathD = validPlotted.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

  const handleShare = () => {
    navigate('/share');
  };

  const handleDownloadSummary = () => {
    if (typeof window !== 'undefined') {
      window.print();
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
              Historical Parameter Trends
            </h1>
            <span className="badge badge-orange" style={{ fontSize: '11px', padding: '3px 8px' }}>
              {selectedReports.length} reports plotted
            </span>
          </div>
          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
            Visual trajectory tracking of laboratory metrics over time.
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
              onClick={() => navigate('/compare/table')}
              className="btn btn-ghost btn-sm"
              style={{ padding: '6px 12px', color: 'var(--graphite)', fontWeight: 600, fontSize: '12px' }}
            >
              <Table size={13} />
              <span>Table Matrix</span>
            </button>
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
              <LineChart size={13} />
              <span>Trend Graph</span>
            </button>
          </div>

          <button onClick={handleShare} className="btn btn-secondary btn-sm" style={{ gap: '5px' }}>
            <Share2 size={13} />
            <span>Share</span>
          </button>
          <button onClick={handleDownloadSummary} className="btn btn-secondary btn-sm" style={{ gap: '5px' }}>
            <Download size={13} />
            <span>Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Non-Diagnostic Safety Notice */}
      <div className="disclaimer-banner" style={{ margin: 0 }}>
        <Info size={16} color="var(--orange)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Visual Trend Context:</strong> These vector graphs display reported numeric lab values plotted sequentially. Trends indicate relative historical variance and do not constitute clinical prognostic evaluations or diagnosis.
        </span>
      </div>

      {/* Parameter Selector Pills */}
      {availableParameters.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
          <span style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--dark-muted)', marginRight: '4px' }}>
            Parameter:
          </span>
          {availableParameters.map(p => (
            <button
              key={p.name}
              onClick={() => setActiveParamName(p.name)}
              className={`btn btn-sm ${activeParamName === p.name ? 'btn-primary' : 'btn-secondary'}`}
              style={{ fontSize: '12px', padding: '5px 12px' }}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}

      {/* Main Graph Card */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <h2 style={{ fontSize: '16px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                {activeParamMeta?.name || 'Parameter'} Trend ({activeParamMeta?.unit || 'Units'})
              </h2>
              {activeParamMeta?.reference && (
                <span className="badge badge-normal" style={{ fontSize: '10.5px' }}>
                  Standard Ref: {activeParamMeta.reference}
                </span>
              )}
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
              Sequential trajectory from {graphPoints[0]?.dateStr} to {graphPoints[graphPoints.length - 1]?.dateStr}
            </p>
          </div>

          {/* Chart Legend */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', fontSize: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: 'var(--orange)' }} />
              <span style={{ color: 'var(--black)', fontWeight: 600 }}>Reported Value</span>
            </div>
            {referenceBounds && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: 'var(--green-soft)', border: '1px solid var(--green-border)' }} />
                <span style={{ color: 'var(--green-dark)', fontWeight: 600 }}>Reference Zone</span>
              </div>
            )}
          </div>
        </div>

        {hasMixedUnits && (
          <div
            style={{
              marginBottom: '12px',
              padding: '8px 12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--yellow-soft)',
              border: '1px solid var(--yellow-border)',
              color: 'var(--yellow-dark)',
              fontSize: '12px',
              fontWeight: 600
            }}
          >
            Different measurement units ({distinctUnits.join(', ')}) were logged across these reports. Values are plotted as recorded without unit conversion.
          </div>
        )}

        {/* SVG Responsive Vector Trend Chart */}
        <div
          style={{
            width: '100%',
            height: '260px',
            backgroundColor: 'var(--warm-white)',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--cream-border)',
            padding: '12px',
            position: 'relative'
          }}
        >
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} style={{ width: '100%', height: '100%', overflow: 'visible' }}>
            {/* Reference Interval Shading when parseable */}
            {referenceBounds && (
              <rect
                x={paddingX}
                y={valueToY(referenceBounds.high)}
                width={svgWidth - 2 * paddingX}
                height={Math.max(2, valueToY(referenceBounds.low) - valueToY(referenceBounds.high))}
                fill="var(--green-soft)"
                opacity="0.65"
                rx="3"
              />
            )}

            {/* Grid Lines */}
            <line x1={paddingX} y1={paddingTop} x2={svgWidth - paddingX} y2={paddingTop} stroke="#E8E1D7" strokeDasharray="3 3" />
            <line x1={paddingX} y1={paddingTop + plotHeight / 2} x2={svgWidth - paddingX} y2={paddingTop + plotHeight / 2} stroke="#E8E1D7" strokeDasharray="3 3" />
            <line x1={paddingX} y1={paddingTop + plotHeight} x2={svgWidth - paddingX} y2={paddingTop + plotHeight} stroke="#E8E1D7" strokeDasharray="3 3" />

            {/* Y Axis Labels */}
            <text x={paddingX - 10} y={paddingTop + 4} textAnchor="end" fill="#595959" fontSize="11" fontWeight="600">
              {maxVal.toFixed(1)}
            </text>
            <text x={paddingX - 10} y={paddingTop + plotHeight / 2 + 4} textAnchor="end" fill="#595959" fontSize="11" fontWeight="600">
              {((maxVal + minVal) / 2).toFixed(1)}
            </text>
            <text x={paddingX - 10} y={paddingTop + plotHeight + 4} textAnchor="end" fill="#595959" fontSize="11" fontWeight="600">
              {minVal.toFixed(1)}
            </text>

            {/* Path trendline */}
            {pathD && (
              <path
                d={pathD}
                fill="none"
                stroke="var(--orange)"
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Data point circles and labels */}
            {validPlotted.map((pt, pIdx) => (
              <g key={pIdx}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="6"
                  fill="var(--white)"
                  stroke="var(--orange)"
                  strokeWidth="3"
                />
                <text
                  x={pt.x}
                  y={pt.y - 12}
                  textAnchor="middle"
                  fill="var(--black)"
                  fontSize="12"
                  fontWeight="800"
                >
                  {pt.rawResult} {pt.unit}
                </text>
                <text
                  x={pt.x}
                  y={svgHeight - 28}
                  textAnchor="middle"
                  fill="#595959"
                  fontSize="11"
                  fontWeight="600"
                >
                  {pt.dateStr}
                </text>
                <text
                  x={pt.x}
                  y={svgHeight - 12}
                  textAnchor="middle"
                  fill="#8E8E8E"
                  fontSize="9.5"
                >
                  {pt.center}
                </text>
              </g>
            ))}
          </svg>
        </div>

        {/* Mobile-Friendly Data Points Summary */}
        <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--black)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Data Points Summary
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '8px' }}>
            {graphPoints.map((pt, pIdx) => (
              <div
                key={pIdx}
                style={{
                  padding: '10px 12px',
                  backgroundColor: 'var(--warm-white)',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--cream-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div style={{ fontSize: '11px', color: 'var(--dark-muted)' }}>{pt.dateStr}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>{pt.center}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: 'var(--black)' }}>
                    {pt.rawResult} {pt.unit}
                  </div>
                  <span
                    className={`badge ${
                      pt.status === 'Normal'
                        ? 'badge-normal'
                        : pt.status === 'Borderline'
                          ? 'badge-attention'
                          : ['High', 'Low', 'Abnormal'].includes(pt.status)
                            ? 'badge-danger'
                            : 'badge-neutral'
                    }`}
                    style={{ fontSize: '9.5px', padding: '1px 5px' }}
                  >
                    {pt.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
