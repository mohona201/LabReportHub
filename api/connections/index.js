import crypto from 'crypto';
import {
  ApiError,
  createNotification,
  isValidUuid,
  requireApprovedDoctor,
  requireAuthenticatedUser,
  sanitizeDoctorPublicInfo,
  sendJsonError,
  signStoragePath,
  writeAuditLog
} from '../_lib/authHelpers.js';

function hashEmailForRateLimit(email) {
  return crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex');
}

async function handleLookupDoctorByCode(req, res) {
  const { supabase } = await requireAuthenticatedUser(req);
  const code = String(req.query?.lookupCode || '').trim().toUpperCase();

  if (!code || code.length < 4) {
    throw new ApiError(400, 'Please enter a valid doctor identification code.');
  }

  const { data: doc, error } = await supabase
    .from('doctor_profiles')
    .select('user_id, doctor_code, full_name, professional_title, specialization, country_of_practice, institution, professional_contact, bio, verification_status, avatar_path')
    .eq('doctor_code', code)
    .eq('verification_status', 'approved')
    .maybeSingle();

  if (error) throw error;
  if (!doc) {
    throw new ApiError(404, 'No verified doctor matched that identification code.');
  }

  const avatarUrl = doc.avatar_path ? await signStoragePath(supabase, doc.avatar_path, 180) : null;
  return res.status(200).json({ doctor: sanitizeDoctorPublicInfo(doc, avatarUrl) });
}

