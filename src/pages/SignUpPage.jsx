import React, { useState, useMemo } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Eye,
  EyeOff,
  User,
  HeartPulse,
  Lock,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Mail,
  RefreshCw,
  Stethoscope,
  Building2,
  Camera,
  FlaskConical
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import Modal from '../components/Modal';
import { useApp } from '../context/AppContext';
import authService from '../services/authService';
import profileService from '../services/profileService';
import doctorService from '../services/doctorService';
import diagnosticCenterService from '../services/diagnosticCenterService';
import { getSupabase } from '../services/supabaseClient';
import { validateDocumentFile } from '../services/ocr/imagePreprocessor';

const bloodGroupOptions = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const titleOptions = ['Dr.', 'Prof. Dr.', 'Assoc. Prof. Dr.', 'Consultant', 'MD', 'MBBS'];

export default function SignUpPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleParam = searchParams.get('role');
  const initialRole = roleParam === 'doctor' ? 'doctor' : roleParam === 'diagnostic_center' ? 'diagnostic_center' : 'patient';

  const {
    showToast,
    setIsAuthenticated,
    setSession,
    loadUserData,
    isSupabaseConfigured
  } = useApp();

  const [accountRole, setAccountRole] = useState(initialRole);

  // Common Credentials
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);

  // Patient Fields
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [bloodGroup, setBloodGroup] = useState('A+');
  const [height, setHeight] = useState('165');
  const [weight, setWeight] = useState('60');

  // Doctor Fields
  const [professionalTitle, setProfessionalTitle] = useState('Dr.');
  const [specialization, setSpecialization] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [countryOfPractice, setCountryOfPractice] = useState('');
  const [institution, setInstitution] = useState('');
  const [professionalContact, setProfessionalContact] = useState('');
  const [doctorBio, setDoctorBio] = useState('');
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarPayload, setAvatarPayload] = useState(null);

  // Diagnostic Center Fields
  const [centerRegistrationNumber, setCenterRegistrationNumber] = useState('');
  const [centerAddress, setCenterAddress] = useState('');
  const [centerCity, setCenterCity] = useState('');
  const [centerCountry, setCenterCountry] = useState('');
  const [centerPhone, setCenterPhone] = useState('');
  const [centerHours, setCenterHours] = useState('08:00 AM - 10:00 PM');
  const [centerAccreditation, setCenterAccreditation] = useState('');
  const [centerDescription, setCenterDescription] = useState('');

  // Status & Feedback
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [confirmationPending, setConfirmationPending] = useState(false);
  const [registeredRole, setRegisteredRole] = useState('patient');
  const [isResending, setIsResending] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  const passwordStrength = useMemo(() => {
    if (!password) return { score: 0, label: '', color: '', percent: 0 };
    let score = 0;
    if (password.length >= 6) score += 1;
    if (password.length >= 8) score += 1;
    if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
    if (/[0-9]/.test(password)) score += 1;
    if (/[^A-Za-z0-9]/.test(password)) score += 1;

    if (score <= 2) return { score, label: 'Weak', color: '#EF4444', percent: 33 };
    if (score <= 3) return { score, label: 'Fair', color: '#F59E0B', percent: 66 };
    return { score, label: 'Strong', color: '#10B981', percent: 100 };
  }, [password]);

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const validation = await validateDocumentFile(file);
      if (validation.fileType !== 'image') {
        e.target.value = '';
        showToast('Profile photograph must be a JPG, JPEG, or PNG image.', 'warning');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        e.target.value = '';
        showToast('Profile photograph must be 2 MB or smaller.', 'warning');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setAvatarPreview(reader.result);
        setAvatarPayload({
          avatarBase64: reader.result,
          avatarFileName: file.name,
          avatarMimeType: file.type
        });
      };
      reader.readAsDataURL(file);
    } catch (err) {
      e.target.value = '';
      showToast(err.message || 'Invalid image file.', 'error');
    }
  };

  const handleResendConfirmation = async () => {
    if (!email.trim()) return;
    setIsResending(true);
    try {
      await authService.resendConfirmation(email.trim());
      showToast('Confirmation email resent. Please check your inbox.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to resend confirmation email.', 'error');
    } finally {
      setIsResending(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!fullName.trim() || !email.trim() || !password) {
      showToast('Please fill in your name, email and password.', 'warning');
      return;
    }

    if (password.length < 6) {
      showToast('Password must be at least 6 characters long.', 'warning');
      return;
    }

    if (password !== confirmPassword) {
      showToast('Passwords do not match.', 'error');
      return;
    }

    if (!agreeTerms) {
      showToast('Please acknowledge the Non-Diagnostic Terms and Privacy Policy.', 'warning');
      return;
    }

    if (!isSupabaseConfigured) {
      setErrorMessage(
        'Supabase cloud backend is not yet configured. Connecting your Supabase project credentials is required to register a live account.'
      );
      showToast('Supabase backend configuration required.', 'warning');
      return;
    }

    if (accountRole === 'doctor') {
      if (
        !professionalTitle.trim() ||
        !specialization.trim() ||
        !licenseNumber.trim() ||
        !countryOfPractice.trim() ||
        !professionalContact.trim()
      ) {
        showToast('Please complete all required medical practitioner verification fields.', 'warning');
        return;
      }

      setIsSubmitting(true);
      try {
        const result = await doctorService.registerDoctor({
          email: email.trim(),
          password,
          fullName: fullName.trim(),
          professionalTitle: professionalTitle.trim(),
          specialization: specialization.trim(),
          licenseNumber: licenseNumber.trim(),
          countryOfPractice: countryOfPractice.trim(),
          institution: institution.trim(),
          professionalContact: professionalContact.trim(),
          bio: doctorBio.trim(),
          ...(avatarPayload || {})
        });

        setRegisteredRole('doctor');

        if (result.session) {
          const supabase = getSupabase();
          if (supabase) {
            await supabase.auth.setSession({
              access_token: result.session.access_token,
              refresh_token: result.session.refresh_token
            });
          }
          setSession(result.session);
          setIsAuthenticated(true);
          if (loadUserData) {
            await loadUserData(result.user.id, result.user.email, { full_name: fullName.trim() });
          }
          showToast('Doctor application submitted! Your account is pending administrator verification.', 'success', 5000);
          navigate('/doctor/dashboard');
          return;
        }

        setConfirmationPending(true);
        showToast('Doctor registration received! Confirm your email while your license undergoes verification.', 'info', 5000);
      } catch (err) {
        const msg = err?.message || 'Doctor registration failed.';
        setErrorMessage(msg);
        showToast('Please review the registration error below.', 'error');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (accountRole === 'diagnostic_center') {
      if (
        !centerRegistrationNumber.trim() ||
        !centerAddress.trim() ||
        !centerCountry.trim() ||
        !centerPhone.trim()
      ) {
        showToast('Please complete all required diagnostic center registration, address, and contact fields.', 'warning');
        return;
      }

      setIsSubmitting(true);
      try {
        const result = await diagnosticCenterService.registerCenter({
          email: email.trim(),
          password,
          centerName: fullName.trim(),
          registrationNumber: centerRegistrationNumber.trim(),
          address: centerAddress.trim(),
          city: centerCity.trim(),
          country: centerCountry.trim(),
          phone: centerPhone.trim(),
          contactEmail: email.trim(),
          operatingHours: centerHours.trim(),
          accreditation: centerAccreditation.trim(),
          description: centerDescription.trim()
        });

        setRegisteredRole('diagnostic_center');

        if (result.session) {
          const supabase = getSupabase();
          if (supabase) {
            await supabase.auth.setSession({
              access_token: result.session.access_token,
              refresh_token: result.session.refresh_token
            });
          }
          setSession(result.session);
          setIsAuthenticated(true);
          if (loadUserData) {
            await loadUserData(result.user.id, result.user.email, { full_name: fullName.trim() });
          }
          showToast('Diagnostic Center registered! Account awaits administrator verification.', 'success', 5000);
          navigate('/diagnostic-center/dashboard');
          return;
        }

        setConfirmationPending(true);
        showToast('Diagnostic Center registration received! Verify your email while awaiting approval.', 'info', 5000);
      } catch (err) {
        const msg = err?.message || 'Diagnostic center registration failed.';
        setErrorMessage(msg);
        showToast('Please review the registration error below.', 'error');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Patient Registration (existing workflow preserved intact)
    const heightNum = Number(height);
    if (!heightNum || heightNum < 30 || heightNum > 260) {
      showToast('Height must be between 30 cm and 260 cm.', 'warning');
      return;
    }

    const weightNum = Number(weight);
    if (!weightNum || weightNum < 2 || weightNum > 400) {
      showToast('Weight must be between 2 kg and 400 kg.', 'warning');
      return;
    }

    setIsSubmitting(true);

    try {
      const authData = await authService.signUp({
        email: email.trim(),
        password,
        fullName: fullName.trim(),
        metadata: {
          blood_group: bloodGroup || null,
          height_cm: heightNum,
          weight_kg: weightNum,
          phone: phone.trim() || null,
          address: address.trim() || null,
          username: email.trim().split('@')[0]
        }
      });

      if (authData.user) {
        try {
          await profileService.updateProfile(authData.user.id, {
            full_name: fullName.trim(),
            blood_group: bloodGroup,
            height_cm: heightNum,
            weight_kg: weightNum,
            phone: phone.trim(),
            address: address.trim(),
            username: email.split('@')[0]
          });
        } catch (profileErr) {
          if (import.meta.env.DEV) {
            console.warn('Initial profile sync note:', profileErr.message);
          }
        }
      }

      setRegisteredRole('patient');

      if (authData.session) {
        setSession(authData.session);
        setIsAuthenticated(true);
        if (loadUserData) {
          await loadUserData(authData.user.id, authData.user.email, { full_name: fullName.trim() });
        }
        showToast(`Welcome to LabReportHub, ${fullName.trim()}! Your vault is ready.`, 'success');
        navigate('/dashboard');
        return;
      }

      setConfirmationPending(true);
      showToast('Account registered! Confirmation email sent.', 'info', 5000);
    } catch (err) {
      setErrorMessage(err.message || 'Registration failed. Please check your credentials.');
      showToast(err.message || 'Registration error', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isDoctor = accountRole === 'doctor';
  const isDiagnosticCenter = accountRole === 'diagnostic_center';

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: 'var(--warm-white)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
        boxSizing: 'border-box'
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
        className="card auth-split-card"
        style={{ maxWidth: '1120px', width: '100%' }}
      >
        {/* Left Side Brand Panel */}
        <div className="auth-brand-panel">
          <div>
            <div style={{ marginBottom: '32px' }}>
              <BrandLogo size="large" theme="dark" to="/" />
            </div>

            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '4px 10px',
                backgroundColor: 'rgba(212, 106, 31, 0.15)',
                borderRadius: 'var(--radius-full)',
                border: '1px solid rgba(212, 106, 31, 0.35)',
                marginBottom: '16px'
              }}
            >
              <ShieldCheck size={14} color="var(--orange)" />
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#F6E5D5', letterSpacing: '0.03em' }}>
                {isDoctor
                  ? 'VERIFIED CLINICIAN PORTAL'
                  : isDiagnosticCenter
                    ? 'ACCREDITED DIAGNOSTIC CENTER'
                    : 'PATIENT-OWNED RECORDS'}
              </span>
            </div>

            <h2
              style={{
                fontSize: '24px',
                fontWeight: 800,
                color: '#FFFFFF',
                lineHeight: 1.25,
                letterSpacing: '-0.02em',
                marginBottom: '14px'
              }}
            >
              {isDoctor ? (
                <>
                  Collaborate securely with <br />
                  consenting patients.
                </>
              ) : isDiagnosticCenter ? (
                <>
                  Manage referrals, billing, <br />
                  and verified lab delivery.
                </>
              ) : (
                <>
                  Start managing your <br />
                  medical reports today.
                </>
              )}
            </h2>

            <p style={{ fontSize: '13.5px', color: '#B3B3B3', lineHeight: 1.55 }}>
              {isDoctor
                ? 'Apply for a verified LabReportHub Doctor account to review patient-authorized records, issue structured test referrals, upload prescriptions, and track submitted results.'
                : isDiagnosticCenter
                  ? 'Register your diagnostic center or clinical laboratory to receive physician test referrals, collect tracked installment or full payments, and publish verified reports directly to patients.'
                  : 'Create your personal account to organize laboratory reports, track vital blood markers over time, maintain immunization logs, and share records securely with clinicians.'}
            </p>

            <div style={{ marginTop: '28px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {(isDoctor
                ? [
                  'Administrator license verification before clinical access',
                  'Explicit patient consent & instant revocation enforced',
                  'Structured test referrals & prescription management'
                ]
                : isDiagnosticCenter
                  ? [
                    'Receive verified doctor referrals & walk-in test orders',
                    'Automated payment ledger with strict paid-before-report lock',
                    'Direct report delivery to patient & referring doctor charts'
                  ]
                  : [
                    'Secure cloud storage isolated to your user ID',
                    'Row-level security protecting every document',
                    'Strict non-diagnostic boundaries'
                  ]
              ).map((bullet, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <CheckCircle2 size={16} color="var(--orange)" />
                  <span style={{ fontSize: '12.5px', color: '#ECEAE5' }}>{bullet}</span>
                </div>
              ))}
            </div>
          </div>

          <div
            style={{
              padding: '12px 14px',
              backgroundColor: '#1E1E1E',
              borderRadius: 'var(--radius-md)',
              border: '1px solid #2B2B2B',
              marginTop: '24px'
            }}
          >
            <div style={{ fontSize: '11px', color: '#9E9E9E', lineHeight: 1.45 }}>
              <strong>Safety Boundary:</strong> LabReportHub is a record-management platform. It does not generate automated medical diagnoses. {isDoctor ? 'License numbers are kept confidential for verification only.' : isDiagnosticCenter ? 'Facility registration & accreditation details are reviewed prior to clinical operations.' : 'Always consult a licensed physician.'}
            </div>
          </div>
        </div>

        {/* Right Side Registration Form */}
        <div
          className="auth-form-panel"
          style={{ overflowY: 'auto', maxHeight: '92vh', justifyContent: 'flex-start' }}
        >
          <div style={{ marginBottom: '16px' }} className="auth-mobile-logo">
            <BrandLogo size="medium" to="/" />
          </div>

          {/* Account Role Toggle */}
          <div
            role="tablist"
            aria-label="Account role selection"
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gap: '6px',
              padding: '4px',
              backgroundColor: 'var(--cream)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--cream-border)',
              marginBottom: '20px'
            }}
          >
            <button
              type="button"
              role="tab"
              aria-selected={accountRole === 'patient'}
              onClick={() => {
                setAccountRole('patient');
                setErrorMessage(null);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '9px 8px',
                minHeight: '44px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: accountRole === 'patient' ? 'var(--white)' : 'transparent',
                color: accountRole === 'patient' ? 'var(--black)' : 'var(--graphite)',
                fontWeight: accountRole === 'patient' ? 700 : 600,
                fontSize: '12.5px',
                cursor: 'pointer',
                boxShadow: accountRole === 'patient' ? 'var(--shadow-sm)' : 'none'
              }}
            >
              <User size={14} color={accountRole === 'patient' ? 'var(--orange)' : 'currentColor'} />
              <span>Patient</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isDoctor}
              onClick={() => {
                setAccountRole('doctor');
                setErrorMessage(null);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '9px 8px',
                minHeight: '44px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: isDoctor ? 'var(--white)' : 'transparent',
                color: isDoctor ? 'var(--black)' : 'var(--graphite)',
                fontWeight: isDoctor ? 700 : 600,
                fontSize: '12.5px',
                cursor: 'pointer',
                boxShadow: isDoctor ? 'var(--shadow-sm)' : 'none'
              }}
            >
              <Stethoscope size={14} color={isDoctor ? 'var(--orange)' : 'currentColor'} />
              <span>Doctor</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={isDiagnosticCenter}
              onClick={() => {
                setAccountRole('diagnostic_center');
                setErrorMessage(null);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '9px 8px',
                minHeight: '44px',
                borderRadius: '6px',
                border: 'none',
                backgroundColor: isDiagnosticCenter ? 'var(--white)' : 'transparent',
                color: isDiagnosticCenter ? 'var(--black)' : 'var(--graphite)',
                fontWeight: isDiagnosticCenter ? 700 : 600,
                fontSize: '12.5px',
                cursor: 'pointer',
                boxShadow: isDiagnosticCenter ? 'var(--shadow-sm)' : 'none'
              }}
            >
              <FlaskConical size={14} color={isDiagnosticCenter ? 'var(--orange)' : 'currentColor'} />
              <span>Diagnostic Center</span>
            </button>
          </div>

          <div style={{ marginBottom: '18px' }}>
            <h1
              style={{
                fontSize: '23px',
                fontWeight: 800,
                color: 'var(--black)',
                letterSpacing: '-0.025em',
                margin: 0
              }}
            >
              {isDoctor
                ? 'Apply for Doctor Account'
                : isDiagnosticCenter
                  ? 'Register Diagnostic Center'
                  : 'Create Patient Account'}
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px' }}>
              {isDoctor
                ? 'Submit your medical credentials for verification. Patient features unlock once approved.'
                : isDiagnosticCenter
                  ? 'Register your diagnostic laboratory profile for administrator verification to receive referrals and publish results.'
                  : 'Fill in your details to establish your encrypted health repository.'}
            </p>
          </div>

          {!isSupabaseConfigured && (
            <div
              style={{
                padding: '12px 14px',
                backgroundColor: 'var(--yellow-soft)',
                border: '1px solid var(--yellow-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--yellow-dark)',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                marginBottom: '18px',
                lineHeight: 1.45
              }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>Backend Setup Pending:</strong> Supabase cloud authentication credentials are not yet configured. Connect credentials to create and authenticate live accounts.
              </div>
            </div>
          )}

          <AnimatePresence>
            {errorMessage && (
              <motion.div
                initial={{ opacity: 0, y: -6, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -6, height: 0 }}
                transition={{ duration: 0.2 }}
                style={{
                  padding: '12px 14px',
                  backgroundColor: '#FDECE8',
                  border: '1px solid #E8B4A6',
                  borderRadius: 'var(--radius-md)',
                  color: '#8A2A1A',
                  fontSize: '12.5px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '18px'
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0 }} />
                <span>{errorMessage}</span>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {confirmationPending && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                style={{
                  padding: '16px',
                  backgroundColor: 'var(--cream-light)',
                  border: '1px solid var(--orange)',
                  borderRadius: 'var(--radius-md)',
                  marginBottom: '20px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <Mail size={18} color="var(--orange)" />
                  <span style={{ fontWeight: 700, fontSize: '13.5px', color: 'var(--dark-black)' }}>
                    {registeredRole === 'doctor' || registeredRole === 'diagnostic_center'
                      ? 'Email Confirmation & Verification Pending'
                      : 'Email Confirmation Sent'}
                  </span>
                </div>
                <p style={{ fontSize: '12.5px', color: 'var(--graphite)', lineHeight: 1.5, margin: '0 0 12px 0' }}>
                  A confirmation link has been sent to <strong>{email}</strong>. Please verify your email and sign in.
                  {registeredRole === 'doctor' && ' Your doctor account will enter pending_verification until approved by an administrator.'}
                  {registeredRole === 'diagnostic_center' && ' Your diagnostic center account will remain pending_verification until approved by an administrator.'}
                </p>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleResendConfirmation}
                    disabled={isResending}
                    className="btn btn-secondary btn-sm"
                    style={{ gap: '6px', fontSize: '12px' }}
                  >
                    <RefreshCw size={13} className={isResending ? 'spin' : ''} />
                    <span>{isResending ? 'Resending...' : 'Resend Email'}</span>
                  </button>
                  <Link to="/login" className="btn btn-brand btn-sm" style={{ fontSize: '12px' }}>
                    Go to Login
                  </Link>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <form onSubmit={handleSubmit}>
            {/* Step 1: Account Credentials */}
            <div style={{ marginBottom: '18px' }}>
              <div
                style={{
                  fontSize: '13.5px',
                  fontWeight: 700,
                  color: 'var(--black)',
                  marginBottom: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                <Lock size={15} color="var(--orange)" />
                <span>Account Credentials</span>
              </div>

              <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                <div className="input-group" style={{ marginBottom: '12px' }}>
                  <label className="input-label" htmlFor="full-name">
                    {isDiagnosticCenter ? 'Diagnostic Center Name *' : 'Full Name *'}
                  </label>
                  <input
                    id="full-name"
                    name="fullName"
                    type="text"
                    autoComplete="name"
                    required
                    placeholder={
                      isDoctor
                        ? 'e.g. Dr. Clara Adams'
                        : isDiagnosticCenter
                          ? 'e.g. Apex Clinical Diagnostics'
                          : 'e.g. Jane Doe'
                    }
                    className="input-field form-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </div>

                <div className="input-group" style={{ marginBottom: '12px' }}>
                  <label className="input-label" htmlFor="signup-email">Email Address *</label>
                  <input
                    id="signup-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="name@example.com"
                    className="input-field form-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                <div className="input-group" style={{ marginBottom: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label className="input-label" htmlFor="signup-password">Password *</label>
                    {password && (
                      <span style={{ fontSize: '11px', fontWeight: 700, color: passwordStrength.color }}>
                        {passwordStrength.label}
                      </span>
                    )}
                  </div>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="signup-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      placeholder="At least 6 characters"
                      className="input-field form-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{ paddingRight: '38px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label="Toggle password visibility"
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--text-muted)',
                        padding: '4px'
                      }}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                  {password && (
                    <div style={{ height: '3px', width: '100%', backgroundColor: '#EFECE6', borderRadius: '2px', marginTop: '6px', overflow: 'hidden' }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${passwordStrength.percent}%`, backgroundColor: passwordStrength.color }}
                        transition={{ duration: 0.25 }}
                        style={{ height: '100%', borderRadius: '2px' }}
                      />
                    </div>
                  )}
                </div>

                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label" htmlFor="confirm-password">Confirm Password *</label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="confirm-password"
                      name="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      placeholder="Re-enter password"
                      className="input-field form-input"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      style={{ paddingRight: '38px' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      aria-label="Toggle password visibility"
                      style={{
                        position: 'absolute',
                        right: '10px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        color: 'var(--text-muted)',
                        padding: '4px'
                      }}
                    >
                      {showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {isDoctor ? (
              /* Doctor Professional Information */
              <div style={{ marginBottom: '18px', borderTop: '1px solid var(--cream-border)', paddingTop: '16px' }}>
                <div
                  style={{
                    fontSize: '13.5px',
                    fontWeight: 700,
                    color: 'var(--black)',
                    marginBottom: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <Building2 size={15} color="var(--orange)" />
                  <span>Medical Practitioner Credentials</span>
                </div>

                <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="doc-title">Professional Title *</label>
                    <select
                      id="doc-title"
                      className="select-field form-select"
                      value={professionalTitle}
                      onChange={(e) => setProfessionalTitle(e.target.value)}
                    >
                      {titleOptions.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>

                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="doc-spec">Medical Specialization *</label>
                    <input
                      id="doc-spec"
                      type="text"
                      required
                      placeholder="e.g. Internal Medicine, Cardiology"
                      className="input-field form-input"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="doc-license">
                      <span>Medical License / Reg. Number *</span>
                    </label>
                    <input
                      id="doc-license"
                      type="text"
                      required
                      placeholder="Private; verified by admin only"
                      className="input-field form-input"
                      value={licenseNumber}
                      onChange={(e) => setLicenseNumber(e.target.value)}
                    />
                  </div>

                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="doc-country">Country of Practice *</label>
                    <input
                      id="doc-country"
                      type="text"
                      required
                      placeholder="e.g. Bangladesh, United States"
                      className="input-field form-input"
                      value={countryOfPractice}
                      onChange={(e) => setCountryOfPractice(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="doc-institution">Hospital / Clinic (Optional)</label>
                    <input
                      id="doc-institution"
                      type="text"
                      placeholder="e.g. Evercare Hospital"
                      className="input-field form-input"
                      value={institution}
                      onChange={(e) => setInstitution(e.target.value)}
                    />
                  </div>

                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="doc-contact">Professional Contact *</label>
                    <input
                      id="doc-contact"
                      type="text"
                      required
                      placeholder="Clinic phone or work contact"
                      className="input-field form-input"
                      value={professionalContact}
                      onChange={(e) => setProfessionalContact(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor="doc-photo">Profile Photograph (Optional)</label>
                    <label
                      htmlFor="doc-photo"
                      className="btn btn-secondary btn-sm"
                      style={{ justifyContent: 'flex-start', gap: '8px', minHeight: '42px', cursor: 'pointer' }}
                    >
                      <Camera size={15} />
                      <span>{avatarPayload ? avatarPayload.avatarFileName : 'Select JPG / PNG (<= 2 MB)'}</span>
                    </label>
                    <input
                      id="doc-photo"
                      type="file"
                      accept="image/jpeg,image/png,.jpg,.jpeg,.png"
                      onChange={handleAvatarChange}
                      style={{ display: 'none' }}
                    />
                    {avatarPreview && (
                      <img
                        src={avatarPreview}
                        alt="Doctor preview"
                        style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', marginTop: '8px', border: '1px solid var(--cream-border)' }}
                      />
                    )}
                  </div>

                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor="doc-bio">Practice Summary (Optional)</label>
                    <input
                      id="doc-bio"
                      type="text"
                      placeholder="Short clinical focus note"
                      className="input-field form-input"
                      value={doctorBio}
                      onChange={(e) => setDoctorBio(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            ) : isDiagnosticCenter ? (
              /* Diagnostic Center Facility Details */
              <div style={{ marginBottom: '18px', borderTop: '1px solid var(--cream-border)', paddingTop: '16px' }}>
                <div
                  style={{
                    fontSize: '13.5px',
                    fontWeight: 700,
                    color: 'var(--black)',
                    marginBottom: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <FlaskConical size={15} color="var(--orange)" />
                  <span>Diagnostic Facility & Verification Details</span>
                </div>

                <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="center-reg-num">Facility Registration / License No. *</label>
                    <input
                      id="center-reg-num"
                      type="text"
                      required
                      placeholder="e.g. LAB-REG-2026-4412"
                      className="input-field form-input"
                      value={centerRegistrationNumber}
                      onChange={(e) => setCenterRegistrationNumber(e.target.value)}
                    />
                  </div>

                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="center-phone">Facility Contact Phone *</label>
                    <input
                      id="center-phone"
                      type="tel"
                      required
                      placeholder="+880 1711-000000"
                      className="input-field form-input"
                      value={centerPhone}
                      onChange={(e) => setCenterPhone(e.target.value)}
                    />
                  </div>
                </div>

                <div className="input-group" style={{ marginBottom: '12px' }}>
                  <label className="input-label" htmlFor="center-address">Street Address *</label>
                  <input
                    id="center-address"
                    type="text"
                    required
                    placeholder="House, Road, Diagnostic Block"
                    className="input-field form-input"
                    value={centerAddress}
                    onChange={(e) => setCenterAddress(e.target.value)}
                  />
                </div>

                <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="center-city">City</label>
                    <input
                      id="center-city"
                      type="text"
                      placeholder="e.g. Dhaka"
                      className="input-field form-input"
                      value={centerCity}
                      onChange={(e) => setCenterCity(e.target.value)}
                    />
                  </div>

                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="center-country">Country *</label>
                    <input
                      id="center-country"
                      type="text"
                      required
                      placeholder="e.g. Bangladesh"
                      className="input-field form-input"
                      value={centerCountry}
                      onChange={(e) => setCenterCountry(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="center-hours">Operating Hours</label>
                    <input
                      id="center-hours"
                      type="text"
                      placeholder="e.g. Daily 08:00 AM - 10:00 PM"
                      className="input-field form-input"
                      value={centerHours}
                      onChange={(e) => setCenterHours(e.target.value)}
                    />
                  </div>

                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="center-accreditation">Accreditation (Optional)</label>
                    <input
                      id="center-accreditation"
                      type="text"
                      placeholder="e.g. ISO 15189 / CAP"
                      className="input-field form-input"
                      value={centerAccreditation}
                      onChange={(e) => setCenterAccreditation(e.target.value)}
                    />
                  </div>
                </div>

                <div className="input-group" style={{ marginBottom: 0 }}>
                  <label className="input-label" htmlFor="center-desc">Capabilities & Services Overview (Optional)</label>
                  <input
                    id="center-desc"
                    type="text"
                    placeholder="Hematology, Biochemistry, Ultrasound, Digital X-Ray..."
                    className="input-field form-input"
                    value={centerDescription}
                    onChange={(e) => setCenterDescription(e.target.value)}
                  />
                </div>
              </div>
            ) : (
              /* Patient Vitals (existing workflow preserved intact) */
              <div style={{ marginBottom: '18px', borderTop: '1px solid var(--cream-border)', paddingTop: '16px' }}>
                <div
                  style={{
                    fontSize: '13.5px',
                    fontWeight: 700,
                    color: 'var(--black)',
                    marginBottom: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <HeartPulse size={15} color="var(--orange)" />
                  <span>Patient Vitals (Optional)</span>
                </div>

                <div className="grid-3-col-responsive" style={{ gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="blood-group">Blood Group</label>
                    <select
                      id="blood-group"
                      className="select-field form-select"
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                    >
                      {bloodGroupOptions.map(bg => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>

                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="height-cm">Height (cm)</label>
                    <input
                      id="height-cm"
                      type="number"
                      min="30"
                      max="260"
                      placeholder="165"
                      className="input-field form-input"
                      value={height}
                      onChange={(e) => setHeight(e.target.value)}
                    />
                  </div>

                  <div className="input-group" style={{ marginBottom: '12px' }}>
                    <label className="input-label" htmlFor="weight-kg">Weight (kg)</label>
                    <input
                      id="weight-kg"
                      type="number"
                      min="2"
                      max="400"
                      placeholder="60"
                      className="input-field form-input"
                      value={weight}
                      onChange={(e) => setWeight(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid-2-col-responsive" style={{ gap: '12px' }}>
                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor="phone-num">Phone Number</label>
                    <input
                      id="phone-num"
                      type="tel"
                      placeholder="+1 555-0100"
                      className="input-field form-input"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>

                  <div className="input-group" style={{ marginBottom: 0 }}>
                    <label className="input-label" htmlFor="address-txt">City / Region</label>
                    <input
                      id="address-txt"
                      type="text"
                      placeholder="City, Country"
                      className="input-field form-input"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Terms & Disclaimers */}
            <div style={{ marginBottom: '20px', borderTop: '1px solid var(--cream-border)', paddingTop: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                <input
                  type="checkbox"
                  id="agree-terms"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  style={{ width: '17px', height: '17px', accentColor: 'var(--orange)', cursor: 'pointer', marginTop: '2px' }}
                />
                <label htmlFor="agree-terms" style={{ fontSize: '12px', color: 'var(--graphite)', cursor: 'pointer', lineHeight: 1.5 }}>
                  I acknowledge that <strong>LabReportHub is an organizational record tool and not a medical diagnostic service</strong>. {isDoctor && 'I confirm my medical registration details are accurate and understand my account requires administrator approval.'}{isDiagnosticCenter && 'I confirm this diagnostic facility registration is accurate and understand clinical operations require administrator approval and full-payment verification before report release.'} I agree to the{' '}
                  <button
                    type="button"
                    onClick={() => setShowTermsModal(true)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      fontSize: '12px',
                      fontFamily: 'inherit',
                      color: 'var(--orange)',
                      textDecoration: 'underline',
                      cursor: 'pointer'
                    }}
                  >
                    Terms of Use and Privacy Policy
                  </button>.
                </label>
              </div>
            </div>

            {/* Submit */}
            <motion.button
              type="submit"
              disabled={isSubmitting}
              whileHover={isSubmitting ? {} : { y: -1.5 }}
              whileTap={isSubmitting ? {} : { scale: 0.98 }}
              className="btn btn-brand btn-lg"
              style={{ width: '100%', gap: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              {isSubmitting ? (
                <>
                  <LoadingSpinner size="sm" color="#FFFFFF" trackColor="rgba(255, 255, 255, 0.25)" />
                  <span>
                    {isDoctor
                      ? 'Submitting Doctor Application...'
                      : isDiagnosticCenter
                        ? 'Submitting Facility Registration...'
                        : 'Creating Vault Account...'}
                  </span>
                </>
              ) : (
                <>
                  <span>
                    {isDoctor
                      ? 'Submit Doctor Application'
                      : isDiagnosticCenter
                        ? 'Submit Center Registration'
                        : 'Complete Registration'}
                  </span>
                  <ArrowRight size={16} />
                </>
              )}
            </motion.button>
          </form>

          <div style={{ textAlign: 'center', marginTop: '20px' }}>
            <span style={{ fontSize: '13px', color: 'var(--dark-muted)' }}>
              Already registered?{' '}
            </span>
            <Link to="/login" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--orange)' }}>
              Sign In
            </Link>
          </div>
        </div>
      </motion.div>

      <Modal
        isOpen={showTermsModal}
        onClose={() => setShowTermsModal(false)}
        title="Terms of Use & Privacy Policy"
        maxWidth="540px"
        secondaryText="Close"
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          <p style={{ margin: 0 }}>
            <strong>1. Non-Diagnostic Organizational Platform:</strong> LabReportHub stores, organizes, and displays laboratory reports, vaccine logs, and clinician referrals for reference. It does not generate automated diagnoses or clinical orders.
          </p>
          <p style={{ margin: 0 }}>
            <strong>2. Data Isolation & Consent:</strong> Uploaded files are stored in private, access-controlled storage. Doctors can view patient records only while an active mutual connection exists, and diagnostic reports remain locked until payment is settled.
          </p>
          <p style={{ margin: 0 }}>
            <strong>3. Account Verification:</strong> Doctor and Diagnostic Center accounts require administrator review prior to clinical portal access.
          </p>
        </div>
      </Modal>
    </div>
  );
}
