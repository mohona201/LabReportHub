import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FolderOpen,
  SearchX,
  AlertTriangle,
  UploadCloud,
  RotateCcw,
  GitCompare,
  FileQuestion,
  ArrowRight
} from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function EmptyStatesPage() {
  const navigate = useNavigate();
  const { showToast } = useApp();
  const [activeTab, setActiveTab] = useState('ALL');

  return (
    <div style={{ maxWidth: '960px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '28px' }}>
      {/* Header */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <h1 style={{ fontSize: '28px', fontWeight: 800, color: 'var(--dark-black)', letterSpacing: '-0.025em' }}>
            Empty & Error States
          </h1>
          <span className="badge badge-orange" style={{ fontSize: '12px' }}>
            UX Edge Cases & Resilience
          </span>
        </div>
        <p style={{ fontSize: '14.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Standardized fallback, zero-data, and recovery patterns implemented across the LabReportHub design system.
        </p>
      </div>

      {/* Grid of the 3 specified System States */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px' }}>
        {/* State 1: No Reports Found */}
        <div
          className="card"
          style={{
            padding: '36px 24px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: '380px'
          }}
        >
          <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-start' }}>
            <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
              State 01 • Zero Data
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', margin: '20px 0' }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--soft-cream)',
                color: 'var(--primary-orange)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid #F6E2C2'
              }}
            >
              <FolderOpen size={30} strokeWidth={2} />
            </div>

            <div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--dark-black)' }}>
                No Reports Found
              </h3>
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '6px', maxWidth: '240px', lineHeight: 1.5 }}>
                You haven't uploaded any reports yet. Upload your first blood panel or lab result to begin.
              </p>
            </div>
          </div>

          <button
            onClick={() => navigate('/upload')}
            className="btn btn-primary btn-sm"
            style={{ width: '100%', gap: '6px' }}
          >
            <UploadCloud size={15} />
            <span>Upload Report</span>
          </button>
        </div>

        {/* State 2: No Search Results */}
        <div
          className="card"
          style={{
            padding: '36px 24px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: '380px'
          }}
        >
          <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-start' }}>
            <span className="badge badge-neutral" style={{ fontSize: '11px' }}>
              State 02 • Filter Empty
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', margin: '20px 0' }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--charcoal)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--border-neutral)'
              }}
            >
              <SearchX size={30} strokeWidth={2} />
            </div>

            <div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--dark-black)' }}>
                No Results Found
              </h3>
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '6px', maxWidth: '240px', lineHeight: 1.5 }}>
                We couldn't find matches for this query. Try changing your search or filters.
              </p>
            </div>
          </div>

          <button
            onClick={() => navigate('/reports')}
            className="btn btn-secondary btn-sm"
            style={{ width: '100%', gap: '6px' }}
          >
            <RotateCcw size={15} />
            <span>Clear Filters</span>
          </button>
        </div>

        {/* State 3: Upload Error */}
        <div
          className="card"
          style={{
            padding: '36px 24px',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            minHeight: '380px',
            border: '1.5px solid #F6D2B3'
          }}
        >
          <div style={{ width: '100%', display: 'flex', justifyContent: 'flex-start' }}>
            <span className="badge badge-attention" style={{ fontSize: '11px' }}>
              State 03 • Processing Error
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', margin: '20px 0' }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--soft-yellow)',
                color: '#9A7410',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                border: '1px solid var(--yellow-border)'
              }}
            >
              <AlertTriangle size={30} strokeWidth={2.2} />
            </div>

            <div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--dark-black)' }}>
                Upload Failed
              </h3>
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '6px', maxWidth: '240px', lineHeight: 1.5 }}>
                We couldn't upload this file. Please check the file type and try again.
              </p>
            </div>
          </div>

          <button
            onClick={() => navigate('/upload')}
            className="btn btn-primary btn-sm"
            style={{ width: '100%', gap: '6px', backgroundColor: 'var(--deep-orange)' }}
          >
            <RotateCcw size={15} />
            <span>Try Again</span>
          </button>
        </div>
      </div>

      {/* Bonus State: Comparison Insufficient Selection Warning State */}
      <div
        className="card"
        style={{
          padding: '24px 28px',
          backgroundColor: 'var(--soft-cream)',
          border: '1px solid #F0DFCE',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--pure-white)',
              color: 'var(--primary-orange)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid var(--border-neutral)'
            }}
          >
            <GitCompare size={22} />
          </div>
          <div>
            <h4 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--dark-black)' }}>
              State 04 • Comparison Insufficient Selection
            </h4>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Displayed when a user attempts to run a timeline comparison with fewer than two selected clinical records.
            </p>
          </div>
        </div>

        <button
          onClick={() => navigate('/compare')}
          className="btn btn-secondary btn-sm"
          style={{ gap: '6px' }}
        >
          <span>Test in Compare Flow</span>
          <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}