async function handleListConnections(req, res) {
  const { supabase, user, profile, doctorProfile } = await requireAuthenticatedUser(req);

  if (profile?.role === 'doctor') {
    if (!doctorProfile || doctorProfile.verification_status !== 'approved') {
      throw new ApiError(403, 'Verified doctor status required to manage patient connections.');
    }

    const { data: conns, error } = await supabase
      .from('doctor_patient_connections')
      .select('*')
      .eq('doctor_id', user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Anti-enumeration: never expose patient profile info for doctor-initiated pending requests
    const visiblePatientIds = Array.from(
      new Set(
        (conns || [])
          .filter(c => c.status === 'active' || c.requested_by === 'patient')
          .map(c => c.patient_id)
      )
    );

    const patientMap = new Map();
    if (visiblePatientIds.length > 0) {
      const { data: patients } = await supabase
        .from('profiles')
        .select('id, full_name, blood_group, height_cm, weight_kg')
        .in('id', visiblePatientIds);
      (patients || []).forEach(p => patientMap.set(p.id, p));
    }

    // Fetch counts of pending/result_uploaded referrals and recent reports for active patients
    const activeIds = (conns || []).filter(c => c.status === 'active').map(c => c.patient_id);
    const referralStatsMap = new Map();
    const lastReportMap = new Map();

    if (activeIds.length > 0) {
      const [{ data: refs }, { data: reps }] = await Promise.all([
        supabase
          .from('test_referrals')
          .select('patient_id, status')
          .eq('doctor_id', user.id)
          .in('patient_id', activeIds),
        supabase
          .from('medical_reports')
          .select('user_id, test_name, test_date')
          .in('user_id', activeIds)
          .order('test_date', { ascending: false })
      ]);

      (refs || []).forEach(r => {
        const cur = referralStatsMap.get(r.patient_id) || { pending: 0, resultUploaded: 0, completed: 0 };
        if (r.status === 'pending') cur.pending++;
        else if (r.status === 'result_uploaded') cur.resultUploaded++;
        else if (r.status === 'completed') cur.completed++;
        referralStatsMap.set(r.patient_id, cur);
      });

      (reps || []).forEach(rep => {
        if (!lastReportMap.has(rep.user_id)) {
          lastReportMap.set(rep.user_id, { testName: rep.test_name, testDate: rep.test_date });
        }
      });
    }

    const enriched = (conns || []).map(c => {
      const canSeePatientDetails = c.status === 'active' || c.requested_by === 'patient';
      const p = canSeePatientDetails ? patientMap.get(c.patient_id) : null;
      return {
        id: c.id,
        status: c.status,
        requestedBy: c.requested_by,
        requestNote: c.request_note,
        consentScope: c.consent_scope,
        patientConsentAt: c.patient_consent_at,
        activatedAt: c.activated_at,
        rejectedAt: c.rejected_at,
        revokedAt: c.revoked_at,
        lastViewedAt: c.last_viewed_at,
        createdAt: c.created_at,
        patient: p
          ? {
              id: p.id,
              fullName: p.full_name,
              bloodGroup: c.status === 'active' ? p.blood_group : null,
              referralStats: c.status === 'active' ? (referralStatsMap.get(p.id) || { pending: 0, resultUploaded: 0, completed: 0 }) : null,
              latestReport: c.status === 'active' ? (lastReportMap.get(p.id) || null) : null
            }
          : null,
        pendingLabel: c.status === 'pending' && c.requested_by === 'doctor'
          ? 'Invitation pending patient consent'
          : null
      };
    });

    return res.status(200).json({ connections: enriched });
  }

  // Patient view: list their connections with safe non-sensitive doctor summary
  const { data: conns, error } = await supabase
    .from('doctor_patient_connections')
    .select('*')
    .eq('patient_id', user.id)
    .order('created_at', { ascending: false });

  if (error) throw error;

  const doctorIds = Array.from(new Set((conns || []).map(c => c.doctor_id)));
  const doctorMap = new Map();

  if (doctorIds.length > 0) {
    const { data: docs } = await supabase
      .from('doctor_profiles')
      .select('user_id, doctor_code, full_name, professional_title, specialization, country_of_practice, institution, professional_contact, bio, verification_status, avatar_path')
      .in('user_id', doctorIds);

    await Promise.all(
      (docs || []).map(async (d) => {
        const avatarUrl = d.avatar_path ? await signStoragePath(supabase, d.avatar_path, 180) : null;
        doctorMap.set(d.user_id, sanitizeDoctorPublicInfo(d, avatarUrl));
      })
    );
  }

  const enriched = (conns || []).map(c => ({
    id: c.id,
    doctorId: c.doctor_id,
    status: c.status,
    requestedBy: c.requested_by,
    requestNote: c.request_note,
    consentScope: c.consent_scope,
    patientConsentAt: c.patient_consent_at,
    activatedAt: c.activated_at,
    rejectedAt: c.rejected_at,
    revokedAt: c.revoked_at,
    createdAt: c.created_at,
    doctor: doctorMap.get(c.doctor_id) || null
  }));

  return res.status(200).json({ connections: enriched });
}

async function handleRequestByEmail(req, res) {
  const { supabase, user, doctorProfile } = await requireApprovedDoctor(req);
  const { patientEmail, requestNote } = req.body || {};

  const cleanEmail = String(patientEmail || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new ApiError(400, 'Please enter a valid patient email address.');
  }

  // Persistent rate limit to prevent bulk account probing
  const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
  const { count: recentAttempts } = await supabase
    .from('audit_logs')
    .select('id', { count: 'exact', head: true })
    .eq('actor_id', user.id)
    .eq('action', 'connection_email_lookup')
    .gte('created_at', fifteenMinsAgo);

  if ((recentAttempts || 0) >= 20) {
    throw new ApiError(429, 'Too many connection requests in a short window. Please wait a few minutes before trying again.');
  }

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: 'doctor',
    action: 'connection_email_lookup',
    entityType: 'doctor_patient_connection',
    doctorId: user.id,
    metadata: { emailHash: hashEmailForRateLimit(cleanEmail) }
  });

  const genericResponse = {
    ok: true,
    message: 'If an eligible LabReportHub patient account matches this email, a connection invitation has been sent.'
  };

  // Look up patient ID strictly via service_role RPC (never returns email existence to caller)
  const { data: targetPatientId, error: rpcErr } = await supabase.rpc('find_patient_id_by_email', {
    p_email: cleanEmail
  });

  if (rpcErr || !targetPatientId || targetPatientId === user.id) {
    return res.status(200).json(genericResponse);
  }

  // Check if an active or pending connection already exists
  const { data: existing } = await supabase
    .from('doctor_patient_connections')
    .select('id, status')
    .eq('doctor_id', user.id)
    .eq('patient_id', targetPatientId)
    .in('status', ['pending', 'active'])
    .maybeSingle();

  if (existing) {
    return res.status(200).json(genericResponse);
  }

  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
  const { data: created, error: insertErr } = await supabase
    .from('doctor_patient_connections')
    .insert({
      doctor_id: user.id,
      patient_id: targetPatientId,
      status: 'pending',
      requested_by: 'doctor',
      initiated_by_user_id: user.id,
      request_note: requestNote?.trim() || null,
      expires_at: expiresAt
    })
    .select()
    .single();

  if (!insertErr && created) {
    await writeAuditLog(supabase, {
      actorId: user.id,
      actorRole: 'doctor',
      action: 'connection_requested',
      entityType: 'doctor_patient_connection',
      entityId: created.id,
      patientId: targetPatientId,
      doctorId: user.id,
      metadata: { requestedBy: 'doctor' }
    });

    await createNotification(supabase, {
      userId: targetPatientId,
      title: `Connection Request from ${doctorProfile.professional_title} ${doctorProfile.full_name}`,
      description: `${doctorProfile.specialization}${doctorProfile.institution ? ` at ${doctorProfile.institution}` : ''} requested access to collaborate on your medical records. Review and approve or reject in My Doctors.`,
      category: 'Connection Request',
      icon: 'user-plus',
      actionUrl: '/doctors',
      metadata: { connectionId: created.id }
    });
  }

  return res.status(200).json(genericResponse);
}

