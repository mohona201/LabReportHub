import React, { useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  GitCompare,
  CheckSquare,
  Square,
  AlertCircle,
  ArrowRight,
  Info,
  Calendar,
  Building,
  FileText,
  Table,
  LineChart,
  Plus
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import SkeletonLoader from '../components/animations/SkeletonLoader';

export default function ComparePage() {
  const navigate = useNavigate();
  const {
    reports,
    selectedForComparison,
    setSelectedForComparison,
    toggleComparisonReport,
    selectedTestType,
    setSelectedTestType,
    showToast,
    isLoadingData
  } = useApp();

  // Dynamically compute available categories / test types from user's actual reports
  const availableCategories = useMemo(() => {
    const map = new Map();
    reports.forEach(r => {
      const key = r.category || r.shortName || 'General';
      map.set(key, (map.get(key) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, count]) => ({ id: name, name, count }));
  }, [reports]);

  // Reports matching the selected filter
  const matchedReports = useMemo(() => {
    if (!selectedTestType || selectedTestType === 'All') return reports;
    return reports.filter(r =>
      (r.category && r.category.toLowerCase() === selectedTestType.toLowerCase()) ||
      (r.shortName && r.shortName.toLowerCase() === selectedTestType.toLowerCase())
    );
  }, [reports, selectedTestType]);

  const handleCategoryChange = (nextType) => {
    setSelectedTestType(nextType);
    if (!nextType || nextType === 'All') return;
    const validIds = new Set(
      reports
        .filter(
          r =>
            (r.category && r.category.toLowerCase() === nextType.toLowerCase()) ||
            (r.shortName && r.shortName.toLowerCase() === nextType.toLowerCase())
        )
        .map(r => r.id)
    );
    setSelectedForComparison(prev => prev.filter(id => validIds.has(id)));
  };

  const handleLaunchCompare = (viewMode = 'table') => {
    if (selectedForComparison.length < 2) {
      showToast('Please select at least 2 reports to generate a comparison.', 'warning');
      return;
    }
    navigate(`/compare/${viewMode}`);
  };

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div>
        <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em' }}>
          Compare Reports
        </h1>
        <p style={{ fontSize: '14.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Select reports from the same test category to compare clinical metrics and parameter changes over time.
        </p>
      </div>

      {/* Safety Note */}
      <div className="disclaimer-banner">
        <Info size={18} color="var(--orange)" style={{ flexShrink: 0 }} />
        <span>
          <strong>Comparison Context:</strong> Comparison is based on verified numeric values saved with each report. It illustrates personal historical trends and does not replace diagnostic consultation.
        </span>
      </div>

      {isLoadingData ? (
        <div className="card" style={{ padding: '24px' }}>
          <SkeletonLoader type="card" count={3} />
        </div>
      ) : reports.length < 2 ? (
        <div className="card" style={{ padding: '48px 24px', textAlign: 'center' }}>
          <AlertCircle size={36} color="var(--orange)" style={{ margin: '0 auto 12px auto' }} />
          <h2 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
            At Least 2 Reports Required
          </h2>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', maxWidth: '440px', margin: '0 auto 20px auto', lineHeight: 1.55 }}>
            To compare laboratory test metrics across time, you must have at least two reports in your records vault.
          </p>
          <Link to="/upload" className="btn btn-primary" style={{ gap: '6px', margin: '0 auto' }}>
            <Plus size={16} />
            <span>Upload Another Report</span>
          </Link>
        </div>
      ) : (
        /* Main Selection Setup Card */
        <div className="card" style={{ padding: '32px' }}>
          {/* Step 1: Select Test Category Filter */}
          <div style={{ marginBottom: '28px' }}>
            <label className="input-label" htmlFor="compare-category" style={{ fontSize: '14px', marginBottom: '8px' }}>
              <span>Step 1: Filter by Diagnostic Category</span>
            </label>
            <select
              id="compare-category"
              className="select-field"
              value={selectedTestType}
              onChange={(e) => handleCategoryChange(e.target.value)}
              style={{ fontSize: '14px', padding: '12px 14px' }}
            >
              <option value="All">All Categories ({reports.length} total reports)</option>
              {availableCategories.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.count} {t.count === 1 ? 'report' : 'reports'})
                </option>
              ))}
            </select>
            <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '6px', display: 'block' }}>
              Selecting reports with matching parameters ensures valid comparison.
            </span>
          </div>

          {/* Step 2: Select Reports */}
          <div style={{ borderTop: '1px solid var(--cream-border)', paddingTop: '24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', flexWrap: 'wrap', gap: '8px' }}>
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)' }}>
                  Step 2: Select Reports to Include (Maximum 3)
                </h3>
                <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '2px' }}>
                  {selectedForComparison.length} of 3 selected
                </p>
              </div>
              {selectedForComparison.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedForComparison([])}
                  className="btn btn-secondary btn-sm"
                >
                  Clear selection
                </button>
              )}
            </div>

            {/* Selectable Report Cards List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {matchedReports.map((report) => {
                const isSelected = selectedForComparison.includes(report.id);
                return (
                  <div
                    key={report.id}
                    onClick={() => toggleComparisonReport(report.id)}
                    style={{
                      border: `1.5px solid ${isSelected ? 'var(--orange)' : 'var(--cream-border)'}`,
                      backgroundColor: isSelected ? 'var(--cream-light)' : 'var(--white)',
                      borderRadius: 'var(--radius-md)',
                      padding: '16px 20px',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                      <div style={{ color: isSelected ? 'var(--orange)' : 'var(--text-muted)' }}>
                        {isSelected ? <CheckSquare size={20} /> : <Square size={20} />}
                      </div>
                      <div>
                        <div style={{ fontSize: '14.5px', fontWeight: 700, color: 'var(--black)' }}>
                          {report.testName}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '12px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Calendar size={13} />
                            {report.date}
                          </span>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Building size={13} />
                            {report.diagnosticCenter}
                          </span>
                          <span>{(report.parameters || []).length} parameters</span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`badge ${isSelected ? 'badge-orange' : 'badge-neutral'}`}
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                    >
                      {isSelected ? 'Selected' : 'Available'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Launch Buttons */}
          <div
            style={{
              borderTop: '1px solid var(--cream-border)',
              marginTop: '28px',
              paddingTop: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <button
              onClick={() => handleLaunchCompare('table')}
              disabled={selectedForComparison.length < 2}
              className="btn btn-primary"
              style={{
                gap: '8px',
                opacity: selectedForComparison.length < 2 ? 0.5 : 1,
                minHeight: '44px',
                flexGrow: 1
              }}
            >
              <Table size={16} />
              <span>Compare Table View</span>
            </button>

            <button
              onClick={() => handleLaunchCompare('graph')}
              disabled={selectedForComparison.length < 2}
              className="btn btn-secondary"
              style={{
                gap: '8px',
                opacity: selectedForComparison.length < 2 ? 0.5 : 1,
                minHeight: '44px',
                flexGrow: 1
              }}
            >
              <LineChart size={16} />
              <span>Compare Trend Graph</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
