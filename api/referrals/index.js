import crypto from 'crypto';
import {
  ApiError,
  createNotification,
  isValidUuid,
  requireActiveConnection,
  requireApprovedDoctor,
  requireAuthenticatedUser,
  sanitizeDiagnosticCenterPublicInfo,
  sanitizeDoctorPublicInfo,
  sendJsonError,
  writeAuditLog
} from '../_lib/authHelpers.js';

async function enrichReferralsWithCentersAndOrders(supabase, referrals, { includeFinancialDetails = false } = {}) {
  const list = referrals || [];
  if (list.length === 0) return [];

  const centerIds = Array.from(new Set(list.map(r => r.diagnostic_center_id).filter(Boolean)));
  const referralIds = list.map(r => r.id);

  const centerMap = new Map();
  if (centerIds.length > 0) {
    const { data: centers } = await supabase
      .from('diagnostic_centers')
      .select('user_id, center_code, center_name, address, city, country, phone, contact_email, operating_hours, accreditation, description, verification_status')
      .in('user_id', centerIds);
    (centers || []).forEach(c => centerMap.set(c.user_id, sanitizeDiagnosticCenterPublicInfo(c)));
  }

  const orderMap = new Map();
  const { data: orders } = await supabase
    .from('diagnostic_test_orders')
    .select('*')
    .in('referral_id', referralIds)
    .neq('order_status', 'cancelled');

  const txByOrder = new Map();
  if (includeFinancialDetails && (orders || []).length > 0) {
    const { data: txRows } = await supabase
      .from('diagnostic_payment_transactions')
      .select('*')
      .in('order_id', orders.map(o => o.id))
      .order('paid_at', { ascending: false });
    (txRows || []).forEach(tx => {
      if (!txByOrder.has(tx.order_id)) txByOrder.set(tx.order_id, []);
      txByOrder.get(tx.order_id).push(tx);
    });
  }

  (orders || []).forEach(o => {
    orderMap.set(
      o.referral_id,
      includeFinancialDetails
        ? { ...o, transactions: txByOrder.get(o.id) || [] }
        : {
            id: o.id,
            order_status: o.order_status,
            payment_status: o.payment_status,
            medical_report_id: o.medical_report_id,
            report_uploaded_at: o.report_uploaded_at
          }
    );
  });

  return list.map(r => ({
    ...r,
    diagnosticCenterInfo: r.diagnostic_center_id ? (centerMap.get(r.diagnostic_center_id) || null) : null,
    diagnosticOrder: orderMap.get(r.id) || null
  }));
}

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

    const enriched = await enrichReferralsWithCentersAndOrders(supabase, referrals, { includeFinancialDetails: false });

    return res.status(200).json({
      referrals: enriched.map(r => ({
        ...r,
        patientName: patientMap.get(r.patient_id)?.full_name || 'Patient'
      }))
    });
  }

  // Patient view: all referrals addressed to them (with center info + own payment summary)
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

  const enriched = await enrichReferralsWithCentersAndOrders(supabase, referrals, { includeFinancialDetails: true });

  return res.status(200).json({
    referrals: enriched.map(r => ({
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

  // Validate any assigned approved Diagnostic Centers upfront
  const requestedCenterIds = Array.from(
    new Set(
      testList
        .map(t => t.diagnosticCenterId || req.body?.diagnosticCenterId || null)
        .filter(Boolean)
    )
  );
  const centerLookup = new Map();
  if (requestedCenterIds.length > 0) {
    for (const cid of requestedCenterIds) {
      if (!isValidUuid(cid)) throw new ApiError(400, 'Invalid diagnosticCenterId.');
    }
    const [{ data: centers, error: dcErr }, { data: centerProfs }] = await Promise.all([
      supabase
        .from('diagnostic_centers')
        .select('user_id, center_name, center_code, verification_status')
        .in('user_id', requestedCenterIds)
        .eq('verification_status', 'approved'),
      supabase
        .from('profiles')
        .select('id, account_status')
        .in('id', requestedCenterIds)
    ]);
    if (dcErr) throw dcErr;
    const activeProfs = new Set((centerProfs || []).filter(p => (p.account_status || 'active') === 'active').map(p => p.id));
    (centers || []).filter(c => activeProfs.has(c.user_id)).forEach(c => centerLookup.set(c.user_id, c));
    for (const cid of requestedCenterIds) {
      if (!centerLookup.has(cid)) {
        throw new ApiError(400, 'Selected diagnostic center is not verified and approved.');
      }
    }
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

    const chosenCenterId = item.diagnosticCenterId || req.body?.diagnosticCenterId || null;
    const matchedCenter = chosenCenterId ? centerLookup.get(chosenCenterId) : null;

    return {
      referral_group_id: groupId,
      patient_id: patientId,
      doctor_id: user.id,
      connection_id: connection.id,
      diagnostic_center_id: matchedCenter ? matchedCenter.user_id : null,
      test_name: testName,
      test_category: item.testCategory?.trim() || null,
      instructions: item.instructions?.trim() || null,
      diagnostic_center: matchedCenter ? matchedCenter.center_name : (item.diagnosticCenter?.trim() || null),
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

  const assignedCentersToNotify = new Set();
  for (const row of createdRows) {
    if (row.diagnostic_center_id) {
      assignedCentersToNotify.add(row.diagnostic_center_id);
    }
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
        referralGroupId: groupId,
        diagnosticCenterId: row.diagnostic_center_id || null
      }
    });
  }

  const now = new Date().toISOString();
  for (const dcUserId of assignedCentersToNotify) {
    await supabase
      .from('diagnostic_center_patients')
      .upsert(
        {
          center_user_id: dcUserId,
          patient_id: patientId,
          source: 'referral',
          created_by: user.id,
          updated_at: now
        },
        { onConflict: 'center_user_id,patient_id' }
      );

    const dcRefs = createdRows.filter(r => r.diagnostic_center_id === dcUserId);
    await createNotification(supabase, {
      userId: dcUserId,
      title: `New Doctor Referral Received (${dcRefs.length})`,
      description: `${doctorProfile.professional_title} ${doctorProfile.full_name} referred ${dcRefs.map(r => r.test_name).join(', ')} to your diagnostic center.`,
      category: 'Incoming Referral',
      icon: 'clipboard-list',
      actionUrl: '/diagnostic-center/referrals',
      metadata: { referralIds: dcRefs.map(r => r.id), patientId }
    });
  }

  const testNamesSummary = createdRows.length === 1
    ? createdRows[0].test_name
    : `${createdRows.length} medical tests (${createdRows.slice(0, 2).map(r => r.test_name).join(', ')}${createdRows.length > 2 ? ', ...' : ''})`;

  const hasUnassignedCenter = createdRows.some(r => !r.diagnostic_center_id);
  await createNotification(supabase, {
    userId: patientId,
    title: `Test Referral from ${doctorProfile.professional_title} ${doctorProfile.full_name}`,
    description: hasUnassignedCenter
      ? `Requested: ${testNamesSummary}. Open Requested Tests to choose a Diagnostic Center or upload your report.`
      : `Requested: ${testNamesSummary}. Assigned to ${createdRows[0].diagnostic_center}.`,
    category: 'Test Referral',
    icon: 'clipboard-list',
    actionUrl: '/referrals',
    metadata: { referralIds: createdRows.map(r => r.id), referralGroupId: groupId }
  });

  return res.status(201).json({ referrals: createdRows });
}

async function handleSelectCenter(req, res) {
  const { supabase, user, profile } = await requireAuthenticatedUser(req);
  const { referralId, diagnosticCenterId } = req.body || {};

  if (!isValidUuid(referralId) || !isValidUuid(diagnosticCenterId)) {
    throw new ApiError(400, 'Valid referralId and diagnosticCenterId are required.');
  }

  const { data: referral, error: findErr } = await supabase
    .from('test_referrals')
    .select('*')
    .eq('id', referralId)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!referral || referral.patient_id !== user.id) {
    throw new ApiError(404, 'Test referral not found.');
  }
  if (referral.status !== 'pending') {
    throw new ApiError(409, `Cannot assign a diagnostic center when referral status is "${referral.status}".`);
  }
  if (referral.diagnostic_center_id) {
    throw new ApiError(409, 'A diagnostic center is already assigned to this referral.');
  }

  const [{ data: center, error: dcErr }, { data: centerProf }] = await Promise.all([
    supabase
      .from('diagnostic_centers')
      .select('user_id, center_name, center_code, verification_status')
      .eq('user_id', diagnosticCenterId)
      .eq('verification_status', 'approved')
      .maybeSingle(),
    supabase
      .from('profiles')
      .select('account_status')
      .eq('id', diagnosticCenterId)
      .maybeSingle()
  ]);

  if (dcErr) throw dcErr;
  if (!center || (centerProf?.account_status || 'active') !== 'active') {
    throw new ApiError(400, 'Selected diagnostic center is not verified and active.');
  }

  const now = new Date().toISOString();
  const { data: updated, error: updErr } = await supabase
    .from('test_referrals')
    .update({
      diagnostic_center_id: center.user_id,
      diagnostic_center: center.center_name,
      center_selected_at: now,
      updated_at: now
    })
    .eq('id', referralId)
    .select()
    .single();

  if (updErr) throw updErr;

  await supabase
    .from('diagnostic_center_patients')
    .upsert(
      {
        center_user_id: center.user_id,
        patient_id: user.id,
        source: 'patient_selected',
        created_by: user.id,
        updated_at: now
      },
      { onConflict: 'center_user_id,patient_id' }
    );

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: 'patient',
    action: 'referral_center_selected',
    entityType: 'test_referral',
    entityId: referralId,
    patientId: user.id,
    doctorId: referral.doctor_id,
    metadata: { diagnosticCenterId: center.user_id, centerName: center.center_name }
  });

  await createNotification(supabase, {
    userId: center.user_id,
    title: `Patient Selected Your Center: ${referral.test_name}`,
    description: `${profile?.full_name || 'A LabReportHub patient'} assigned their "${referral.test_name}" referral to your diagnostic center.`,
    category: 'Incoming Referral',
    icon: 'building',
    actionUrl: '/diagnostic-center/referrals',
    metadata: { referralId, patientId: user.id }
  });

  await createNotification(supabase, {
    userId: referral.doctor_id,
    title: `Diagnostic Center Selected: ${referral.test_name}`,
    description: `${profile?.full_name || 'Your patient'} selected ${center.center_name} for the ${referral.test_name} referral.`,
    category: 'Referral Update',
    icon: 'building',
    actionUrl: `/doctor/patients/${user.id}?tab=referrals`,
    metadata: { referralId, centerUserId: center.user_id }
  });

  return res.status(200).json({ referral: updated, diagnosticCenter: sanitizeDiagnosticCenterPublicInfo(center) });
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

  const { data: unpaidOrder } = await supabase
    .from('diagnostic_test_orders')
    .select('id, payment_status, due_amount')
    .eq('referral_id', referralId)
    .neq('order_status', 'cancelled')
    .maybeSingle();

  if (unpaidOrder && (unpaidOrder.payment_status !== 'fully_paid' || Number(unpaidOrder.due_amount) !== 0)) {
    throw new ApiError(403, 'Cannot submit report while linked diagnostic center order has an unpaid balance.');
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
      actionUrl: `/doctor/patients/${user.id}?tab=referrals`,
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

    // Sync linked diagnostic center order completion if report was uploaded
    await supabase
      .from('diagnostic_test_orders')
      .update({ order_status: 'completed', updated_at: now })
      .eq('referral_id', referralId)
      .eq('order_status', 'report_uploaded');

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

    await createNotification(supabase, {
      userId: referral.patient_id,
      title: `Doctor Review Note Added: ${referral.test_name}`,
      description: `${doctorProfile.professional_title} ${doctorProfile.full_name} added a clinical note to your ${referral.test_name} referral.`,
      category: 'Test Referral',
      icon: 'file',
      actionUrl: '/referrals',
      metadata: { referralId }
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

  if (!['pending', 'accepted', 'in_progress', 'result_uploaded'].includes(referral.status)) {
    throw new ApiError(409, `Cannot cancel a referral with status "${referral.status}".`);
  }

  const { data: linkedOrder } = await supabase
    .from('diagnostic_test_orders')
    .select('id, paid_amount, order_status')
    .eq('referral_id', referralId)
    .neq('order_status', 'cancelled')
    .maybeSingle();

  if (linkedOrder && Number(linkedOrder.paid_amount) > 0) {
    throw new ApiError(409, 'Cannot cancel this referral directly because payments have already been recorded at the diagnostic center.');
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

  if (linkedOrder) {
    await supabase
      .from('diagnostic_test_orders')
      .update({ order_status: 'cancelled', updated_at: now })
      .eq('id', linkedOrder.id);
  }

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
      if (action === 'select_center') return await handleSelectCenter(req, res);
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