async function handleRequestByCode(req, res) {
  const { supabase, user, profile } = await requireAuthenticatedUser(req);
  if (profile?.role !== 'patient') {
    throw new ApiError(403, 'Only patient accounts can request doctor connections using a doctor code.');
  }

  const { doctorCode, consentAccepted, requestNote } = req.body || {};
  const cleanCode = String(doctorCode || '').trim().toUpperCase();

  if (!cleanCode) {
    throw new ApiError(400, 'Doctor identification code is required.');
  }
  if (consentAccepted !== true) {
    throw new ApiError(400, 'Explicit patient consent is required before initiating a doctor connection.');
  }

  const { data: doc, error: docErr } = await supabase
    .from('doctor_profiles')
    .select('user_id, full_name, professional_title, verification_status')
    .eq('doctor_code', cleanCode)
    .maybeSingle();

  if (docErr) throw docErr;
  if (!doc || doc.verification_status !== 'approved') {
    throw new ApiError(404, 'No verified doctor matched that identification code.');
  }
  if (doc.user_id === user.id) {
    throw new ApiError(400, 'You cannot connect to your own account.');
  }

  const { data: existing } = await supabase
    .from('doctor_patient_connections')
    .select('id, status')
    .eq('doctor_id', doc.user_id)
    .eq('patient_id', user.id)
    .in('status', ['pending', 'active'])
    .maybeSingle();

  if (existing) {
    throw new ApiError(409, `You already have an ${existing.status} connection with this doctor.`);
  }

  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  const { data: created, error: insErr } = await supabase
    .from('doctor_patient_connections')
    .insert({
      doctor_id: doc.user_id,
      patient_id: user.id,
      status: 'pending',
      requested_by: 'patient',
      initiated_by_user_id: user.id,
      request_note: requestNote?.trim() || null,
      patient_consent_at: now,
      expires_at: expiresAt
    })
    .select()
    .single();

  if (insErr) throw insErr;

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: 'patient',
    action: 'connection_requested',
    entityType: 'doctor_patient_connection',
    entityId: created.id,
    patientId: user.id,
    doctorId: doc.user_id,
    metadata: { requestedBy: 'patient', consentAt: now }
  });

  await createNotification(supabase, {
    userId: doc.user_id,
    title: 'New Patient Connection Request',
    description: `${profile.full_name} sent you a connection request via your doctor code. Review and accept in Connection Requests.`,
    category: 'Connection Request',
    icon: 'user-plus',
    actionUrl: '/doctor/connections',
    metadata: { connectionId: created.id }
  });

  return res.status(201).json({ connection: created });
}

