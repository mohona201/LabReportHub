import crypto from 'crypto';
import {
  ApiError,
  createNotification,
  isValidUuid,
  requireActiveConnection,
  requireApprovedDoctor,
  requireAuthenticatedUser,
  sanitizeDoctorPublicInfo,
  sendJsonError,
  writeAuditLog
} from '../_lib/authHelpers.js';

async function handleListReferrals(req, res) {
  const { supabase, user, profile } = await requireAuthenticatedUser(req);

  if (profile?.role === 'doctor') {
    await requireApprovedDoctor(req);
    const patientFilter = req.query?.patientId;

    const { data: activeConns } = await supabase
      .from('doctor_patient_connections')
      .select('patient_id')
      .eq('doctor_id', user.id)
      .eq('status', 'active');

    const activeIds = (activeConns || []).map(c => c.patient_id);
    if (patientFilter) {
      if (!isValidUuid(patientFilter)) throw new ApiError(400, 'Invalid patientId.');
      if (!activeIds.includes(patientFilter)) {
        throw new ApiError(403, 'No active connection exists for this patient.');
      }
    }

    if (activeIds.length === 0) {
      return res.status(200).json({ referrals: [] });
    }

    const { data: referrals, error } = await supabase
      .from('test_referrals')
      .select(`
        *,
        referral_reports (
          id,
          medical_report_id,
          patient_note,
          created_at,
          medical_reports (
            id, test_name, short_name, category, test_date, diagnostic_center, doctor, notes, file_path, file_type, file_size, ocr_status,
            test_results (*)
          )
        ),
        referral_review_notes (*)
      `)
      .eq('doctor_id', user.id)
      .in('patient_id', patientFilter ? [patientFilter] : activeIds)
      .order('referral_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw error;

    const patientIds = Array.from(new Set((referrals || []).map(r => r.patient_id)));
    const patientMap = new Map();
    if (patientIds.length > 0) {
      const { data: patients } = await supabase
        .from('profiles')
        .select('id, full_name, blood_group')
        .in('id', patientIds);
      (patients || []).forEach(p => patientMap.set(p.id, p));
    }

    return res.status(200).json({
      referrals: (referrals || []).map(r => ({
        ...r,
        patientName: patientMap.get(r.patient_id)?.full_name || 'Patient'
      }))
    });
  }

  // Patient view: all referrals addressed to them
  const { data: referrals, error } = await supabase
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
    .eq('patient_id', user.id)
    .order('referral_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;

  const doctorIds = Array.from(new Set((referrals || []).map(r => r.doctor_id)));
  const doctorMap = new Map();
  if (doctorIds.length > 0) {
    const { data: docs } = await supabase
      .from('doctor_profiles')
      .select('user_id, doctor_code, full_name, professional_title, specialization, country_of_practice, institution, professional_contact, bio, verification_status')
      .in('user_id', doctorIds);
    (docs || []).forEach(d => doctorMap.set(d.user_id, sanitizeDoctorPublicInfo(d)));
  }

  return res.status(200).json({
    referrals: (referrals || []).map(r => ({
      ...r,
      doctor: doctorMap.get(r.doctor_id) || null
    }))
  });
}

async function handleCreateReferrals(req, res) {
  const { supabase, user, doctorProfile } = await requireApprovedDoctor(req);
  const { patientId, tests } = req.body || {};

  if (!isValidUuid(patientId)) {
    throw new ApiError(400, 'A valid patientId is required.');
  }
  const { connection } = await requireActiveConnection(supabase, user.id, patientId);

  const testList = Array.isArray(tests) && tests.length > 0
    ? tests
    : req.body?.testName
      ? [req.body]
      : [];

  if (testList.length === 0) {
    throw new ApiError(400, 'At least one medical test must be specified.');
  }
  if (testList.length > 20) {
    throw new ApiError(400, 'A maximum of 20 tests can be requested in a single referral group.');
  }

  const groupId = testList.length > 1 ? crypto.randomUUID() : null;
  const todayIso = new Date().toISOString().slice(0, 10);

  const payloads = testList.map(item => {
    const testName = String(item.testName || '').trim();
    if (!testName) {
      throw new ApiError(400, 'Each referred test requires a test name.');
    }
    const referralDate = item.referralDate || todayIso;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(referralDate)) {
      throw new ApiError(400, 'Referral date must be YYYY-MM-DD.');
    }
    if (item.recommendedDate) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(item.recommendedDate) || item.recommendedDate < referralDate) {
        throw new ApiError(400, 'Recommended completion date must be on or after the referral date.');
      }
    }

    return {
      referral_group_id: groupId,
      patient_id: patientId,
      doctor_id: user.id,
      connection_id: connection.id,
      test_name: testName,
      test_category: item.testCategory?.trim() || null,
      instructions: item.instructions?.trim() || null,
      diagnostic_center: item.diagnosticCenter?.trim() || null,
      referral_date: referralDate,
      recommended_date: item.recommendedDate || null,
      doctor_notes: item.doctorNotes?.trim() || null,
      status: 'pending'
    };
  });

  const { data: createdRows, error } = await supabase
    .from('test_referrals')
    .insert(payloads)
    .select();

  if (error) throw error;

  for (const row of createdRows) {
    await writeAuditLog(supabase, {
      actorId: user.id,
      actorRole: 'doctor',
      action: 'referral_created',
      entityType: 'test_referral',
      entityId: row.id,
      patientId,
      doctorId: user.id,
      metadata: {
        testName: row.test_name,
        referralGroupId: groupId
      }
    });
  }

  const testNamesSummary = createdRows.length === 1
    ? createdRows[0].test_name
    : `${createdRows.length} medical tests (${createdRows.slice(0, 2).map(r => r.test_name).join(', ')}${createdRows.length > 2 ? ', ...' : ''})`;

  await createNotification(supabase, {
    userId: patientId,
    title: `Test Referral from ${doctorProfile.professional_title} ${doctorProfile.full_name}`,
    description: `Requested: ${testNamesSummary}. Open Requested Tests to view preparation instructions and upload your result.`,
    category: 'Test Referral',
    icon: 'clipboard-list',
    actionUrl: '/referrals',
    metadata: { referralIds: createdRows.map(r => r.id), referralGroupId: groupId }
  });

  return res.status(201).json({ referrals: createdRows });
}

