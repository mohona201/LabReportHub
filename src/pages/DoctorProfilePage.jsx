import React, { useState, useEffect } from 'react';
import {
  Stethoscope,
  Copy,
  Upload,
  CheckCircle2,
  ShieldCheck,
  Building2,
  Globe,
  Phone
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import doctorService from '../services/doctorService';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import { formatDisplayDate } from '../utils/dateUtils';

export default function DoctorProfilePage() {
  const { user, doctorProfile, refreshCareData, showToast, isSupabaseConfigured } = useApp();

  const [form, setForm] = useState({
    fullName: '',
    professionalTitle: 'Dr.',
    specialization: '',
    countryOfPractice: '',
    institution: '',
    professionalContact: '',
    bio: ''
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  useEffect(() => {
    if (!doctorProfile) return;
    setForm({
      fullName: doctorProfile.full_name || '',
      professionalTitle: doctorProfile.professional_title || 'Dr.',
      specialization: doctorProfile.specialization || '',
      countryOfPractice: doctorProfile.country_of_practice || '',
      institution: doctorProfile.institution || '',
      professionalContact: doctorProfile.professional_contact || '',
      bio: doctorProfile.bio || ''
    });
  }, [doctorProfile]);

  const handleCopyCode = async () => {
    if (!doctorProfile?.doctor_code) return;
    try {
      await navigator.clipboard.writeText(doctorProfile.doctor_code);
      showToast(`Doctor code ${doctorProfile.doctor_code} copied.`, 'success');
    } catch {
      showToast(`Your doctor code is ${doctorProfile.doctor_code}`, 'info');
    }
  };

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;
    setIsUploadingPhoto(true);
    try {
      const storagePath = await doctorService.uploadAvatar(user.id, file);
      await doctorService.updateProfile({ avatarPath: storagePath });
      await refreshCareData();
      showToast('Profile photograph updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to upload profile photo.', 'error');
    } finally {
      setIsUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      showToast('Supabase backend configuration is required to save profile changes.', 'error');
      return;
    }

    if (
      !form.fullName.trim() ||
      !form.specialization.trim() ||
      !form.countryOfPractice.trim() ||
      !form.professionalContact.trim()
    ) {
      showToast('Full name, specialization, country of practice, and contact details are required.', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      await doctorService.updateProfile({
        fullName: form.fullName.trim(),
        professionalTitle: form.professionalTitle.trim(),
        specialization: form.specialization.trim(),
        countryOfPractice: form.countryOfPractice.trim(),
        institution: form.institution.trim(),
        professionalContact: form.professionalContact.trim(),
        bio: form.bio.trim()
      });
      await refreshCareData();
      showToast('Professional profile updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update profile.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '880px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div>
        <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
          Professional Practitioner Profile
        </h1>
        <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
          Manage your clinical bio and institutional details. Medical registration/license identifiers are stored securely and never shown publicly.
        </p>
      </div>

      {/* Verification & Code Banner */}
      <div className="card" style={{ padding: '22px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          {doctorProfile?.avatarUrl ? (
            <img
              src={doctorProfile.avatarUrl}
              alt={doctorProfile.full_name || 'Doctor'}
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '16px',
                objectFit: 'cover',
                border: '1px solid var(--cream-border)'
              }}
            />
          ) : (
            <div
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '16px',
                backgroundColor: 'var(--cream)',
                border: '1px solid var(--cream-border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)'
              }}
            >
              <Stethoscope size={26} />
            </div>
          )}

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
                {doctorProfile
                  ? `${doctorProfile.professional_title || 'Dr.'} ${doctorProfile.full_name}`
                  : user?.name || 'Practitioner'}
              </h2>
              <StatusBadge status={doctorProfile?.verification_status || 'pending_verification'} />
            </div>

            <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {doctorProfile?.verified_at && (
                <span>Verified {formatDisplayDate(doctorProfile.verified_at)}</span>
              )}
              {doctorProfile?.license_number && (
                <span>License (Private): ••••{String(doctorProfile.license_number).slice(-4)}</span>
              )}
            </div>

            {isSupabaseConfigured && (
              <div style={{ marginTop: '10px' }}>
                <label
                  htmlFor="doctor-avatar-upload"
                  className="btn btn-secondary btn-sm"
                  style={{ cursor: 'pointer', gap: '6px', display: 'inline-flex', alignItems: 'center' }}
                >
                  {isUploadingPhoto ? <LoadingSpinner size="sm" /> : <Upload size={13} />}
                  <span>{isUploadingPhoto ? 'Uploading...' : 'Update Profile Photo'}</span>
                </label>
                <input
                  id="doctor-avatar-upload"
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handlePhotoUpload}
                  style={{ display: 'none' }}
                />
              </div>
            )}
          </div>
        </div>

        {doctorProfile?.doctor_code && (
          <div
            style={{
              padding: '12px 14px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--warm-white)',
              border: '1px solid var(--cream-border)'
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase' }}>
              Doctor Identification Code
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
              <span style={{ fontFamily: 'monospace', fontSize: '16px', fontWeight: 800, color: 'var(--black)' }}>
                {doctorProfile.doctor_code}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="btn btn-secondary btn-sm"
                style={{ minHeight: '34px', padding: '4px 10px' }}
                aria-label="Copy doctor identification code"
              >
                <Copy size={13} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Edit Form */}
      <form onSubmit={handleSave} className="card" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--black)', margin: 0 }}>
          Practice &amp; Contact Information
        </h2>

        <div className="grid-2">
          <div>
            <label htmlFor="doc-prof-title" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Professional Title *
            </label>
            <input
              id="doc-prof-title"
              type="text"
              required
              className="input"
              value={form.professionalTitle}
              onChange={(e) => setForm({ ...form, professionalTitle: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="doc-full-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Full Name *
            </label>
            <input
              id="doc-full-name"
              type="text"
              required
              className="input"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="doc-spec" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              Medical Specialization *
            </label>
            <input
              id="doc-spec"
              type="text"
              required
              className="input"
              value={form.specialization}
              onChange={(e) => setForm({ ...form, specialization: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="doc-country" style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              <Globe size={12} /> Country of Practice *
            </label>
            <input
              id="doc-country"
              type="text"
              required
              className="input"
              value={form.countryOfPractice}
              onChange={(e) => setForm({ ...form, countryOfPractice: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="doc-institution" style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              <Building2 size={12} /> Hospital / Clinic / Institution
            </label>
            <input
              id="doc-institution"
              type="text"
              className="input"
              value={form.institution}
              onChange={(e) => setForm({ ...form, institution: e.target.value })}
            />
          </div>

          <div>
            <label htmlFor="doc-contact" style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
              <Phone size={12} /> Professional Contact *
            </label>
            <input
              id="doc-contact"
              type="text"
              required
              className="input"
              value={form.professionalContact}
              onChange={(e) => setForm({ ...form, professionalContact: e.target.value })}
            />
          </div>
        </div>

        <div>
          <label htmlFor="doc-bio" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '5px' }}>
            Clinical Bio / Practice Focus (Shown to Connected Patients)
          </label>
          <textarea
            id="doc-bio"
            rows={3}
            className="input"
            placeholder="Brief description of clinical expertise, consultation hours, or institutional department..."
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            style={{ minHeight: '84px', paddingTop: '8px' }}
          />
        </div>

        <div
          style={{
            padding: '12px 14px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--warm-white)',
            border: '1px solid var(--cream-border)',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '12.5px',
            color: 'var(--text-secondary)'
          }}
        >
          <ShieldCheck size={15} style={{ color: '#1E6F38', flexShrink: 0 }} />
          <span>
            Medical registration numbers and verification status can only be modified by an authorized administrator.
          </span>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="submit"
            disabled={isSaving}
            className="btn btn-primary"
            style={{ minHeight: '44px', gap: '8px' }}
          >
            {isSaving ? <LoadingSpinner size="sm" /> : <CheckCircle2 size={16} />}
            <span>{isSaving ? 'Saving Changes...' : 'Save Profile Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