async function handleRespond(req, res) {
  const { supabase, user, profile, doctorProfile } = await requireAuthenticatedUser(req);
  const { connectionId, decision, consentAccepted } = req.body || {};

  if (!isValidUuid(connectionId)) {
    throw new ApiError(400, 'Valid connectionId is required.');
  }
  if (!['accept', 'reject'].includes(decision)) {
    throw new ApiError(400, 'Decision must be accept or reject.');
  }

  const { data: conn, error: findErr } = await supabase
    .from('doctor_patient_connections')
    .select('*')
    .eq('id', connectionId)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!conn) {
    throw new ApiError(404, 'Connection request not found.');
  }
  if (conn.status !== 'pending') {
    throw new ApiError(409, `This connection request is already ${conn.status}.`);
  }
  if (conn.expires_at && new Date(conn.expires_at).getTime() < Date.now()) {
    await supabase
      .from('doctor_patient_connections')
      .update({ status: 'expired', updated_at: new Date().toISOString() })
      .eq('id', conn.id);
    throw new ApiError(410, 'This connection request has expired.');
  }

  const now = new Date().toISOString();
  let updates = { updated_at: now };

  if (conn.requested_by === 'doctor') {
    if (conn.patient_id !== user.id) {
      throw new ApiError(403, 'Only the invited patient can respond to this request.');
    }
    if (decision === 'accept') {
      if (consentAccepted !== true) {
        throw new ApiError(400, 'Explicit patient consent is required before activating doctor access.');
      }
      // Ensure doctor is still approved before activating
      const { data: docProf } = await supabase
        .from('doctor_profiles')
        .select('verification_status')
        .eq('user_id', conn.doctor_id)
        .maybeSingle();
      if (!docProf || docProf.verification_status !== 'approved') {
        throw new ApiError(403, 'This doctor account is currently not verified.');
      }
      updates.status = 'active';
      updates.patient_consent_at = now;
      updates.activated_at = now;
    } else {
      updates.status = 'rejected';
      updates.rejected_at = now;
    }
  } else {
    // requested_by === 'patient' -> approved doctor responds
    if (conn.doctor_id !== user.id || profile?.role !== 'doctor' || doctorProfile?.verification_status !== 'approved') {
      throw new ApiError(403, 'Only the approved target doctor can respond to this request.');
    }
    if (decision === 'accept') {
      if (!conn.patient_consent_at) {
        throw new ApiError(400, 'Patient consent record is missing.');
      }
      const { data: patProf } = await supabase
        .from('profiles')
        .select('account_status')
        .eq('id', conn.patient_id)
        .maybeSingle();
      if ((patProf?.account_status || 'active') !== 'active') {
        throw new ApiError(403, 'Target patient account is no longer active.');
      }
      updates.status = 'active';
      updates.activated_at = now;
    } else {
      updates.status = 'rejected';
      updates.rejected_at = now;
    }
  }

  const { data: updated, error: updErr } = await supabase
    .from('doctor_patient_connections')
    .update(updates)
    .eq('id', conn.id)
    .select()
    .single();

  if (updErr) throw updErr;

  const isPatientResponder = user.id === conn.patient_id;
  const targetRecipientId = isPatientResponder ? conn.doctor_id : conn.patient_id;

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: profile?.role || 'user',
    action: decision === 'accept' ? 'connection_accepted' : 'connection_rejected',
    entityType: 'doctor_patient_connection',
    entityId: updated.id,
    patientId: conn.patient_id,
    doctorId: conn.doctor_id,
    metadata: { decision, consentAt: updated.patient_consent_at }
  });

  if (isPatientResponder) {
    await createNotification(supabase, {
      userId: targetRecipientId,
      title: decision === 'accept' ? 'Patient Accepted Connection' : 'Patient Declined Connection',
      description:
        decision === 'accept'
          ? `${profile.full_name} authorized your medical care connection.`
          : `${profile.full_name} declined your connection request.`,
      category: decision === 'accept' ? 'Connection Accepted' : 'Connection Rejected',
      icon: decision === 'accept' ? 'check' : 'x',
      actionUrl: decision === 'accept' ? `/doctor/patients/${conn.patient_id}` : '/doctor/connections',
      metadata: { connectionId: updated.id }
    });
  } else {
    await createNotification(supabase, {
      userId: targetRecipientId,
      title: decision === 'accept'
        ? `${doctorProfile.professional_title} ${doctorProfile.full_name} Accepted Connection`
        : `${doctorProfile.professional_title} ${doctorProfile.full_name} Declined Request`,
      description:
        decision === 'accept'
          ? 'Your doctor-patient care connection is now active.'
          : 'Your connection request was declined by the doctor.',
      category: decision === 'accept' ? 'Connection Accepted' : 'Connection Rejected',
      icon: decision === 'accept' ? 'check' : 'x',
      actionUrl: '/doctors',
      metadata: { connectionId: updated.id }
    });
  }

  return res.status(200).json({ connection: updated });
}

