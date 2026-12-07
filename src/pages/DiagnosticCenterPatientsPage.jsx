import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Users, Search, UserPlus, FlaskConical, Droplets } from 'lucide-react';
import { useApp } from '../context/AppContext';
import diagnosticCenterService from '../services/diagnosticCenterService';
import Modal from '../components/Modal';
import LoadingSpinner from '../components/animations/LoadingSpinner';
import SkeletonLoader from '../components/animations/SkeletonLoader';

const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export default function DiagnosticCenterPatientsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isSupabaseConfigured, showToast } = useApp();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [patients, setPatients] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  // Register New Patient Modal
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [bloodGroup, setBloodGroup] = useState('');
  const [notes, setNotes] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const loadPatients = useCallback(async (searchTerm = '') => {
    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const list = await diagnosticCenterService.searchPatients(searchTerm);
      setPatients(list || []);
    } catch (err) {
      showToast(err.message || 'Unable to load patients.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [isSupabaseConfigured, showToast]);

  useEffect(() => {
    const paramQ = searchParams.get('q') || '';
    setQuery(paramQ);
    loadPatients(paramQ);
  }, [searchParams, loadPatients]);

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (trimmed) {
      setSearchParams({ q: trimmed });
    } else if (searchParams.get('q')) {
      setSearchParams({});
    } else {
      loadPatients('');
    }
  };

  const handleCreatePatient = async (e) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) {
      showToast('Patient full name and email are required.', 'warning');
      return;
    }
    setIsCreating(true);
    try {
      const res = await diagnosticCenterService.createPatient({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        bloodGroup: bloodGroup || null,
        notes: notes.trim()
      });
      showToast(
        res.alreadyExisted
          ? `Linked existing patient "${res.patient.fullName}" to your center.`
          : `Created LabReportHub patient account for "${res.patient.fullName}".`,
        'success'
      );
      setIsAddOpen(false);
      setFullName('');
      setEmail('');
      setPhone('');
      setAddress('');
      setBloodGroup('');
      setNotes('');
      await loadPatients(query);
    } catch (err) {
      showToast(err.message || 'Failed to register patient.', 'error');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div style={{ maxWidth: '1040px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '18px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h1 style={{ fontSize: '26px', fontWeight: 800, color: 'var(--black)', letterSpacing: '-0.025em', margin: 0 }}>
            Diagnostic Center Patients
          </h1>
          <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
            Search existing LabReportHub patients or register walk-in patients to create diagnostic orders and publish reports to their vault.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddOpen(true)}
          className="btn btn-brand btn-sm"
          style={{ minHeight: '42px', gap: '6px' }}
        >
          <UserPlus size={15} />
          <span>Register New Patient</span>
        </button>
      </div>

      {/* Database Patient Search */}
      <form onSubmit={handleSearch} className="card" style={{ padding: '14px 16px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
          <Search size={16} color="var(--muted-gray)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
          <input
            type="text"
            className="input"
            placeholder="Search database patients by name, username, phone, or exact email..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ paddingLeft: '36px' }}
          />
        </div>
        <button type="submit" className="btn btn-primary btn-sm" style={{ minHeight: '42px' }}>
          Search Database
        </button>
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              if (searchParams.get('q')) {
                setSearchParams({});
              } else {
                loadPatients('');
              }
            }}
            className="btn btn-secondary btn-sm"
            style={{ minHeight: '42px' }}
          >
            Reset
          </button>
        )}
      </form>

      {/* Results List */}
      <div className="card" style={{ padding: '20px' }}>
        {isLoading ? (
          <SkeletonLoader type="list" count={4} />
        ) : patients.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {patients.map(pat => (
              <div
                key={pat.id}
                style={{
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--cream-border)',
                  backgroundColor: 'var(--warm-white)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px'
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 800, fontSize: '15.5px', color: 'var(--black)' }}>{pat.fullName}</span>
                    {pat.bloodGroup && (
                      <span className="badge badge-orange" style={{ fontSize: '11px', gap: '4px' }}>
                        <Droplets size={11} />
                        {pat.bloodGroup}
                      </span>
                    )}
                    <span className={`badge ${pat.isLinkedToCenter ? 'badge-normal' : 'badge-neutral'}`} style={{ fontSize: '11px' }}>
                      {pat.isLinkedToCenter ? 'Center Patient' : 'Database Match'}
                    </span>
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--text-secondary)', marginTop: '4px' }}>
                    Username: @{pat.username || 'patient'}
                    {pat.phone ? ` • Phone: ${pat.phone}` : ''}
                    {pat.stats ? ` • Orders: ${pat.stats.orderCount} • Outstanding Due: ${pat.stats.totalDue.toFixed(2)}` : ''}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/diagnostic-center/orders?patientId=${encodeURIComponent(pat.id)}`)}
                  className="btn btn-primary btn-sm"
                  style={{ gap: '6px', minHeight: '40px' }}
                >
                  <FlaskConical size={14} />
                  <span>Add Test Order</span>
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-muted)' }}>
            <Users size={32} style={{ margin: '0 auto 10px auto' }} />
            <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--black)', marginBottom: '4px' }}>
              No matching patients found
            </div>
            <p style={{ fontSize: '13px', maxWidth: '420px', margin: '0 auto' }}>
              Search by full name or exact email address, or click &quot;Register New Patient&quot; to create a new LabReportHub patient profile.
            </p>
          </div>
        )}
      </div>

      {/* Register Patient Modal */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Register Walk-In Patient"
        maxWidth="520px"
      >
        <form onSubmit={handleCreatePatient} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="grid-2">
            <div>
              <label htmlFor="dc-pat-name" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Full Name *
              </label>
              <input
                id="dc-pat-name"
                type="text"
                required
                className="input"
                placeholder="Patient full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="dc-pat-email" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Email Address *
              </label>
              <input
                id="dc-pat-email"
                type="email"
                required
                className="input"
                placeholder="patient@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="grid-2">
            <div>
              <label htmlFor="dc-pat-phone" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Phone Number
              </label>
              <input
                id="dc-pat-phone"
                type="text"
                className="input"
                placeholder="Contact phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="dc-pat-blood" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
                Blood Group
              </label>
              <select
                id="dc-pat-blood"
                className="input"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value)}
              >
                <option value="">Unspecified</option>
                {BLOOD_GROUPS.filter(Boolean).map(bg => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="dc-pat-addr" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Address
            </label>
            <input
              id="dc-pat-addr"
              type="text"
              className="input"
              placeholder="City, street address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          </div>

          <div>
            <label htmlFor="dc-pat-notes" style={{ display: 'block', fontSize: '12px', fontWeight: 600, marginBottom: '4px' }}>
              Center Intake Notes (Optional)
            </label>
            <input
              id="dc-pat-notes"
              type="text"
              className="input"
              placeholder="Optional administrative intake note"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '6px' }}>
            <button type="button" onClick={() => setIsAddOpen(false)} className="btn btn-secondary btn-sm">
              Cancel
            </button>
            <button type="submit" disabled={isCreating} className="btn btn-brand btn-sm" style={{ gap: '6px', minHeight: '42px' }}>
              {isCreating ? <LoadingSpinner size="xs" color="#fff" /> : <UserPlus size={14} />}
              <span>{isCreating ? 'Registering...' : 'Create / Link Patient'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
