import React, { useState, useEffect } from 'react';
import {
  User,
  Mail,
  Phone,
  MapPin,
  HeartPulse,
  Scale,
  Ruler,
  ShieldCheck,
  Calendar,
  Save,
  Edit2,
  CheckCircle2,
  Activity,
  Globe
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import LoadingSpinner from '../components/animations/LoadingSpinner';

const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function ProfilePage() {
  const { user, updateUserProfile, showToast } = useApp();

  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    address: user?.address || '',
    username: user?.username || '',
    bloodGroup: user?.bloodGroup || '',
    height: user?.height_cm ?? (user?.height ? parseFloat(user.height) : ''),
    weight: user?.weight_kg ?? (user?.weight ? parseFloat(user.weight) : ''),
    timezone: user?.timezone || 'UTC'
  });

  const handleCancel = () => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        address: user.address || '',
        username: user.username || '',
        bloodGroup: user.bloodGroup || '',
        height: user.height_cm ?? (user.height ? parseFloat(user.height) : ''),
        weight: user.weight_kg ?? (user.weight ? parseFloat(user.weight) : ''),
        timezone: user.timezone || 'UTC'
      });
    }
    setIsEditing(false);
  };

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        email: user.email || '',
        phone: user.phone || '',
        address: user.address || '',
        username: user.username || '',
        bloodGroup: user?.bloodGroup || '',
        height: user?.height_cm ?? (user?.height ? parseFloat(user.height) : ''),
        weight: user?.weight_kg ?? (user?.weight ? parseFloat(user.weight) : ''),
        timezone: user?.timezone || 'UTC'
      });
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();

    const hasHeight = formData.height !== '' && formData.height !== null && formData.height !== undefined;
    const heightNum = hasHeight ? Number(formData.height) : null;
    if (hasHeight && (!Number.isFinite(heightNum) || heightNum < 30 || heightNum > 260)) {
      showToast('Height must be a realistic number between 30 cm and 260 cm.', 'warning');
      return;
    }

    const hasWeight = formData.weight !== '' && formData.weight !== null && formData.weight !== undefined;
    const weightNum = hasWeight ? Number(formData.weight) : null;
    if (hasWeight && (!Number.isFinite(weightNum) || weightNum < 2 || weightNum > 400)) {
      showToast('Weight must be a realistic number between 2 kg and 400 kg.', 'warning');
      return;
    }

    if (formData.bloodGroup && !VALID_BLOOD_GROUPS.includes(formData.bloodGroup)) {
      showToast('Please select a valid blood group.', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      await updateUserProfile({
        name: formData.name.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        username: formData.username.trim(),
        bloodGroup: formData.bloodGroup || null,
        height_cm: heightNum,
        height: heightNum ? `${heightNum} cm` : '',
        weight_kg: weightNum,
        weight: weightNum ? `${weightNum} kg` : '',
        timezone: formData.timezone
      });
      setIsEditing(false);
    } catch (err) {
      // toast already shown in context
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '860px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Patient Profile & Vitals
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Manage personal health records, baseline physiological vitals, and contact details.
          </p>
        </div>

        {!isEditing ? (
          <button
            onClick={() => setIsEditing(true)}
            className="btn btn-secondary btn-sm"
            style={{ gap: '6px' }}
          >
            <Edit2 size={14} />
            <span>Edit Profile</span>
          </button>
        ) : (
          <button
            onClick={handleCancel}
            className="btn btn-ghost btn-sm"
          >
            Cancel Editing
          </button>
        )}
      </div>

      {/* Main Profile Identity Card */}
      <div className="card" style={{ padding: 'clamp(18px, 3.5vw, 32px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '22px', paddingBottom: '24px', borderBottom: '1px solid var(--cream-border)', flexWrap: 'wrap' }}>
          {/* Avatar Graphic */}
          <div
            style={{
              width: 76,
              height: 76,
              borderRadius: 'var(--radius-full)',
              backgroundColor: 'var(--charcoal)',
              color: 'var(--white)',
              border: '2px solid var(--cream-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '26px',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              flexShrink: 0
            }}
          >
            {user?.initials || 'PT'}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '22px', fontWeight: 800, color: 'var(--black)', margin: 0 }}>
                {user?.name || 'Patient'}
              </h2>
              <span className="badge badge-normal" style={{ fontSize: '11.5px', padding: '4px 10px' }}>
                <CheckCircle2 size={12} /> {user?.status || 'Verified Patient'}
              </span>
            </div>
            <div style={{ fontSize: '13px', color: 'var(--graphite)', display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <span>@{user?.username || 'patient'}</span>
              <span>•</span>
              <span>Account: {user?.email}</span>
              <span>•</span>
              <span className="badge badge-orange" style={{ fontSize: '11px', padding: '2px 8px' }}>
                Blood Group: {user?.bloodGroup || 'Not set'}
              </span>
            </div>
          </div>
        </div>

        {/* Profile Details Form */}
        <form onSubmit={handleSave} style={{ marginTop: '24px' }}>
          <div className="grid-2-col-responsive" style={{ gap: '16px' }}>
            
            {/* Full Name */}
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="prof-name">Full Name</label>
              <input
                id="prof-name"
                type="text"
                name="name"
                disabled={!isEditing}
                className="input-field"
                value={formData.name}
                onChange={handleChange}
                style={{ backgroundColor: !isEditing ? 'var(--cream)' : 'var(--white)' }}
                required
              />
            </div>

            {/* Email Address (Authenticated identifier - read-only) */}
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="prof-email">
                <span>Account Identifier (Email)</span>
                <span style={{ fontSize: '10.5px', color: 'var(--dark-muted)' }}>Managed by Supabase Auth</span>
              </label>
              <input
                id="prof-email"
                type="email"
                name="email"
                disabled
                className="input-field"
                value={formData.email}
                style={{ backgroundColor: 'var(--cream)', color: 'var(--dark-muted)' }}
              />
            </div>

            {/* Phone */}
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="prof-phone">Contact Phone</label>
              <input
                id="prof-phone"
                type="tel"
                name="phone"
                disabled={!isEditing}
                className="input-field"
                value={formData.phone}
                onChange={handleChange}
                style={{ backgroundColor: !isEditing ? 'var(--cream)' : 'var(--white)' }}
              />
            </div>

            {/* Address */}
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="prof-address">Residential Address</label>
              <input
                id="prof-address"
                type="text"
                name="address"
                disabled={!isEditing}
                className="input-field"
                value={formData.address}
                onChange={handleChange}
                style={{ backgroundColor: !isEditing ? 'var(--cream)' : 'var(--white)' }}
              />
            </div>

            {/* Blood Group */}
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="prof-blood">Blood Group</label>
              <select
                id="prof-blood"
                name="bloodGroup"
                disabled={!isEditing}
                className="select-field"
                value={formData.bloodGroup}
                onChange={handleChange}
                style={{ backgroundColor: !isEditing ? 'var(--cream)' : 'var(--white)' }}
              >
                <option value="">Not specified</option>
                {VALID_BLOOD_GROUPS.map(bg => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>

            {/* Height (cm) */}
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="prof-height">Height (Centimetres)</label>
              <input
                id="prof-height"
                type="number"
                name="height"
                min={30}
                max={260}
                step="any"
                disabled={!isEditing}
                className="input-field"
                value={formData.height}
                onChange={handleChange}
                style={{ backgroundColor: !isEditing ? 'var(--cream)' : 'var(--white)' }}
              />
            </div>

            {/* Weight (kg) */}
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="prof-weight">Weight (Kilograms)</label>
              <input
                id="prof-weight"
                type="number"
                name="weight"
                min={2}
                max={400}
                step="any"
                disabled={!isEditing}
                className="input-field"
                value={formData.weight}
                onChange={handleChange}
                style={{ backgroundColor: !isEditing ? 'var(--cream)' : 'var(--white)' }}
              />
            </div>

            {/* Timezone / Locale */}
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label className="input-label" htmlFor="prof-timezone">Timezone / Locale</label>
              <select
                id="prof-timezone"
                name="timezone"
                disabled={!isEditing}
                className="select-field"
                value={formData.timezone}
                onChange={handleChange}
                style={{ backgroundColor: !isEditing ? 'var(--cream)' : 'var(--white)' }}
              >
                <option value="UTC">UTC (Coordinated Universal Time)</option>
                <option value="Asia/Dhaka">Asia/Dhaka (GMT+6)</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
              </select>
            </div>

          </div>

          {isEditing && (
            <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={handleCancel}
                className="btn btn-secondary btn-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="btn btn-brand btn-sm"
                style={{ gap: '6px' }}
              >
                {isSaving ? (
                  <>
                    <LoadingSpinner size="xs" color="#fff" />
                    <span>Saving Changes...</span>
                  </>
                ) : (
                  <>
                    <Save size={14} />
                    <span>Save Profile Changes</span>
                  </>
                )}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