async function handleRevoke(req, res) {
  const { supabase, user, profile } = await requireAuthenticatedUser(req);
  const { connectionId, reason } = req.body || {};

  if (!isValidUuid(connectionId)) {
    throw new ApiError(400, 'Valid connectionId is required.');
  }

  const { data: conn, error: findErr } = await supabase
    .from('doctor_patient_connections')
    .select('*')
    .eq('id', connectionId)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!conn) throw new ApiError(404, 'Connection not found.');

  if (conn.patient_id !== user.id && conn.doctor_id !== user.id) {
    throw new ApiError(403, 'You are not authorized to revoke this connection.');
  }
  if (!['pending', 'active'].includes(conn.status)) {
    throw new ApiError(409, `Connection is already ${conn.status}.`);
  }

  const now = new Date().toISOString();
  const { data: updated, error: updErr } = await supabase
    .from('doctor_patient_connections')
    .update({
      status: 'revoked',
      revoked_at: now,
      revoked_by: user.id,
      revocation_reason: reason?.trim() || null,
      updated_at: now
    })
    .eq('id', conn.id)
    .select()
    .single();

  if (updErr) throw updErr;

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: profile?.role || 'user',
    action: 'connection_revoked',
    entityType: 'doctor_patient_connection',
    entityId: updated.id,
    patientId: conn.patient_id,
    doctorId: conn.doctor_id,
    metadata: { revokedByRole: profile?.role, reason: updated.revocation_reason }
  });

  const isPatientRevoking = user.id === conn.patient_id;
  const counterpartyId = isPatientRevoking ? conn.doctor_id : conn.patient_id;

  await createNotification(supabase, {
    userId: counterpartyId,
    title: isPatientRevoking ? 'Patient Access Revoked' : 'Doctor Connection Ended',
    description: isPatientRevoking
      ? `${profile.full_name} revoked your access to their medical records. Access has been terminated immediately.`
      : 'Your doctor ended the care connection.',
    category: 'Connection Revoked',
    icon: 'shield',
    actionUrl: isPatientRevoking ? '/doctor/connections' : '/doctors',
    metadata: { connectionId: updated.id }
  });

  return res.status(200).json({ connection: updated });
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      if (req.query?.lookupCode) {
        return await handleLookupDoctorByCode(req, res);
      }
      return await handleListConnections(req, res);
    }

    if (req.method === 'POST') {
      const action = req.body?.action;
      if (action === 'request_by_email') return await handleRequestByEmail(req, res);
      if (action === 'request_by_code') return await handleRequestByCode(req, res);
      if (action === 'respond') return await handleRespond(req, res);
      if (action === 'revoke') return await handleRevoke(req, res);
      throw new ApiError(400, 'Unsupported connection action.');
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return sendJsonError(res, err, 'Connection operation failed.');
  }
}
