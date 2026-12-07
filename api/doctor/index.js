import { getPublicAuthClient, getServiceRoleClient } from '../_lib/supabaseServer.js';
import {
  ApiError,
  generateDoctorCode,
  isValidUuid,
  requireActiveConnection,
  requireApprovedDoctor,
  requireAuthenticatedUser,
  sanitizeDiagnosticCenterPublicInfo,
  sanitizeDoctorPublicInfo,
  sendJsonError,
  signStoragePath,
  writeAuditLog
} from '../_lib/authHelpers.js';

async function handleDoctorRegister(req, res) {
  const {
    email,
    password,
    fullName,
    professionalTitle,
    specialization,
    licenseNumber,
    countryOfPractice,
    institution,
    professionalContact,
    bio,
    avatarBase64,
    avatarFileName,
    avatarMimeType
  } = req.body || {};

  if (
    !email?.trim() ||
    !password ||
    password.length < 6 ||
    !fullName?.trim() ||
    !professionalTitle?.trim() ||
    !specialization?.trim() ||
    !licenseNumber?.trim() ||
    !countryOfPractice?.trim() ||
    !professionalContact?.trim()
  ) {
    throw new ApiError(400, 'Please complete all required professional registration fields and a password of at least 6 characters.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const publicAuth = getPublicAuthClient();
  const serviceClient = getServiceRoleClient();

  const { data: authData, error: signUpError } = await publicAuth.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      data: {
        full_name: fullName.trim()
      }
    }
  });

  if (signUpError) {
    throw new ApiError(400, signUpError.message || 'Unable to register doctor account.');
  }

  if (!authData?.user || (Array.isArray(authData.user.identities) && authData.user.identities.length === 0)) {
    throw new ApiError(409, 'An account with this email address already exists.');
  }

  const userId = authData.user.id;
  const doctorCode = generateDoctorCode();

  try {
    const { error: profileErr } = await serviceClient
      .from('profiles')
      .upsert(
        {
          id: userId,
          full_name: fullName.trim(),
          username: normalizedEmail.split('@')[0],
          phone: professionalContact.trim(),
          address: countryOfPractice.trim(),
          role: 'doctor',
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );

    if (profileErr) throw profileErr;

    let avatarPath = null;
    if (avatarBase64 && typeof avatarBase64 === 'string') {
      const base64Body = avatarBase64.includes(',') ? avatarBase64.split(',')[1] : avatarBase64;
      const buf = Buffer.from(base64Body, 'base64');
      const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
      const isPng = buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
      if ((isJpeg || isPng) && buf.length <= 2 * 1024 * 1024) {
        const ext = isPng ? 'png' : 'jpg';
        const cleanFileName = String(avatarFileName || `avatar.${ext}`).replace(/[^a-zA-Z0-9._-]/g, '_');
        const candidatePath = `${userId}/profile/${Date.now()}_${cleanFileName}`;
        const { error: uploadErr } = await serviceClient.storage
          .from('medical-reports')
          .upload(candidatePath, buf, {
            contentType: avatarMimeType || (isPng ? 'image/png' : 'image/jpeg'),
            upsert: false
          });
        if (!uploadErr) {
          avatarPath = candidatePath;
        }
      }
    }

    const { data: doctorProfile, error: docErr } = await serviceClient
      .from('doctor_profiles')
      .insert({
        user_id: userId,
        doctor_code: doctorCode,
        full_name: fullName.trim(),
        professional_title: professionalTitle.trim(),
        specialization: specialization.trim(),
        license_number: licenseNumber.trim(),
        country_of_practice: countryOfPractice.trim(),
        institution: institution?.trim() || null,
        professional_contact: professionalContact.trim(),
        avatar_path: avatarPath,
        bio: bio?.trim() || null,
        verification_status: 'pending_verification'
      })
      .select()
      .single();

    if (docErr) throw docErr;

    await writeAuditLog(serviceClient, {
      actorId: userId,
      actorRole: 'doctor',
      action: 'doctor_registered',
      entityType: 'doctor_profile',
      entityId: doctorProfile.id,
      doctorId: userId,
      metadata: {
        specialization: specialization.trim(),
        countryOfPractice: countryOfPractice.trim(),
        verificationStatus: 'pending_verification'
      }
    });

    return res.status(201).json({
      user: authData.user,
      session: authData.session || null,
      confirmationPending: !authData.session,
      doctorProfile: {
        id: doctorProfile.id,
        doctorCode: doctorProfile.doctor_code,
        verificationStatus: doctorProfile.verification_status
      }
    });
  } catch (err) {
    // Roll back orphaned auth user if profile setup fails
    await serviceClient.auth.admin.deleteUser(userId).catch(() => {});
    throw err;
  }
}