async function handleAttachReport(req, res) {
  const { supabase, user, profile } = await requireAuthenticatedUser(req);
  const { referralId, medicalReportId, patientNote } = req.body || {};

  if (!isValidUuid(referralId) || !isValidUuid(medicalReportId)) {
    throw new ApiError(400, 'Valid referralId and medicalReportId are required.');
  }

  const { data: referral, error: refErr } = await supabase
    .from('test_referrals')
    .select('*')
    .eq('id', referralId)
    .maybeSingle();

  if (refErr) throw refErr;
  if (!referral || referral.patient_id !== user.id) {
    throw new ApiError(404, 'Test referral not found.');
  }
  if (!['pending', 'result_uploaded'].includes(referral.status)) {
    throw new ApiError(409, `Cannot attach results to a referral with status "${referral.status}".`);
  }

  const { data: report, error: repErr } = await supabase
    .from('medical_reports')
    .select('id, user_id, test_name')
    .eq('id', medicalReportId)
    .maybeSingle();

  if (repErr) throw repErr;
  if (!report || report.user_id !== user.id) {
    throw new ApiError(403, 'Selected medical report does not belong to your account.');
  }

  const { data: existingLink } = await supabase
    .from('referral_reports')
    .select('id')
    .eq('referral_id', referralId)
    .eq('medical_report_id', medicalReportId)
    .maybeSingle();

  if (existingLink) {
    throw new ApiError(409, 'This medical report is already attached to this test referral.');
  }

  const { data: attachment, error: linkErr } = await supabase
    .from('referral_reports')
    .insert({
      referral_id: referralId,
      medical_report_id: medicalReportId,
      patient_id: user.id,
      uploaded_by: user.id,
      patient_note: patientNote?.trim() || null
    })
    .select()
    .single();

  if (linkErr) throw linkErr;

  const now = new Date().toISOString();
  let updatedReferral = referral;
  if (referral.status === 'pending') {
    const { data: upd, error: updErr } = await supabase
      .from('test_referrals')
      .update({
        status: 'result_uploaded',
        result_submitted_at: now,
        updated_at: now
      })
      .eq('id', referralId)
      .select()
      .single();
    if (updErr) throw updErr;
    updatedReferral = upd;
  }

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: 'patient',
    action: 'referral_result_attached',
    entityType: 'test_referral',
    entityId: referralId,
    patientId: user.id,
    doctorId: referral.doctor_id,
    metadata: { medicalReportId, attachmentId: attachment.id }
  });

  // Notify referring doctor only if they are still actively connected
  const { data: conn } = await supabase
    .from('doctor_patient_connections')
    .select('id')
    .eq('doctor_id', referral.doctor_id)
    .eq('patient_id', user.id)
    .eq('status', 'active')
    .maybeSingle();

  if (conn) {
    await createNotification(supabase, {
      userId: referral.doctor_id,
      title: `Test Result Submitted: ${referral.test_name}`,
      description: `${profile?.full_name || 'Your patient'} submitted a report for the ${referral.test_name} referral. Open the patient profile to review.`,
      category: 'Referral Result',
      icon: 'file-check',
      actionUrl: `/doctor/patients/${user.id}`,
      metadata: { referralId, patientId: user.id }
    });
  }

  return res.status(200).json({ referral: updatedReferral, attachment });
}

