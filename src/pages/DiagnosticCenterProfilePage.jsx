import React, { useState, useEffect } from 'react';
import { Building2, Save, CheckCircle2, Copy } from 'lucide-react';
import { useApp } from '../context/AppContext';
import diagnosticCenterService from '../services/diagnosticCenterService';
import StatusBadge from '../components/StatusBadge';
import LoadingSpinner from '../components/animations/LoadingSpinner';

export default function DiagnosticCenterProfilePage() {
  const { diagnosticCenterProfile, setDiagnosticCenterProfile, refreshCareData, showToast } = useApp();

  const [centerName, setCenterName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [country, setCountry] = useState('');
  const [phone, setPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [operatingHours, setOperatingHours] = useState('');
  const [accreditation, setAccreditation] = useState('');
  const [description, setDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!diagnosticCenterProfile) return;
    setCenterName(diagnosticCenterProfile.center_name || '');
    setAddress(diagnosticCenterProfile.address || '');
    setCity(diagnosticCenterProfile.city || '');
    setCountry(diagnosticCenterProfile.country || '');
    setPhone(diagnosticCenterProfile.phone || '');
    setContactEmail(diagnosticCenterProfile.contact_email || '');
    setOperatingHours(diagnosticCenterProfile.operating_hours || '');
    setAccreditation(diagnosticCenterProfile.accreditation || '');
    setDescription(diagnosticCenterProfile.description || '');
  }, [diagnosticCenterProfile]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!centerName.trim() || !address.trim() || !country.trim() || !phone.trim()) {
      showToast('Center name, address, country, and phone are required.', 'warning');
      return;
    }

    setIsSaving(true);
    try {
      const res = await diagnosticCenterService.updateProfile({
        centerName: centerName.trim(),
        address: address.trim(),
        city: city.trim(),
        country: country.trim(),
        phone: phone.trim(),
        contactEmail: contactEmail.trim(),
        operatingHours: operatingHours.trim(),
        accreditation: accreditation.trim(),
        description: description.trim()
      });
      setDiagnosticCenterProfile(res.centerProfile);
      await refreshCareData();
      showToast('Diagnostic center profile updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update profile.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '820px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '20px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Diagnostic Center Profile
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Maintain your accredited laboratory details shown to referring physicians and patients.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <StatusBadge status={diagnosticCenterProfile?.verification_status || 'pending_verification'} />
          {diagnosticCenterProfile?.center_code && (
            <button
              type="button"
              onClick={() =>
                navigator.clipboard
                  ?.writeText(diagnosticCenterProfile.center_code)
                  .then(() => showToast('Center code copied.', 'success'))
                  .catch(() => showToast(`Center code: ${diagnosticCenterProfile.center_code}`, 'info'))
              }
              className="badge badge-neutral"
              style={{ fontFamily: 'var(--font-mono)', cursor: 'pointer', gap: '5px', border: '1px solid var(--cream-border)' }}
            >
              <span>{diagnosticCenterProfile.center_code}</span>
              <Copy size={11} />
            </button>
          )}
        </div>
      </div>

      <form onSubmit={handleSave} className="card" style={{ padding: '22px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingBottom: '10px', borderBottom: '1px solid var(--cream-border)' }}>
          <Building2 size={18} color="var(--orange)" />
          <strong style={{ fontSize: '15px', color: 'var(--black)' }}>Facility Details</strong>
        </div>

        <div className="grid-2">
          <div>
            <label htmlFor="dc-prof-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Center Name *
            </label>
            <input
              id="dc-prof-name"
              type="text"
              required
              className="input"
              value={centerName}
              onChange={(e) => setCenterName(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="dc-prof-reg" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Registration / License Number (Locked)
            </label>
            <input
              id="dc-prof-reg"
              type="text"
              disabled
              className="input"
              value={diagnosticCenterProfile?.registration_number || 'Pending verification'}
            />
          </div>
        </div>

        <div>
          <label htmlFor="dc-prof-addr" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
            Street Address *
          </label>
          <input
            id="dc-prof-addr"
            type="text"
            required
            className="input"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>

        <div className="grid-2">
          <div>
            <label htmlFor="dc-prof-city" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              City
            </label>
            <input
              id="dc-prof-city"
              type="text"
              className="input"
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="dc-prof-country" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Country *
            </label>
            <input
              id="dc-prof-country"
              type="text"
              required
              className="input"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
            />
          </div>
        </div>

        <div className="grid-2">
          <div>
            <label htmlFor="dc-prof-phone" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Contact Phone *
            </label>
            <input
              id="dc-prof-phone"
              type="text"
              required
              className="input"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="dc-prof-email" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Public Contact Email
            </label>
            <input
              id="dc-prof-email"
              type="email"
              className="input"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
          </div>
        </div>

        <div className="grid-2">
          <div>
            <label htmlFor="dc-prof-hours" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Operating Hours
            </label>
            <input
              id="dc-prof-hours"
              type="text"
              className="input"
              placeholder="e.g., Sat-Thu 08:00 AM - 10:00 PM"
              value={operatingHours}
              onChange={(e) => setOperatingHours(e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="dc-prof-accr" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Accreditation / Certifications
            </label>
            <input
              id="dc-prof-accr"
              type="text"
              className="input"
              placeholder="e.g., ISO 15189 Accredited"
              value={accreditation}
              onChange={(e) => setAccreditation(e.target.value)}
            />
          </div>
        </div>

        <div>
          <label htmlFor="dc-prof-desc" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
            About Center / Services
          </label>
          <textarea
            id="dc-prof-desc"
            rows={3}
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
          <button type="submit" disabled={isSaving} className="btn btn-brand btn-sm" style={{ gap: '6px', minHeight: '42px' }}>
            {isSaving ? <LoadingSpinner size="xs" color="#fff" /> : <Save size={15} />}
            <span>{isSaving ? 'Saving...' : 'Save Center Profile'}</span>
          </button>
        </div>
      </form>

      {diagnosticCenterProfile?.verification_status === 'approved' && (
        <div className="card" style={{ padding: '14px 18px', backgroundColor: 'var(--green-pale)', border: '1px solid var(--green-border)', display: 'flex', alignItems: 'center', gap: '10px', fontSize: '13px', color: 'var(--green-dark)' }}>
          <CheckCircle2 size={18} />
          <span>Your center is verified and listed in the LabReportHub directory for doctor referrals and patient selection.</span>
        </div>
      )}
    </div>
  );
}
