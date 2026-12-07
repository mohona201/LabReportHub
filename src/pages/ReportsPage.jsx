import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  Filter,
  FileText,
  Download,
  Eye,
  Trash2,
  Share2,
  GitCompare,
  Plus,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  UploadCloud
} from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import Modal from '../components/Modal';
import SkeletonLoader from '../components/animations/SkeletonLoader';
import { useApp } from '../context/AppContext';
import storageService from '../services/storageService';

export default function ReportsPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') || '';

  const { reports, deleteReport, showToast, isLoadingData } = useApp();

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedType, setSelectedType] = useState('ALL');
  const [selectedCenter, setSelectedCenter] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 6;

  useEffect(() => {
    setSearchQuery(searchParams.get('q') || '');
    setCurrentPage(1);
  }, [searchParams]);

  // Dynamic filter lists from user's actual reports
  const availableCenters = useMemo(() => {
    return Array.from(new Set(reports.map(r => r.diagnosticCenter).filter(Boolean)));
  }, [reports]);

  const availableCategories = useMemo(() => {
    return Array.from(new Set(reports.map(r => r.category || r.shortName).filter(Boolean)));
  }, [reports]);

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [reportToDelete, setReportToDelete] = useState(null);

  // Filtered reports
  const filteredReports = useMemo(() => {
    return reports.filter((report) => {
      const matchSearch =
        (report.testName || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (report.diagnosticCenter || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (report.date || '').toLowerCase().includes(searchQuery.toLowerCase());

      const matchType =
        selectedType === 'ALL' ||
        (report.category || '').toLowerCase().includes(selectedType.toLowerCase()) ||
        (report.shortName || '').toLowerCase().includes(selectedType.toLowerCase()) ||
        (report.testName || '').toLowerCase().includes(selectedType.toLowerCase());

      const matchCenter =
        selectedCenter === 'ALL' || report.diagnosticCenter === selectedCenter;

      const matchStatus =
        selectedStatus === 'ALL' || (report.status || 'Available').toLowerCase() === selectedStatus.toLowerCase();

      return matchSearch && matchType && matchCenter && matchStatus;
    });
  }, [reports, searchQuery, selectedType, selectedCenter, selectedStatus]);

  // Pagination
  const totalPages = Math.ceil(filteredReports.length / itemsPerPage) || 1;
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const paginatedReports = filteredReports.slice((safeCurrentPage - 1) * itemsPerPage, safeCurrentPage * itemsPerPage);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedType('ALL');
    setSelectedCenter('ALL');
    setSelectedStatus('ALL');
    setCurrentPage(1);
    if (searchParams.get('q')) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleDownload = async (report) => {
    if (report.filePath) {
      try {
        const { downloadUrl } = await storageService.getAuthorizedSignedUrls(report.filePath, {
          kind: 'report',
          downloadFileName: `${(report.testName || 'report').replace(/[^a-zA-Z0-9._-]/g, '_')}`
        });
        if (downloadUrl) {
          window.open(downloadUrl, '_blank', 'noopener,noreferrer');
          return;
        }
      } catch (err) {
        if (import.meta.env.DEV) console.warn('Signed URL error:', err.message);
      }
    }

    // Real client-side text summary download when file is not attached to storage
    const content = [
      `LABREPORTHUB MEDICAL TEST REPORT`,
      `=================================`,
      `Report ID: ${report.id}`,
      `Test Name: ${report.testName}`,
      `Category: ${report.category || 'General'}`,
      `Date: ${report.date || report.isoDate}`,
      `Diagnostic Center: ${report.diagnosticCenter}`,
      `Physician: ${report.doctor || 'Attending Physician'}`,
      `Notes: ${report.notes || 'None'}`,
      ``,
      `CLINICAL PARAMETERS`,
      `-------------------`,
      ...(report.parameters && report.parameters.length > 0
        ? report.parameters.map(p =>
            `${p.name.padEnd(25)} : ${String(p.result).padStart(8)} ${p.unit || ''} (Ref: ${p.reference || 'N/A'}) [${p.status || 'Verified'}]`
          )
        : ['No individual parameters entered for this document.']),
      ``,
      `DISCLAIMER: LabReportHub is a personal record-management tool and does not provide medical diagnoses.`
    ].join('\r\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(report.testName || 'report').replace(/[^a-zA-Z0-9_-]/g, '_')}_${report.date || 'download'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Downloaded report summary for ${report.testName}.`, 'success');
  };

  const promptDelete = (report) => {
    setReportToDelete(report);
    setDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (reportToDelete) {
      deleteReport(reportToDelete.id);
      setDeleteModalOpen(false);
      setReportToDelete(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header Area */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em' }}>
            My Reports
          </h1>
          <p style={{ fontSize: '14.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Manage and organize all your verified diagnostic medical reports.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px' }}>
          <Link to="/compare" className="btn btn-secondary" style={{ gap: '6px' }}>
            <GitCompare size={15} />
            <span>Compare Tests</span>
          </Link>
          <Link to="/upload" className="btn btn-primary" style={{ gap: '6px' }}>
            <Plus size={16} strokeWidth={2.4} />
            <span>Upload New Report</span>
          </Link>
        </div>
      </div>

      {reports.length === 0 ? (
        <div className="card" style={{ padding: '64px 24px', textAlign: 'center' }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--cream)',
              color: 'var(--charcoal)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px auto'
            }}
          >
            <UploadCloud size={28} color="var(--orange)" />
          </div>
          <h2 style={{ fontSize: '19px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
            Your Report Library is Empty
          </h2>
          <p style={{ fontSize: '14px', color: 'var(--text-secondary)', maxWidth: '440px', margin: '0 auto 24px auto', lineHeight: 1.55 }}>
            You haven't uploaded or cataloged any lab reports yet. Add your first diagnostic document or manual test readings to start building your health history.
          </p>
          <Link to="/upload" className="btn btn-primary" style={{ gap: '6px', margin: '0 auto' }}>
            <Plus size={16} strokeWidth={2.4} />
            <span>Upload Your First Report</span>
          </Link>
        </div>
      ) : (
        <>
          {/* Search & Filter Toolbar */}
          <div className="card" style={{ padding: '16px 20px' }}>
            <div className="filter-grid-responsive">
              {/* Search box */}
              <div style={{ position: 'relative' }}>
                <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="text"
                  placeholder="Search by test name, center, date..."
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                  className="input-field"
                  style={{ paddingLeft: '36px', height: '40px' }}
                />
              </div>

              {/* Category / Test Type Filter */}
              <select
                className="select-field"
                value={selectedType}
                onChange={(e) => { setSelectedType(e.target.value); setCurrentPage(1); }}
                style={{ height: '40px' }}
              >
                <option value="ALL">All Categories</option>
                {availableCategories.map(cat => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>

              {/* Diagnostic Center Filter */}
              <select
                className="select-field"
                value={selectedCenter}
                onChange={(e) => { setSelectedCenter(e.target.value); setCurrentPage(1); }}
                style={{ height: '40px' }}
              >
                <option value="ALL">All Diagnostic Centers</option>
                {availableCenters.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                className="select-field"
                value={selectedStatus}
                onChange={(e) => { setSelectedStatus(e.target.value); setCurrentPage(1); }}
                style={{ height: '40px' }}
              >
                <option value="ALL">All Statuses</option>
                <option value="Available">Available</option>
                <option value="Verified">Verified</option>
              </select>

              {/* Reset Filters */}
              {(searchQuery || selectedType !== 'ALL' || selectedCenter !== 'ALL' || selectedStatus !== 'ALL') && (
                <button
                  onClick={resetFilters}
                  className="btn btn-secondary btn-sm"
                  style={{ height: '40px', gap: '6px' }}
                  title="Reset all filters"
                >
                  <RotateCcw size={14} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Reports Table & Mobile Cards View */}
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {isLoadingData ? (
              <div style={{ padding: '16px' }}>
                <SkeletonLoader type="table" count={5} />
              </div>
            ) : (
              <>
                {/* Desktop Table Presentation (>= 769px) */}
                <div className="desktop-table-view table-responsive">
              <table className="table-custom">
                <thead>
                  <tr>
                    <th style={{ width: '28%' }}>Test Name & Category</th>
                    <th style={{ width: '20%' }}>Diagnostic Center</th>
                    <th style={{ width: '14%' }}>Test Date</th>
                    <th style={{ width: '12%' }}>Parameters</th>
                    <th style={{ width: '12%' }}>Status</th>
                    <th style={{ width: '14%', textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedReports.length > 0 ? (
                    paginatedReports.map((report) => (
                      <tr key={report.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                            <div
                              style={{
                                width: 36,
                                height: 36,
                                borderRadius: 'var(--radius-md)',
                                backgroundColor: 'var(--cream)',
                                color: 'var(--charcoal)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0
                              }}
                            >
                              <FileText size={18} />
                            </div>
                            <div>
                              <Link
                                to={`/reports/${report.id}`}
                                style={{
                                  fontSize: '14px',
                                  fontWeight: 700,
                                  color: 'var(--black)',
                                  textDecoration: 'none'
                                }}
                                className="report-link"
                              >
                                {report.testName}
                              </Link>
                              <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                                {report.category} • {report.fileType} ({report.fileSize})
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--black)' }}>
                            {report.diagnosticCenter}
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                            {report.doctor || 'Attending Physician'}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '13px', color: 'var(--graphite)', fontWeight: 600 }}>
                            {report.date}
                          </div>
                        </td>
                        <td>
                          <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
                            {(report.parameters || []).length} parameters
                          </span>
                        </td>
                        <td>
                          <StatusBadge status={report.status || 'Available'} />
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '6px' }}>
                            <Link
                              to={`/reports/${report.id}`}
                              className="icon-btn"
                              style={{ width: 32, height: 32, minWidth: '32px', minHeight: '32px' }}
                              title="View Details"
                            >
                              <Eye size={14} />
                            </Link>
                            <button
                              onClick={() => handleDownload(report)}
                              className="icon-btn"
                              style={{ width: 32, height: 32, minWidth: '32px', minHeight: '32px' }}
                              title="Download Report"
                            >
                              <Download size={14} />
                            </button>
                            <button
                              onClick={() => promptDelete(report)}
                              className="icon-btn"
                              style={{ width: 32, height: 32, minWidth: '32px', minHeight: '32px', color: 'var(--dark-muted)' }}
                              title="Delete Report"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '48px 24px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                          <Search size={32} color="var(--text-muted)" />
                          <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)' }}>
                            No reports matching your criteria
                          </div>
                          <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>
                            Try clearing search terms or selecting different filters.
                          </div>
                          <button onClick={resetFilters} className="btn btn-outline-orange btn-sm" style={{ marginTop: '6px' }}>
                            Clear Filters
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards Presentation (< 769px) */}
            <div className="mobile-cards-view" style={{ padding: '12px' }}>
              {paginatedReports.length > 0 ? (
                paginatedReports.map((report) => (
                  <div
                    key={report.id}
                    className="card"
                    style={{
                      padding: '14px',
                      backgroundColor: 'var(--white)',
                      border: '1px solid var(--cream-border)',
                      borderRadius: 'var(--radius-md)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            width: 34,
                            height: 34,
                            borderRadius: 'var(--radius-sm)',
                            backgroundColor: 'var(--cream)',
                            color: 'var(--charcoal)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0
                          }}
                        >
                          <FileText size={17} />
                        </div>
                        <div>
                          <Link
                            to={`/reports/${report.id}`}
                            style={{
                              fontSize: '14.5px',
                              fontWeight: 700,
                              color: 'var(--black)',
                              textDecoration: 'none'
                            }}
                          >
                            {report.testName}
                          </Link>
                          <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
                            {report.category} • {report.date}
                          </div>
                        </div>
                      </div>
                      <StatusBadge status={report.status || 'Available'} />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px', color: 'var(--dark-muted)', borderTop: '1px solid var(--cream-border)', paddingTop: '8px' }}>
                      <span>{report.diagnosticCenter}</span>
                      <span className="badge badge-neutral" style={{ fontSize: '10.5px' }}>
                        {(report.parameters || []).length} params
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', paddingTop: '4px' }}>
                      <Link
                        to={`/reports/${report.id}`}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '6px 12px', fontSize: '12px', minHeight: '38px', gap: '4px' }}
                      >
                        <Eye size={13} />
                        <span>View</span>
                      </Link>
                      <button
                        onClick={() => handleDownload(report)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '6px 12px', fontSize: '12px', minHeight: '38px', gap: '4px' }}
                      >
                        <Download size={13} />
                        <span>Download</span>
                      </button>
                      <button
                        onClick={() => promptDelete(report)}
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '6px 10px', fontSize: '12px', minHeight: '38px', color: '#8A2A1A' }}
                        title="Delete"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ textAlign: 'center', padding: '32px 16px' }}>
                  <Search size={28} color="var(--text-muted)" style={{ margin: '0 auto 8px auto' }} />
                  <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--black)' }}>
                    No reports match criteria
                  </div>
                  <button onClick={resetFilters} className="btn btn-outline-orange btn-sm" style={{ marginTop: '10px' }}>
                    Reset Filters
                  </button>
                </div>
              )}
            </div>

            {/* Pagination Footer */}
            {totalPages > 1 && (
              <div
                style={{
                  padding: '14px 20px',
                  borderTop: '1px solid var(--cream-border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '13px',
                  color: 'var(--text-secondary)'
                }}
              >
                <div>
                  Showing {Math.min((safeCurrentPage - 1) * itemsPerPage + 1, filteredReports.length)} to{' '}
                  {Math.min(safeCurrentPage * itemsPerPage, filteredReports.length)} of {filteredReports.length} reports
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    disabled={safeCurrentPage === 1}
                    onClick={() => setCurrentPage(Math.max(safeCurrentPage - 1, 1))}
                    className="btn btn-secondary btn-sm"
                    style={{ opacity: safeCurrentPage === 1 ? 0.5 : 1, padding: '5px 10px' }}
                  >
                    <ChevronLeft size={14} />
                    <span>Previous</span>
                  </button>
                  <span style={{ fontWeight: 700, color: 'var(--black)', padding: '0 6px' }}>
                    {safeCurrentPage} / {totalPages}
                  </span>
                  <button
                    disabled={safeCurrentPage === totalPages}
                    onClick={() => setCurrentPage(Math.min(safeCurrentPage + 1, totalPages))}
                    className="btn btn-secondary btn-sm"
                    style={{ opacity: safeCurrentPage === totalPages ? 0.5 : 1, padding: '5px 10px' }}
                  >
                    <span>Next</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </>
  )}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Confirm Report Deletion"
        maxWidth="440px"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', margin: 0 }}>
            Are you sure you want to remove <strong>"{reportToDelete?.testName}"</strong> ({reportToDelete?.date})?
            This will permanently delete associated test results and private storage files.
          </p>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
            <button
              type="button"
              onClick={() => setDeleteModalOpen(false)}
              className="btn btn-secondary btn-sm"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="btn btn-sm"
              style={{ backgroundColor: '#B83220', color: '#FFFFFF', border: 'none' }}
            >
              Delete Permanently
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