async function handleReviewComplete(req, res) {
  const { supabase, user, doctorProfile } = await requireApprovedDoctor(req);
  const { referralId, reviewNote, markCompleted = true } = req.body || {};

  if (!isValidUuid(referralId)) {
    throw new ApiError(400, 'Valid referralId is required.');
  }

  const { data: referral, error: findErr } = await supabase
    .from('test_referrals')
    .select('*')
    .eq('id', referralId)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!referral || referral.doctor_id !== user.id) {
    throw new ApiError(404, 'Test referral not found.');
  }

  await requireActiveConnection(supabase, user.id, referral.patient_id);

  let createdNote = null;
  if (reviewNote && reviewNote.trim()) {
    const { data: noteRow, error: noteErr } = await supabase
      .from('referral_review_notes')
      .insert({
        referral_id: referralId,
        doctor_id: user.id,
        patient_id: referral.patient_id,
        note: reviewNote.trim()
      })
      .select()
      .single();
    if (noteErr) throw noteErr;
    createdNote = noteRow;
  }

  let updatedReferral = referral;
  const now = new Date().toISOString();

  if (markCompleted) {
    if (referral.status !== 'result_uploaded') {
      throw new ApiError(409, 'Only referrals with uploaded results can be marked completed.');
    }

    const { data: upd, error: updErr } = await supabase
      .from('test_referrals')
      .update({
        status: 'completed',
        reviewed_at: now,
        completed_at: now,
        updated_at: now
      })
      .eq('id', referralId)
      .select()
      .single();
    if (updErr) throw updErr;
    updatedReferral = upd;

    await writeAuditLog(supabase, {
      actorId: user.id,
      actorRole: 'doctor',
      action: 'referral_completed',
      entityType: 'test_referral',
      entityId: referralId,
      patientId: referral.patient_id,
      doctorId: user.id,
      metadata: { hasReviewNote: Boolean(createdNote) }
    });

    await createNotification(supabase, {
      userId: referral.patient_id,
      title: `Referral Reviewed & Completed: ${referral.test_name}`,
      description: `${doctorProfile.professional_title} ${doctorProfile.full_name} reviewed your submitted ${referral.test_name} result and marked the referral completed.`,
      category: 'Referral Completed',
      icon: 'check',
      actionUrl: '/referrals',
      metadata: { referralId }
    });
  } else if (createdNote) {
    const { data: upd } = await supabase
      .from('test_referrals')
      .update({ reviewed_at: now, updated_at: now })
      .eq('id', referralId)
      .select()
      .single();
    if (upd) updatedReferral = upd;

    await writeAuditLog(supabase, {
      actorId: user.id,
      actorRole: 'doctor',
      action: 'referral_reviewed',
      entityType: 'test_referral',
      entityId: referralId,
      patientId: referral.patient_id,
      doctorId: user.id
    });
  }

  return res.status(200).json({ referral: updatedReferral, reviewNote: createdNote });
}

async function handleCancelReferral(req, res) {
  const { supabase, user, doctorProfile } = await requireApprovedDoctor(req);
  const { referralId, reason } = req.body || {};

  if (!isValidUuid(referralId)) {
    throw new ApiError(400, 'Valid referralId is required.');
  }

  const { data: referral, error: findErr } = await supabase
    .from('test_referrals')
    .select('*')
    .eq('id', referralId)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!referral || referral.doctor_id !== user.id) {
    throw new ApiError(404, 'Test referral not found.');
  }

  await requireActiveConnection(supabase, user.id, referral.patient_id);

  if (!['pending', 'result_uploaded'].includes(referral.status)) {
    throw new ApiError(409, `Cannot cancel a referral with status "${referral.status}".`);
  }

  const now = new Date().toISOString();
  const { data: updated, error: updErr } = await supabase
    .from('test_referrals')
    .update({
      status: 'cancelled',
      cancelled_at: now,
      cancellation_reason: reason?.trim() || null,
      updated_at: now
    })
    .eq('id', referralId)
    .select()
    .single();

  if (updErr) throw updErr;

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: 'doctor',
    action: 'referral_cancelled',
    entityType: 'test_referral',
    entityId: referralId,
    patientId: referral.patient_id,
    doctorId: user.id,
    metadata: { reason: updated.cancellation_reason }
  });

  await createNotification(supabase, {
    userId: referral.patient_id,
    title: `Test Referral Cancelled: ${referral.test_name}`,
    description: `${doctorProfile.professional_title} ${doctorProfile.full_name} cancelled the ${referral.test_name} referral.`,
    category: 'Referral Cancelled',
    icon: 'x',
    actionUrl: '/referrals',
    metadata: { referralId }
  });

  return res.status(200).json({ referral: updated });
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      return await handleListReferrals(req, res);
    }

    if (req.method === 'POST') {
      const action = req.body?.action;
      if (action === 'create') return await handleCreateReferrals(req, res);
      if (action === 'attach_report') return await handleAttachReport(req, res);
      if (action === 'review_complete') return await handleReviewComplete(req, res);
      if (action === 'cancel') return await handleCancelReferral(req, res);
      throw new ApiError(400, 'Unsupported referral action.');
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return sendJsonError(res, err, 'Test referral operation failed.');
  }
}
