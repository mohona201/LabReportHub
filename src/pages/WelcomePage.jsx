import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  GitCompare,
  Syringe,
  Bell,
  Share2,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Menu,
  X,
  ChevronDown,
  UploadCloud,
  FileCheck,
  Clock,
  Lock,
  Layers,
  Activity,
  AlertCircle,
  HelpCircle,
  Eye,
  Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import BrandLogo from '../components/BrandLogo';
import AnimatedSection from '../components/animations/AnimatedSection';

export default function WelcomePage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeFaq, setActiveFaq] = useState(null);

  // Lock body scroll when mobile menu is open
  useEffect(() => {
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [mobileMenuOpen]);

  // Close mobile menu on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const toggleFaq = (index) => {
    setActiveFaq(prev => (prev === index ? null : index));
  };

  const navLinks = [
    { label: 'Features', href: '#features' },
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'Comparison', href: '#comparison' },
    { label: 'Privacy & Safety', href: '#privacy' },
    { label: 'FAQ', href: '#faq' }
  ];

  const faqs = [
    {
      q: 'Is LabReportHub a diagnostic tool or healthcare provider?',
      a: 'No. LabReportHub is strictly an organizational, visualization, and record-keeping tool. It does not provide medical diagnoses, treatment recommendations, or clinical interpretations. Always consult a qualified medical professional for health advice.'
    },
    {
      q: 'Can I upload reports from different clinical laboratories?',
      a: 'Yes. You can upload supported PDF, JPG, and PNG documents from any laboratory or clinic. The platform centralizes your files in one secure vault and allows you to catalog report metadata such as clinic name, date, and category.'
    },
    {
      q: 'Does the application automatically read and extract every report?',
      a: 'LabReportHub features private on-device OCR powered by in-browser WebAssembly (Tesseract.js and PDF.js). Your medical PDF, JPG, and PNG documents are processed directly on your device without transmitting sensitive health documents to external OCR APIs. After extraction, you can review and edit every recognized parameter before saving.'
    },
    {
      q: 'How does historical biomarker comparison work?',
      a: 'You can select up to three reports of the same diagnostic category. The system lines up matching test parameters in chronological order and calculates differences only when parameter names and measurement units are fully compatible.'
    },
    {
      q: 'Can I securely share selected lab records with my doctor?',
      a: 'Yes. When cloud backend services are active, you can create time-limited share links (24 hours, 7 days, or 30 days) protected by an optional 4–6 digit PIN. You choose exactly which reports are visible, and you can revoke access at any time.'
    },
    {
      q: 'Are my medical records visible to other users?',
      a: 'No. Every user account has an isolated data partition governed by PostgreSQL Row Level Security (RLS) policies and private storage folders. Users can only access reports associated with their authenticated account.'
    }
  ];

  return (
    <div style={{ backgroundColor: 'var(--warm-white)', minHeight: '100vh', color: 'var(--black)' }}>
      {/* ------------------------------------------------------------------------- */}
      {/* A. RESPONSIVE SITE HEADER */}
      {/* ------------------------------------------------------------------------- */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 900,
          backgroundColor: 'rgba(251, 250, 247, 0.94)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          borderBottom: '1px solid var(--cream-border)'
        }}
      >
        <div
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            padding: '14px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          {/* Brand Mark */}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', textDecoration: 'none' }} aria-label="LabReportHub Homepage">
            <BrandLogo size="medium" theme="light" clickable={false} />
          </Link>

          {/* Desktop Navigation Anchors */}
          <nav
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '28px'
            }}
            className="desktop-nav"
            aria-label="Main Navigation"
          >
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                style={{
                  fontSize: '13.5px',
                  fontWeight: 600,
                  color: 'var(--graphite)',
                  textDecoration: 'none',
                  transition: 'color 0.15s ease'
                }}
                className="nav-anchor-link"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Desktop Auth CTAs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }} className="desktop-auth-ctas">
            <Link
              to="/login"
              className="btn btn-secondary btn-sm"
              style={{ fontSize: '13px', fontWeight: 600, padding: '7px 16px' }}
            >
              Sign In
            </Link>
            <Link
              to="/signup"
              className="btn btn-brand btn-sm"
              style={{ fontSize: '13px', fontWeight: 600, padding: '7px 18px', gap: '6px' }}
            >
              <span>Create Account</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {/* Mobile Hamburger Button */}
          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
            style={{
              display: 'none',
              background: 'none',
              border: 'none',
              padding: '8px',
              cursor: 'pointer',
              color: 'var(--black)'
            }}
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div
            style={{
              position: 'fixed',
              top: '64px',
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(15, 15, 15, 0.65)',
              zIndex: 999,
              display: 'flex',
              flexDirection: 'column'
            }}
            onClick={() => setMobileMenuOpen(false)}
          >
            <div
              style={{
                backgroundColor: 'var(--white)',
                padding: '24px 20px',
                borderBottom: '1px solid var(--cream-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '16px'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <nav style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {navLinks.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    style={{
                      fontSize: '15px',
                      fontWeight: 600,
                      color: 'var(--black)',
                      padding: '8px 0',
                      textDecoration: 'none',
                      borderBottom: '1px solid var(--cream-border)'
                    }}
                  >
                    {link.label}
                  </a>
                ))}
              </nav>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn btn-secondary btn-md"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  Sign In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="btn btn-brand btn-md"
                  style={{ width: '100%', justifyContent: 'center' }}
                >
                  Create Account
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* ------------------------------------------------------------------------- */}
      {/* B. HERO SECTION (TWO-COLUMN DESKTOP COMPOSITION) */}
      {/* ------------------------------------------------------------------------- */}
      <section
        style={{
          padding: '64px 24px 72px 24px',
          maxWidth: '1200px',
          margin: '0 auto'
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1.05fr 1fr',
            gap: '48px',
            alignItems: 'center'
          }}
          className="hero-two-column-grid"
        >
          {/* Left Column: Copy & Actions */}
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                borderRadius: 'var(--radius-full)',
                backgroundColor: 'var(--cream)',
                border: '1px solid var(--cream-border)',
                marginBottom: '20px'
              }}
            >
              <ShieldCheck size={14} color="var(--orange)" />
              <span
                style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  color: 'var(--graphite)',
                  letterSpacing: '0.04em',
                  textTransform: 'uppercase'
                }}
              >
                Your Personal Health Record, Organized
              </span>
            </div>

            <h1
              style={{
                fontSize: 'clamp(32px, 4.5vw, 48px)',
                fontWeight: 800,
                color: 'var(--black)',
                lineHeight: 1.15,
                letterSpacing: '-0.03em',
                marginBottom: '18px'
              }}
            >
              Your medical reports. <br />
              <span style={{ color: 'var(--orange)' }}>One clear history.</span>
            </h1>

            <p
              style={{
                fontSize: '16px',
                color: 'var(--graphite)',
                lineHeight: 1.6,
                maxWidth: '520px',
                marginBottom: '28px'
              }}
            >
              Keep diagnostic lab reports from multiple clinics in a single secure vault.
              Review verified biomarker values, track changes across time, maintain your immunization
              history, and share time-limited records with your healthcare provider.
            </p>

            {/* CTAs */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap', marginBottom: '22px' }}>
              <Link
                to="/signup"
                className="btn btn-brand btn-lg"
                style={{ gap: '8px', padding: '12px 24px', fontSize: '14.5px', fontWeight: 700 }}
              >
                <span>Create Your Account</span>
                <ArrowRight size={16} />
              </Link>
              <Link
                to="/login"
                className="btn btn-secondary btn-lg"
                style={{ padding: '12px 22px', fontSize: '14.5px', fontWeight: 600 }}
              >
                Sign In
              </Link>
            </div>

            {/* Reassurance */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: 'var(--dark-muted)' }}>
              <Activity size={15} color="var(--green)" />
              <span>A personal record-management tool — not a diagnostic service.</span>
            </div>
          </div>

          {/* Right Column: Original Illustrative Product Workspace Preview */}
          <div>
            <div
              className="card"
              style={{
                backgroundColor: 'var(--white)',
                border: '1px solid var(--cream-border)',
                borderRadius: 'var(--radius-xl)',
                boxShadow: 'var(--shadow-floating)',
                padding: '24px',
                position: 'relative'
              }}
            >
              {/* Mock Window Top Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: '16px',
                  borderBottom: '1px solid var(--cream-border)',
                  marginBottom: '18px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#E25C4D' }} />
                  <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#E2A94D' }} />
                  <div style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: '#4DA86E' }} />
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--dark-muted)', marginLeft: '8px' }}>
                    LabReportHub Workspace
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      color: 'var(--orange-deep)',
                      backgroundColor: 'var(--orange-soft)',
                      padding: '2px 8px',
                      borderRadius: 'var(--radius-full)'
                    }}
                  >
                    Illustrative System Preview
                  </span>
                  <div
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      color: 'var(--green-dark)',
                      backgroundColor: 'var(--green-soft)',
                      padding: '2px 8px',
                      borderRadius: 'var(--radius-full)'
                    }}
                  >
                    Encrypted Partition Active
                  </div>
                </div>
              </div>

              {/* Workspace Layout Representation */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {/* Module 1: Genuine Report Library Empty State / Intake Entry */}
                <div
                  style={{
                    backgroundColor: 'var(--warm-white)',
                    border: '1px dashed var(--cream-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '20px',
                    textAlign: 'center'
                  }}
                >
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 'var(--radius-md)',
                      backgroundColor: 'var(--cream)',
                      color: 'var(--charcoal)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 10px auto'
                    }}
                  >
                    <UploadCloud size={20} color="var(--orange)" />
                  </div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--black)' }}>
                    Your Report Library
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--text-secondary)', marginTop: '2px', maxWidth: '320px', margin: '2px auto 12px auto' }}>
                    Upload diagnostic documents (PDF, JPG, PNG) and verify clinical test parameters.
                  </div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 600, color: 'var(--orange)' }}>
                    <span>Ready for intake</span>
                  </div>
                </div>

                {/* Module 2: Comparison Module Outline */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.2fr 1fr',
                    gap: '12px'
                  }}
                >
                  <div
                    style={{
                      backgroundColor: 'var(--cream-light)',
                      border: '1px solid var(--cream-border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '14px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                      <GitCompare size={14} color="var(--orange)" />
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--black)' }}>
                        Biomarker Alignment
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--dark-muted)', lineHeight: 1.4 }}>
                      Align matching test values across multiple dates to observe trajectories over time.
                    </div>
                  </div>

                  <div
                    style={{
                      backgroundColor: 'var(--green-pale)',
                      border: '1px solid var(--green-border)',
                      borderRadius: 'var(--radius-md)',
                      padding: '14px'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                      <Syringe size={14} color="var(--green)" />
                      <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--green-dark)' }}>
                        Vaccines & Boosters
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--dark-muted)', lineHeight: 1.4 }}>
                      Track dose completion status and schedule repeat follow-up reminders.
                    </div>
                  </div>
                </div>

                {/* Module 3: Security & Doctor Sharing */}
                <div
                  style={{
                    backgroundColor: 'var(--warm-white)',
                    border: '1px solid var(--cream-border)',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Share2 size={16} color="var(--charcoal)" />
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--black)' }}>
                        Doctor Sharing Gateway
                      </div>
                      <div style={{ fontSize: '10.5px', color: 'var(--text-secondary)' }}>
                        Configurable expiry (24h, 7d, 30d) with optional PIN protection
                      </div>
                    </div>
                  </div>
                  <span style={{ fontSize: '10.5px', fontWeight: 700, color: 'var(--dark-muted)' }}>
                    Controlled
                  </span>
                </div>
              </div>

              {/* Preview Disclaimer */}
              <div style={{ marginTop: '14px', textAlign: 'center', fontSize: '10.5px', color: 'var(--text-muted)' }}>
                Illustrative interface preview of LabReportHub records workspace.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------------- */}
      {/* C. TRUST / CAPABILITY STRIP */}
      {/* ------------------------------------------------------------------------- */}
      <section
        style={{
          borderTop: '1px solid var(--cream-border)',
          borderBottom: '1px solid var(--cream-border)',
          backgroundColor: 'var(--cream-light)',
          padding: '24px'
        }}
      >
        <div
          style={{
            maxWidth: '1200px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '18px'
          }}
          className="trust-strip-flex"
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileText size={18} color="var(--orange)" />
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)' }}>
              Personal Report Organization
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FileCheck size={18} color="var(--green)" />
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)' }}>
              User-Verified Test Details
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <GitCompare size={18} color="var(--orange)" />
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)' }}>
              Historical Comparison
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Syringe size={18} color="var(--yellow-dark)" />
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)' }}>
              Vaccine & Booster Tracking
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Lock size={18} color="var(--charcoal)" />
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)' }}>
              Patient-Controlled Sharing
            </span>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------------- */}
      {/* D. FEATURES SECTION */}
      {/* ------------------------------------------------------------------------- */}
      <section id="features" style={{ padding: '80px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 48px auto' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--orange)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
            Core Capabilities
          </div>
          <h2 style={{ fontSize: '30px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', marginBottom: '12px' }}>
            Designed for clarity, privacy, and personal control
          </h2>
          <p style={{ fontSize: '14.5px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            Purpose-built workflows to make laboratory findings accessible and easy to compare across multiple healthcare visits.
          </p>
        </div>

        {/* 6 Features in varied layout */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '24px'
          }}
          className="features-responsive-grid"
        >
          {/* Feature 1 */}
          <div className="card" style={{ padding: '28px', backgroundColor: 'var(--white)', border: '1px solid var(--cream-border)' }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--cream)',
                color: 'var(--charcoal)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '18px'
              }}
            >
              <FileText size={22} color="var(--charcoal)" />
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
              1. Unified Report Library
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--graphite)', lineHeight: 1.55 }}>
              Upload and organize supported PDF, JPG, and PNG lab reports up to 10 MB. Tag records by diagnostic center, category, and date for immediate retrieval.
            </p>
          </div>

          {/* Feature 2 */}
          <div className="card" style={{ padding: '28px', backgroundColor: 'var(--white)', border: '1px solid var(--cream-border)' }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--orange-soft)',
                color: 'var(--orange)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '18px'
              }}
            >
              <FileCheck size={22} color="var(--orange)" />
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
              2. Review Before Saving
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--graphite)', lineHeight: 1.55 }}>
              Enter or verify test parameter names, measured numbers, units, and laboratory reference ranges in an editable grid before committing records to your vault.
            </p>
          </div>

          {/* Feature 3 */}
          <div className="card" style={{ padding: '28px', backgroundColor: 'var(--white)', border: '1px solid var(--cream-border)' }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--green-soft)',
                color: 'var(--green)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '18px'
              }}
            >
              <GitCompare size={22} color="var(--green)" />
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
              3. Compare Results Over Time
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--graphite)', lineHeight: 1.55 }}>
              Align matching parameters across up to three historical tests. Calculate quantitative differences and percentage changes only where measurement units are compatible.
            </p>
          </div>

          {/* Feature 4 */}
          <div className="card" style={{ padding: '28px', backgroundColor: 'var(--white)', border: '1px solid var(--cream-border)' }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--yellow-soft)',
                color: 'var(--yellow-dark)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '18px'
              }}
            >
              <Syringe size={22} color="var(--yellow-dark)" />
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
              4. Vaccine & Booster Records
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--graphite)', lineHeight: 1.55 }}>
              Maintain personal immunization history, track multi-dose series, record administration facilities, and attach vaccination certificates to private storage.
            </p>
          </div>

          {/* Feature 5 */}
          <div className="card" style={{ padding: '28px', backgroundColor: 'var(--white)', border: '1px solid var(--cream-border)' }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--cream)',
                color: 'var(--charcoal)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '18px'
              }}
            >
              <Bell size={22} color="var(--charcoal)" />
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
              5. Repeat Test Reminders
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--graphite)', lineHeight: 1.55 }}>
              Schedule follow-up alerts with five specified lead-time options: same day, 1 day, 3 days, 1 week, or 1 month before due dates.
            </p>
          </div>

          {/* Feature 6 */}
          <div className="card" style={{ padding: '28px', backgroundColor: 'var(--white)', border: '1px solid var(--cream-border)' }}>
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--orange-soft)',
                color: 'var(--orange)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '18px'
              }}
            >
              <Share2 size={22} color="var(--orange)" />
            </div>
            <h3 style={{ fontSize: '17px', fontWeight: 800, color: 'var(--black)', marginBottom: '8px' }}>
              6. Controlled Doctor Sharing
            </h3>
            <p style={{ fontSize: '13.5px', color: 'var(--graphite)', lineHeight: 1.55 }}>
              Generate expiring links (24h, 7d, 30d) exposing only specifically chosen reports. Optional 4–6 digit PIN verification and instant revocation safeguard access.
            </p>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------------- */}
      {/* E. HOW IT WORKS (3-STEP ACCESSIBLE SEQUENCE) */}
      {/* ------------------------------------------------------------------------- */}
      <section
        id="how-it-works"
        style={{
          backgroundColor: 'var(--white)',
          borderTop: '1px solid var(--cream-border)',
          borderBottom: '1px solid var(--cream-border)',
          padding: '80px 24px'
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: '600px', margin: '0 auto 48px auto' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--green)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
              Simple Three-Step Flow
            </div>
            <h2 style={{ fontSize: '30px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', marginBottom: '12px' }}>
              How LabReportHub works
            </h2>
            <p style={{ fontSize: '14.5px', color: 'var(--text-secondary)' }}>
              A straightforward process to organize, verify, and monitor your personal health metrics.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '32px',
              position: 'relative'
            }}
            className="steps-responsive-grid"
          >
            {/* Step 1 */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: 'var(--warm-white)',
                border: '1px solid var(--cream-border)',
                borderRadius: 'var(--radius-lg)',
                padding: '32px 24px'
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--orange)',
                  color: 'var(--white)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: '15px',
                  marginBottom: '20px'
                }}
              >
                1
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--black)', marginBottom: '10px' }}>
                Add your report
              </h3>
              <p style={{ fontSize: '13.5px', color: 'var(--graphite)', lineHeight: 1.55 }}>
                Select a supported PDF or image file (up to 10 MB) or choose to enter report details manually. Specify the diagnostic center, doctor, and test date.
              </p>
            </div>

            {/* Step 2 */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: 'var(--warm-white)',
                border: '1px solid var(--cream-border)',
                borderRadius: 'var(--radius-lg)',
                padding: '32px 24px'
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--charcoal)',
                  color: 'var(--white)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: '15px',
                  marginBottom: '20px'
                }}
              >
                2
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--black)', marginBottom: '10px' }}>
                Review before saving
              </h3>
              <p style={{ fontSize: '13.5px', color: 'var(--graphite)', lineHeight: 1.55 }}>
                Inspect the parameter table. Verify or enter exact biomarker names, numeric test results, units (e.g. mg/dL, g/dL), and reference intervals before saving.
              </p>
            </div>

            {/* Step 3 */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                backgroundColor: 'var(--warm-white)',
                border: '1px solid var(--cream-border)',
                borderRadius: 'var(--radius-lg)',
                padding: '32px 24px'
              }}
            >
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 'var(--radius-full)',
                  backgroundColor: 'var(--green)',
                  color: 'var(--white)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 800,
                  fontSize: '15px',
                  marginBottom: '20px'
                }}
              >
                3
              </div>
              <h3 style={{ fontSize: '18px', fontWeight: 800, color: 'var(--black)', marginBottom: '10px' }}>
                Build your history
              </h3>
              <p style={{ fontSize: '13.5px', color: 'var(--graphite)', lineHeight: 1.55 }}>
                Browse your reports chronologically, compare changes over time, manage vaccine schedules, export records, or create an expiring share link for your clinician.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------------- */}
      {/* F. COMPARISON & ORGANIZATION EXPLANATION */}
      {/* ------------------------------------------------------------------------- */}
      <section id="comparison" style={{ padding: '80px 24px', maxWidth: '1200px', margin: '0 auto' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1.1fr',
            gap: '48px',
            alignItems: 'center'
          }}
          className="comparison-grid"
        >
          {/* Left Text */}
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--orange)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
              Longitudinal Intelligence
            </div>
            <h2 style={{ fontSize: '30px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', marginBottom: '16px' }}>
              How biomarker alignment works
            </h2>
            <p style={{ fontSize: '14.5px', color: 'var(--graphite)', lineHeight: 1.6, marginBottom: '20px' }}>
              Patients frequently receive tests from different laboratories that use varying report layouts.
              LabReportHub extracts or allows manual entry of normalized parameter keys, allowing you to line up
              matching measurements across multiple tests.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '24px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <CheckCircle2 size={18} color="var(--orange)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '13.5px', color: 'var(--graphite)' }}>
                  <strong>Compatible Units Only:</strong> Differences and percentage changes are computed strictly when units match (e.g. comparing mg/dL to mg/dL). Incompatible units are safely flagged.
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <CheckCircle2 size={18} color="var(--orange)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '13.5px', color: 'var(--graphite)' }}>
                  <strong>Multi-Point Alignment:</strong> Select up to 3 reports to review baseline, intermediate, and latest values side-by-side.
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <CheckCircle2 size={18} color="var(--orange)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span style={{ fontSize: '13.5px', color: 'var(--graphite)' }}>
                  <strong>Exportable Data:</strong> Download your multi-date comparison matrix directly as an RFC 4180 compliant CSV spreadsheet.
                </span>
              </div>
            </div>

            <div
              style={{
                padding: '14px 18px',
                backgroundColor: 'var(--cream)',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--cream-border)',
                fontSize: '12px',
                color: 'var(--dark-muted)',
                lineHeight: 1.5
              }}
            >
              <strong>Important Clinical Note:</strong> Reference intervals may vary based on laboratory instrumentation, assay methodologies, and biological sex. Trend comparison is an observational record and does not substitute for medical interpretation.
            </div>
          </div>

          {/* Right Diagram / Abstract Visual */}
          <div>
            <div
              className="card"
              style={{
                backgroundColor: 'var(--white)',
                border: '1px solid var(--cream-border)',
                borderRadius: 'var(--radius-xl)',
                padding: '24px',
                boxShadow: 'var(--shadow-md)'
              }}
            >
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: 'var(--black)', marginBottom: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Chronological Parameter Matrix Preview</span>
                <span style={{ fontSize: '11px', color: 'var(--orange)', fontWeight: 600 }}>Up to 3 Reports</span>
              </div>

              {/* Diagram Matrix Header */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1.4fr 1fr 1fr 1fr',
                  gap: '8px',
                  padding: '10px 12px',
                  backgroundColor: 'var(--cream)',
                  borderRadius: 'var(--radius-sm)',
                  fontSize: '11px',
                  fontWeight: 700,
                  color: 'var(--black)',
                  marginBottom: '8px'
                }}
              >
                <span>Biomarker</span>
                <span>Date 1</span>
                <span>Date 2</span>
                <span>Delta</span>
              </div>

              {/* Sample Schematic Rows (Neutral, no fabricated patient) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.4fr 1fr 1fr 1fr',
                    gap: '8px',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--cream-border)',
                    fontSize: '11.5px',
                    alignItems: 'center'
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Example Metric A</span>
                  <span style={{ color: 'var(--dark-muted)' }}>Initial Value</span>
                  <span style={{ color: 'var(--dark-muted)' }}>Follow-up</span>
                  <span style={{ color: 'var(--green)', fontWeight: 700 }}>+Δ Shift</span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.4fr 1fr 1fr 1fr',
                    gap: '8px',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--cream-border)',
                    fontSize: '11.5px',
                    alignItems: 'center'
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Example Metric B</span>
                  <span style={{ color: 'var(--dark-muted)' }}>Initial Value</span>
                  <span style={{ color: 'var(--dark-muted)' }}>Follow-up</span>
                  <span style={{ color: 'var(--orange)', fontWeight: 700 }}>-Δ Shift</span>
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.4fr 1fr 1fr 1fr',
                    gap: '8px',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--cream-border)',
                    fontSize: '11.5px',
                    alignItems: 'center'
                  }}
                >
                  <span style={{ fontWeight: 600 }}>Incompatible Units</span>
                  <span style={{ color: 'var(--dark-muted)' }}>e.g. mg/dL</span>
                  <span style={{ color: 'var(--dark-muted)' }}>e.g. mmol/L</span>
                  <span style={{ color: 'var(--dark-muted)', fontSize: '10px' }}>Not comparable</span>
                </div>
              </div>

              <div style={{ marginTop: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-secondary)' }}>
                <span>Structured data model ensures rigorous validation</span>
                <span style={{ fontWeight: 600 }}>CSV Export Ready</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------------- */}
      {/* G. PRIVACY AND SAFETY SECTION */}
      {/* ------------------------------------------------------------------------- */}
      <section
        id="privacy"
        style={{
          backgroundColor: '#151515',
          color: '#FFFFFF',
          padding: '80px 24px'
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div style={{ textAlign: 'center', maxWidth: '640px', margin: '0 auto 48px auto' }}>
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--orange)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
              Security & Privacy Safeguards
            </div>
            <h2 style={{ fontSize: '30px', fontWeight: 800, color: '#FFFFFF', letterSpacing: '-0.025em', marginBottom: '12px' }}>
              Your health data belongs to you
            </h2>
            <p style={{ fontSize: '14.5px', color: '#B3B3B3', lineHeight: 1.55 }}>
              We build on verified, transparent safeguards. No unverified certifications — just strict technical isolation and user ownership.
            </p>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: '20px'
            }}
            className="privacy-responsive-grid"
          >
            {/* Safeguard 1 */}
            <div
              style={{
                backgroundColor: '#1E1E1E',
                border: '1px solid #2B2B2B',
                borderRadius: 'var(--radius-lg)',
                padding: '24px'
              }}
            >
              <ShieldCheck size={24} color="var(--orange)" style={{ marginBottom: '14px' }} />
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#FFFFFF', marginBottom: '8px' }}>
                User-Owned Accounts
              </h3>
              <p style={{ fontSize: '12.5px', color: '#A0A0A0', lineHeight: 1.5 }}>
                Each user authenticates with an individual cryptographic session. Records are tied directly to your authenticated user identity.
              </p>
            </div>

            {/* Safeguard 2 */}
            <div
              style={{
                backgroundColor: '#1E1E1E',
                border: '1px solid #2B2B2B',
                borderRadius: 'var(--radius-lg)',
                padding: '24px'
              }}
            >
              <Lock size={24} color="var(--green)" style={{ marginBottom: '14px' }} />
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#FFFFFF', marginBottom: '8px' }}>
                Row Level Security (RLS)
              </h3>
              <p style={{ fontSize: '12.5px', color: '#A0A0A0', lineHeight: 1.5 }}>
                When connected to PostgreSQL, database policies ensure users can select, insert, or delete only their personal rows.
              </p>
            </div>

            {/* Safeguard 3 */}
            <div
              style={{
                backgroundColor: '#1E1E1E',
                border: '1px solid #2B2B2B',
                borderRadius: 'var(--radius-lg)',
                padding: '24px'
              }}
            >
              <Clock size={24} color="var(--yellow)" style={{ marginBottom: '14px' }} />
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#FFFFFF', marginBottom: '8px' }}>
                Expiring Doctor Shares
              </h3>
              <p style={{ fontSize: '12.5px', color: '#A0A0A0', lineHeight: 1.5 }}>
                Doctor share links store SHA-256 hashed tokens and SHA-256 PIN hashes. Links expire automatically and can be revoked instantly.
              </p>
            </div>

            {/* Safeguard 4 */}
            <div
              style={{
                backgroundColor: '#1E1E1E',
                border: '1px solid #2B2B2B',
                borderRadius: 'var(--radius-lg)',
                padding: '24px'
              }}
            >
              <Activity size={24} color="var(--orange)" style={{ marginBottom: '14px' }} />
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#FFFFFF', marginBottom: '8px' }}>
                Non-Diagnostic Boundary
              </h3>
              <p style={{ fontSize: '12.5px', color: '#A0A0A0', lineHeight: 1.5 }}>
                LabReportHub organizes and presents your data without automated diagnosis or therapeutic prescription. Always consult your doctor.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------------------- */}
      {/* H. FAQ SECTION (ACCESSIBLE DISCLOSURE ACCORDION) */}
      {/* ------------------------------------------------------------------------- */}
      <section id="faq" style={{ padding: '80px 24px', maxWidth: '840px', margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: '44px' }}>
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--orange)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '8px' }}>
            Got Questions?
          </div>
          <h2 style={{ fontSize: '30px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', marginBottom: '12px' }}>
            Frequently Asked Questions
          </h2>
          <p style={{ fontSize: '14.5px', color: 'var(--text-secondary)' }}>
            Clear answers about data privacy, report extraction, and platform capabilities.
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {faqs.map((faq, idx) => {
            const isOpen = activeFaq === idx;
            return (
              <div
                key={idx}
                className="card"
                style={{
                  backgroundColor: 'var(--white)',
                  border: '1px solid var(--cream-border)',
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden'
                }}
              >
                <button
                  type="button"
                  onClick={() => toggleFaq(idx)}
                  aria-expanded={isOpen}
                  style={{
                    width: '100%',
                    padding: '18px 20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left'
                  }}
                >
                  <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', paddingRight: '12px' }}>
                    {faq.q}
                  </span>
                  <ChevronDown
                    size={18}
                    color="var(--orange)"
                    style={{
                      transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.2s ease',
                      flexShrink: 0
                    }}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      style={{ overflow: 'hidden' }}
                    >
                      <div
                        style={{
                          padding: '0 20px 20px 20px',
                          fontSize: '13.5px',
                          color: 'var(--graphite)',
                          lineHeight: 1.6,
                          borderTop: '1px solid var(--cream)'
                        }}
                      >
                        {faq.a}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* ------------------------------------------------------------------------- */}
      {/* I. FULL-WIDTH FOOTER */}
      {/* ------------------------------------------------------------------------- */}
      <footer
        style={{
          borderTop: '1px solid var(--cream-border)',
          backgroundColor: 'var(--cream-light)',
          padding: '60px 24px 36px 24px'
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.4fr 1fr 1fr 1.2fr',
              gap: '40px',
              marginBottom: '48px'
            }}
            className="footer-responsive-grid"
          >
            {/* Col 1: Brand & Overview */}
            <div>
              <div style={{ marginBottom: '14px' }}>
                <Link to="/" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }} aria-label="LabReportHub Homepage">
                  <BrandLogo size="medium" theme="light" clickable={false} />
                </Link>
              </div>
              <p style={{ fontSize: '13px', color: 'var(--graphite)', lineHeight: 1.55, maxWidth: '280px' }}>
                Personal medical test report management and biomarker comparison system.
                Consolidating clinical diagnostic histories with strict patient ownership.
              </p>
            </div>

            {/* Col 2: Navigation */}
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)', marginBottom: '14px' }}>
                Navigation
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                <li><a href="#features" style={{ color: 'var(--graphite)', textDecoration: 'none' }}>Features</a></li>
                <li><a href="#how-it-works" style={{ color: 'var(--graphite)', textDecoration: 'none' }}>How It Works</a></li>
                <li><a href="#comparison" style={{ color: 'var(--graphite)', textDecoration: 'none' }}>Biomarker Alignment</a></li>
                <li><a href="#privacy" style={{ color: 'var(--graphite)', textDecoration: 'none' }}>Privacy & Security</a></li>
                <li><a href="#faq" style={{ color: 'var(--graphite)', textDecoration: 'none' }}>FAQ</a></li>
              </ul>
            </div>

            {/* Col 3: Portal Links */}
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)', marginBottom: '14px' }}>
                Patient Vault
              </div>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '13px' }}>
                <li><Link to="/login" style={{ color: 'var(--graphite)', textDecoration: 'none' }}>Sign In</Link></li>
                <li><Link to="/signup" style={{ color: 'var(--graphite)', textDecoration: 'none' }}>Create Account</Link></li>
                <li><Link to="/forgot-password" style={{ color: 'var(--graphite)', textDecoration: 'none' }}>Password Recovery</Link></li>
              </ul>
            </div>

            {/* Col 4: Non-Diagnostic Disclaimer */}
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--black)', marginBottom: '14px' }}>
                Medical Notice
              </div>
              <p style={{ fontSize: '11.5px', color: 'var(--dark-muted)', lineHeight: 1.5 }}>
                LabReportHub is not a medical device, diagnostic engine, or clinical laboratory. It organizes clinical records entered or uploaded by the user. Do not make therapeutic decisions based solely on this platform.
              </p>
            </div>
          </div>

          {/* Bottom Bar */}
          <div
            style={{
              borderTop: '1px solid var(--cream-border)',
              paddingTop: '24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              fontSize: '12px',
              color: 'var(--text-secondary)'
            }}
          >
            <div>
              © {new Date().getFullYear()} LabReportHub. All rights reserved. Personal Health Record System.
            </div>
            <div>
              Software Engineering Capstone Project
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