async function handleGetPatientMedicalProfile(req, res) {
  const { supabase, user } = await requireApprovedDoctor(req);
  const patientId = req.query?.patientId;

  if (!isValidUuid(patientId)) {
    throw new ApiError(400, 'A valid patient ID is required.');
  }

  const { connection } = await requireActiveConnection(supabase, user.id, patientId);

  // Record recently viewed timestamp
  await supabase
    .from('doctor_patient_connections')
    .update({ last_viewed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', connection.id);

  const [
    { data: patientProfile, error: profErr },
    { data: reports, error: repErr },
    { data: vaccines, error: vacErr },
    { data: prescriptions, error: rxErr },
    { data: referrals, error: refErr }
  ] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, blood_group, height_cm, weight_kg, timezone')
      .eq('id', patientId)
      .single(),
    supabase
      .from('medical_reports')
      .select('id, test_name, short_name, category, test_date, diagnostic_center, doctor, notes, file_path, file_type, file_size, ocr_status, created_at, test_results(*)')
      .eq('user_id', patientId)
      .order('test_date', { ascending: false }),
    supabase
      .from('vaccine_records')
      .select('id, vaccine_name, dose_label, date_given, next_due_date, provider_center, notes, attachment_path, status, created_at')
      .eq('user_id', patientId)
      .order('date_given', { ascending: false }),
    supabase
      .from('prescriptions')
      .select('*')
      .eq('patient_id', patientId)
      .eq('doctor_id', user.id)
      .order('prescription_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('test_referrals')
      .select(`
        *,
        referral_reports (
          id,
          medical_report_id,
          patient_note,
          created_at,
          medical_reports (
            id, test_name, short_name, category, test_date, diagnostic_center, file_path, file_type, file_size, ocr_status,
            test_results (*)
          )
        ),
        referral_review_notes (*)
      `)
      .eq('patient_id', patientId)
      .eq('doctor_id', user.id)
      .order('referral_date', { ascending: false })
      .order('created_at', { ascending: false })
  ]);

  if (profErr || repErr || vacErr || rxErr || refErr) {
    throw new ApiError(500, 'Failed to load authorized patient records.');
  }

  const refList = referrals || [];
  const dcIds = Array.from(new Set(refList.map(r => r.diagnostic_center_id).filter(Boolean)));
  const dcMap = new Map();
  if (dcIds.length > 0) {
    const { data: dcs } = await supabase
      .from('diagnostic_centers')
      .select('user_id, center_code, center_name, address, city, country, phone, operating_hours, accreditation, description, verification_status')
      .in('user_id', dcIds);
    (dcs || []).forEach(c => dcMap.set(c.user_id, sanitizeDiagnosticCenterPublicInfo(c)));
  }

  const ordMap = new Map();
  if (refList.length > 0) {
    const { data: dOrders } = await supabase
      .from('diagnostic_test_orders')
      .select('id, referral_id, order_status, payment_status, total_price, paid_amount, due_amount, medical_report_id, report_uploaded_at')
      .in('referral_id', refList.map(r => r.id))
      .neq('order_status', 'cancelled');
    (dOrders || []).forEach(o => ordMap.set(o.referral_id, o));
  }

  const enrichedReferrals = refList.map(r => ({
    ...r,
    diagnosticCenterInfo: r.diagnostic_center_id ? (dcMap.get(r.diagnostic_center_id) || null) : null,
    diagnosticOrder: ordMap.get(r.id) || null
  }));

  return res.status(200).json({
    connection: {
      id: connection.id,
      status: connection.status,
      activatedAt: connection.activated_at,
      patientConsentAt: connection.patient_consent_at,
      consentScope: connection.consent_scope
    },
    patient: {
      id: patientProfile.id,
      fullName: patientProfile.full_name,
      bloodGroup: patientProfile.blood_group,
      heightCm: patientProfile.height_cm,
      weightKg: patientProfile.weight_kg,
      timezone: patientProfile.timezone
    },
    reports: reports || [],
    vaccines: vaccines || [],
    prescriptions: prescriptions || [],
    referrals: enrichedReferrals
  });
}

async function handleGetDoctorOverview(req, res) {
  const { supabase, user, profile, doctorProfile } = await requireAuthenticatedUser(req);
  if (profile?.role !== 'doctor' || !doctorProfile) {
    throw new ApiError(403, 'Doctor account required.');
  }

  const avatarUrl = doctorProfile.avatar_path
    ? await signStoragePath(supabase, doctorProfile.avatar_path, 300)
    : null;

  if (doctorProfile.verification_status !== 'approved') {
    return res.status(200).json({
      doctorProfile: { ...doctorProfile, avatarUrl },
      overview: null
    });
  }

  const [
    { data: connections },
    { data: prescriptions },
    { data: referrals },
    { data: activity }
  ] = await Promise.all([
    supabase
      .from('doctor_patient_connections')
      .select('id, patient_id, status, requested_by, activated_at, last_viewed_at, created_at')
      .eq('doctor_id', user.id),
    supabase
      .from('prescriptions')
      .select('id, patient_id, title, prescription_date, created_at')
      .eq('doctor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('test_referrals')
      .select('id, patient_id, test_name, test_category, status, referral_date, result_submitted_at, created_at')
      .eq('doctor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
    supabase
      .from('audit_logs')
      .select('id, action, entity_type, patient_id, created_at, metadata')
      .eq('doctor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(10)
  ]);

  const activePatientIds = (connections || [])
    .filter(c => c.status === 'active')
    .map(c => c.patient_id);

  let patientNameMap = new Map();
  if (activePatientIds.length > 0) {
    const { data: patients } = await supabase
      .from('profiles')
      .select('id, full_name, blood_group')
      .in('id', activePatientIds);
    (patients || []).forEach(p => patientNameMap.set(p.id, p));
  }

  const activeSet = new Set(activePatientIds);
  const activeConns = (connections || []).filter(c => c.status === 'active');
  const pendingIncoming = (connections || []).filter(c => c.status === 'pending' && c.requested_by === 'patient');
  const activeReferrals = (referrals || []).filter(r => activeSet.has(r.patient_id));
  const activePrescriptions = (prescriptions || []).filter(rx => activeSet.has(rx.patient_id));

  const recentlyViewedPatients = activeConns
    .filter(c => c.last_viewed_at)
    .sort((a, b) => new Date(b.last_viewed_at) - new Date(a.last_viewed_at))
    .slice(0, 5)
    .map(c => ({
      patientId: c.patient_id,
      fullName: patientNameMap.get(c.patient_id)?.full_name || 'Patient',
      bloodGroup: patientNameMap.get(c.patient_id)?.blood_group || null,
      lastViewedAt: c.last_viewed_at
    }));

  return res.status(200).json({
    doctorProfile: { ...doctorProfile, avatarUrl },
    overview: {
      totalConnectedPatients: activeConns.length,
      pendingConnectionRequests: pendingIncoming.length,
      pendingReferralsCount: activeReferrals.filter(r => r.status === 'pending').length,
      uploadedResultsCount: activeReferrals.filter(r => r.status === 'result_uploaded').length,
      recentPrescriptions: activePrescriptions.slice(0, 5).map(rx => ({
        ...rx,
        patientName: patientNameMap.get(rx.patient_id)?.full_name || 'Patient'
      })),
      newlyUploadedResults: activeReferrals
        .filter(r => r.status === 'result_uploaded')
        .slice(0, 5)
        .map(r => ({
          ...r,
          patientName: patientNameMap.get(r.patient_id)?.full_name || 'Patient'
        })),
      recentlyViewedPatients,
      recentActivity: (activity || []).map(a => ({
        ...a,
        patientName: a.patient_id && activeSet.has(a.patient_id)
          ? (patientNameMap.get(a.patient_id)?.full_name || 'Patient')
          : null
      }))
    }
  });
}

async function handleUpdateDoctorProfile(req, res) {
  const { supabase, user, profile, doctorProfile } = await requireAuthenticatedUser(req);
  if (profile?.role !== 'doctor' || !doctorProfile) {
    throw new ApiError(403, 'Doctor account required.');
  }

  const {
    fullName,
    professionalTitle,
    specialization,
    countryOfPractice,
    institution,
    professionalContact,
    bio,
    avatarPath
  } = req.body || {};

  const docUpdates = { updated_at: new Date().toISOString() };
  const profileUpdates = { updated_at: new Date().toISOString() };

  if (fullName !== undefined) {
    if (!fullName.trim()) throw new ApiError(400, 'Full name is required.');
    docUpdates.full_name = fullName.trim();
    profileUpdates.full_name = fullName.trim();
  }
  if (professionalTitle !== undefined) {
    if (!professionalTitle.trim()) throw new ApiError(400, 'Professional title is required.');
    docUpdates.professional_title = professionalTitle.trim();
  }
  if (specialization !== undefined) {
    if (!specialization.trim()) throw new ApiError(400, 'Specialization is required.');
    docUpdates.specialization = specialization.trim();
  }
  if (countryOfPractice !== undefined) {
    if (!countryOfPractice.trim()) throw new ApiError(400, 'Country of practice is required.');
    docUpdates.country_of_practice = countryOfPractice.trim();
    profileUpdates.address = countryOfPractice.trim();
  }
  if (institution !== undefined) docUpdates.institution = institution ? institution.trim() : null;
  if (professionalContact !== undefined) {
    if (!professionalContact.trim()) throw new ApiError(400, 'Professional contact is required.');
    docUpdates.professional_contact = professionalContact.trim();
    profileUpdates.phone = professionalContact.trim();
  }
  if (bio !== undefined) docUpdates.bio = bio ? bio.trim() : null;
  if (avatarPath !== undefined) {
    if (avatarPath && !String(avatarPath).startsWith(`${user.id}/profile/`)) {
      throw new ApiError(400, 'Invalid profile photo storage path.');
    }
    docUpdates.avatar_path = avatarPath || null;
  }

  await supabase.from('profiles').update(profileUpdates).eq('id', user.id);
  const { data: updated, error } = await supabase
    .from('doctor_profiles')
    .update(docUpdates)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) throw error;

  const avatarUrl = updated.avatar_path ? await signStoragePath(supabase, updated.avatar_path, 300) : null;
  return res.status(200).json({ doctorProfile: { ...updated, avatarUrl } });
}

export default async function handler(req, res) {
  try {
    if (req.method === 'POST') {
      const action = req.body?.action || 'register';
      if (action === 'register') {
        return await handleDoctorRegister(req, res);
      }
      throw new ApiError(400, 'Unsupported doctor action.');
    }

    if (req.method === 'GET') {
      if (req.query?.patientId) {
        return await handleGetPatientMedicalProfile(req, res);
      }
      return await handleGetDoctorOverview(req, res);
    }

    if (req.method === 'PATCH') {
      return await handleUpdateDoctorProfile(req, res);
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return sendJsonError(res, err, 'Doctor service error.');
  }
}
