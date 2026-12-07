import {
  ApiError,
  createNotification,
  isValidUuid,
  requireActiveConnection,
  requireApprovedDiagnosticCenter,
  requireApprovedDoctor,
  requireAuthenticatedUser,
  sanitizeDiagnosticCenterPublicInfo,
  sanitizeDoctorPublicInfo,
  sendJsonError,
  writeAuditLog
} from '../_lib/authHelpers.js';

const VALID_METHODS = ['cash', 'card', 'mobile_banking', 'bank_transfer', 'online_gateway', 'other'];

function normalizeMoney(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return NaN;
  return Number(num.toFixed(2));
}

async function handleGetOrders(req, res) {
  const { supabase, user, profile } = await requireAuthenticatedUser(req);

  if (profile?.role === 'diagnostic_center') {
    await requireApprovedDiagnosticCenter(req);

    const [
      { data: refRows, error: refErr },
      { data: orderRows, error: ordErr },
      { data: txRows, error: txErr },
      { data: reportRows, error: repErr }
    ] = await Promise.all([
      supabase
        .from('test_referrals')
        .select(`
          *,
          referral_reports (
            id, medical_report_id, patient_note, created_at
          )
        `)
        .eq('diagnostic_center_id', user.id)
        .order('referral_date', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('diagnostic_test_orders')
        .select('*')
        .eq('center_user_id', user.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('diagnostic_payment_transactions')
        .select('*')
        .eq('center_user_id', user.id)
        .order('paid_at', { ascending: false }),
      supabase
        .from('medical_reports')
        .select('id, user_id, diagnostic_order_id, test_name, category, test_date, file_path, file_type, file_size, notes, created_at, test_results(*)')
        .eq('diagnostic_center_id', user.id)
        .order('created_at', { ascending: false })
    ]);

    if (refErr) throw refErr;
    if (ordErr) throw ordErr;
    if (txErr) throw txErr;
    if (repErr) throw repErr;

    const patientIds = Array.from(
      new Set([
        ...(refRows || []).map(r => r.patient_id),
        ...(orderRows || []).map(o => o.patient_id),
        ...(reportRows || []).map(r => r.user_id)
      ].filter(Boolean))
    );
    const doctorIds = Array.from(
      new Set([
        ...(refRows || []).map(r => r.doctor_id),
        ...(orderRows || []).map(o => o.doctor_id)
      ].filter(Boolean))
    );

    const patientMap = new Map();
    const doctorMap = new Map();

    if (patientIds.length > 0) {
      const { data: pats } = await supabase
        .from('profiles')
        .select('id, full_name, username, blood_group, phone')
        .in('id', patientIds);
      (pats || []).forEach(p => patientMap.set(p.id, p));
    }

    if (doctorIds.length > 0) {
      const { data: docs } = await supabase
        .from('doctor_profiles')
        .select('user_id, doctor_code, full_name, professional_title, specialization, country_of_practice, institution, professional_contact, bio, verification_status')
        .in('user_id', doctorIds);
      (docs || []).forEach(d => doctorMap.set(d.user_id, sanitizeDoctorPublicInfo(d)));
    }

    const txByOrder = new Map();
    (txRows || []).forEach(tx => {
      if (!txByOrder.has(tx.order_id)) txByOrder.set(tx.order_id, []);
      txByOrder.get(tx.order_id).push(tx);
    });

    const orderByReferral = new Map();
    const enrichedOrders = (orderRows || []).map(o => {
      const pat = patientMap.get(o.patient_id);
      const doc = o.doctor_id ? doctorMap.get(o.doctor_id) : null;
      const obj = {
        ...o,
        patientName: pat?.full_name || 'Patient',
        patientBloodGroup: pat?.blood_group || '',
        patientPhone: pat?.phone || '',
        doctor: doc || null,
        transactions: txByOrder.get(o.id) || []
      };
      if (o.referral_id && o.order_status !== 'cancelled') {
        orderByReferral.set(o.referral_id, obj);
      }
      return obj;
    });

    const enrichedReferrals = (refRows || []).map(r => {
      const pat = patientMap.get(r.patient_id);
      return {
        ...r,
        patientName: pat?.full_name || 'Patient',
        patientBloodGroup: pat?.blood_group || '',
        doctor: doctorMap.get(r.doctor_id) || null,
        order: orderByReferral.get(r.id) || null
      };
    });

    const enrichedReports = (reportRows || []).map(rep => {
      const pat = patientMap.get(rep.user_id);
      return {
        ...rep,
        patientName: pat?.full_name || 'Patient'
      };
    });

    return res.status(200).json({
      referrals: enrichedReferrals,
      orders: enrichedOrders,
      transactions: (txRows || []).map(t => ({
        ...t,
        patientName: patientMap.get(t.patient_id)?.full_name || 'Patient'
      })),
      uploadedReports: enrichedReports
    });
  }

  if (profile?.role === 'doctor') {
    await requireApprovedDoctor(req);
    const patientFilter = req.query?.patientId;
    if (patientFilter) {
      if (!isValidUuid(patientFilter)) throw new ApiError(400, 'Invalid patientId.');
      await requireActiveConnection(supabase, user.id, patientFilter);
    }

    const { data: activeConns } = await supabase
      .from('doctor_patient_connections')
      .select('patient_id')
      .eq('doctor_id', user.id)
      .eq('status', 'active');
    const activeIds = (activeConns || []).map(c => c.patient_id);
    if (activeIds.length === 0) {
      return res.status(200).json({ orders: [] });
    }

    const { data: orders, error } = await supabase
      .from('diagnostic_test_orders')
      .select('id, center_user_id, patient_id, referral_id, test_name, test_category, order_status, payment_status, medical_report_id, created_at, report_uploaded_at')
      .eq('doctor_id', user.id)
      .in('patient_id', patientFilter ? [patientFilter] : activeIds)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return res.status(200).json({ orders: orders || [] });
  }

  // Patient view: own orders & full receipt history across diagnostic centers
  const [
    { data: orders, error: ordErr },
    { data: transactions, error: txErr }
  ] = await Promise.all([
    supabase
      .from('diagnostic_test_orders')
      .select('*')
      .eq('patient_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('diagnostic_payment_transactions')
      .select('*')
      .eq('patient_id', user.id)
      .order('paid_at', { ascending: false })
  ]);

  if (ordErr) throw ordErr;
  if (txErr) throw txErr;

  const centerIds = Array.from(new Set((orders || []).map(o => o.center_user_id).filter(Boolean)));
  const centerMap = new Map();
  if (centerIds.length > 0) {
    const { data: dcs } = await supabase
      .from('diagnostic_centers')
      .select('user_id, center_code, center_name, address, city, country, phone, operating_hours, accreditation, description, verification_status')
      .in('user_id', centerIds);
    (dcs || []).forEach(c => centerMap.set(c.user_id, sanitizeDiagnosticCenterPublicInfo(c)));
  }

  const txByOrder = new Map();
  (transactions || []).forEach(tx => {
    if (!txByOrder.has(tx.order_id)) txByOrder.set(tx.order_id, []);
    txByOrder.get(tx.order_id).push(tx);
  });

  return res.status(200).json({
    orders: (orders || []).map(o => ({
      ...o,
      center: centerMap.get(o.center_user_id) || null,
      transactions: txByOrder.get(o.id) || []
    })),
    transactions: (transactions || []).map(t => ({
      ...t,
      center: centerMap.get(t.center_user_id) || null
    }))
  });
}

async function handleAcceptReferral(req, res) {
  const { supabase, user, diagnosticCenterProfile } = await requireApprovedDiagnosticCenter(req);
  const { referralId, status = 'accepted' } = req.body || {};

  if (!isValidUuid(referralId)) throw new ApiError(400, 'Valid referralId is required.');
  if (!['accepted', 'in_progress'].includes(status)) {
    throw new ApiError(400, 'Status must be accepted or in_progress.');
  }

  const { data: referral, error: findErr } = await supabase
    .from('test_referrals')
    .select('*')
    .eq('id', referralId)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!referral || referral.diagnostic_center_id !== user.id) {
    throw new ApiError(404, 'Referral not found for your diagnostic center.');
  }
  if (['completed', 'cancelled', 'result_uploaded'].includes(referral.status)) {
    throw new ApiError(409, `Referral is already ${referral.status.replace('_', ' ')} and cannot be reopened.`);
  }

  const now = new Date().toISOString();
  const updates = {
    status,
    updated_at: now
  };
  if (status === 'accepted') {
    updates.accepted_at = referral.accepted_at || now;
  } else {
    updates.accepted_at = referral.accepted_at || now;
    updates.in_progress_at = referral.in_progress_at || now;
  }

  const { data: updated, error: updErr } = await supabase
    .from('test_referrals')
    .update(updates)
    .eq('id', referralId)
    .select()
    .single();

  if (updErr) throw updErr;

  await supabase
    .from('diagnostic_center_patients')
    .upsert(
      {
        center_user_id: user.id,
        patient_id: referral.patient_id,
        source: referral.center_selected_at ? 'patient_selected' : 'referral',
        created_by: user.id,
        updated_at: now
      },
      { onConflict: 'center_user_id,patient_id' }
    );

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: 'diagnostic_center',
    action: `referral_${status}`,
    entityType: 'test_referral',
    entityId: referralId,
    patientId: referral.patient_id,
    doctorId: referral.doctor_id,
    metadata: { centerCode: diagnosticCenterProfile.center_code }
  });

  await createNotification(supabase, {
    userId: referral.patient_id,
    title: `Test Request ${status === 'accepted' ? 'Accepted' : 'In Progress'}: ${referral.test_name}`,
    description: `${diagnosticCenterProfile.center_name} updated your ${referral.test_name} referral to "${status.replace(/_/g, ' ')}".`,
    category: 'Diagnostic Center Update',
    icon: 'clipboard-list',
    actionUrl: '/referrals',
    metadata: { referralId, centerUserId: user.id }
  });

  return res.status(200).json({ referral: updated });
}

async function handleCreateOrder(req, res) {
  const { supabase, user, diagnosticCenterProfile } = await requireApprovedDiagnosticCenter(req);
  const {
    patientId,
    referralId = null,
    catalogTestId = null,
    testName,
    testCategory = 'General',
    totalPrice,
    initialPaidAmount = 0,
    paymentMethod = 'cash',
    transactionReference = '',
    clinicalNotes = '',
    patientNotes = ''
  } = req.body || {};

  let resolvedPatientId = patientId;
  let resolvedDoctorId = null;
  let resolvedTestName = String(testName || '').trim();
  let resolvedCategory = testCategory;
  let sourceType = 'walk_in_manual';
  let referralRow = null;

  if (referralId) {
    if (!isValidUuid(referralId)) throw new ApiError(400, 'Invalid referralId.');
    const { data: refRow, error: refErr } = await supabase
      .from('test_referrals')
      .select('*')
      .eq('id', referralId)
      .maybeSingle();

    if (refErr) throw refErr;
    if (!refRow || refRow.diagnostic_center_id !== user.id) {
      throw new ApiError(404, 'Assigned doctor referral not found for your diagnostic center.');
    }
    if (['completed', 'cancelled'].includes(refRow.status)) {
      throw new ApiError(409, `Cannot create order for a ${refRow.status} referral.`);
    }

    referralRow = refRow;
    resolvedPatientId = refRow.patient_id;
    resolvedDoctorId = refRow.doctor_id;
    resolvedTestName = resolvedTestName || refRow.test_name;
    resolvedCategory = refRow.test_category || resolvedCategory;
    sourceType = refRow.center_selected_at ? 'patient_selected_referral' : 'doctor_referral';
  }

  if (!isValidUuid(resolvedPatientId)) {
    throw new ApiError(400, 'A valid patient account is required.');
  }
  if (!resolvedTestName) {
    throw new ApiError(400, 'Diagnostic test name is required.');
  }

  const cleanTotal = normalizeMoney(totalPrice);
  const cleanInitialPaid = normalizeMoney(initialPaidAmount || 0);

  if (!Number.isFinite(cleanTotal) || cleanTotal <= 0) {
    throw new ApiError(400, 'Total test price must be greater than zero.');
  }
  if (!Number.isFinite(cleanInitialPaid) || cleanInitialPaid < 0) {
    throw new ApiError(400, 'Initial paid amount cannot be negative.');
  }
  if (cleanInitialPaid > cleanTotal) {
    throw new ApiError(400, 'Initial payment cannot exceed total test price.');
  }
  if (cleanInitialPaid > 0 && !VALID_METHODS.includes(paymentMethod)) {
    throw new ApiError(400, 'Invalid payment method.');
  }

  const { data: patProfile } = await supabase
    .from('profiles')
    .select('id, role, full_name')
    .eq('id', resolvedPatientId)
    .maybeSingle();

  if (!patProfile || patProfile.role !== 'patient') {
    throw new ApiError(404, 'Patient account not found.');
  }

  const now = new Date().toISOString();

  await supabase
    .from('diagnostic_center_patients')
    .upsert(
      {
        center_user_id: user.id,
        patient_id: resolvedPatientId,
        source: referralRow ? (referralRow.center_selected_at ? 'patient_selected' : 'referral') : 'walk_in',
        created_by: user.id,
        updated_at: now
      },
      { onConflict: 'center_user_id,patient_id' }
    );

  const { data: order, error: createErr } = await supabase
    .from('diagnostic_test_orders')
    .insert({
      center_user_id: user.id,
      patient_id: resolvedPatientId,
      referral_id: referralRow ? referralRow.id : null,
      doctor_id: resolvedDoctorId,
      catalog_test_id: isValidUuid(catalogTestId) ? catalogTestId : null,
      test_name: resolvedTestName,
      test_category: resolvedCategory,
      source_type: sourceType,
      order_status: 'pending_payment',
      total_price: cleanTotal,
      paid_amount: 0,
      payment_status: 'unpaid',
      clinical_notes: clinicalNotes?.trim() || null,
      patient_notes: patientNotes?.trim() || null
    })
    .select()
    .single();

  if (createErr) {
    if (createErr.code === '23505') {
      throw new ApiError(409, 'A diagnostic test order already exists for this referral.');
    }
    throw createErr;
  }

  let finalOrder = order;
  let initialTx = null;

  if (cleanInitialPaid > 0) {
    const { data: payRes, error: payErr } = await supabase.rpc('record_diagnostic_payment', {
      p_order_id: order.id,
      p_amount: cleanInitialPaid,
      p_payment_method: paymentMethod,
      p_transaction_reference: transactionReference?.trim() || null,
      p_notes: 'Initial order payment',
      p_recorded_by: user.id
    });
    if (payErr) {
      await supabase.from('diagnostic_test_orders').delete().eq('id', order.id).catch(() => {});
      throw payErr;
    }
    finalOrder = payRes?.order || finalOrder;
    initialTx = payRes?.transaction || null;
  }

  // Advance referral to in_progress / accepted cleanly when center sets up the test order
  if (referralRow && ['pending', 'accepted'].includes(referralRow.status)) {
    const nextRefStatus = cleanInitialPaid > 0 ? 'in_progress' : 'accepted';
    await supabase
      .from('test_referrals')
      .update({
        status: nextRefStatus,
        accepted_at: referralRow.accepted_at || now,
        in_progress_at: nextRefStatus === 'in_progress' ? (referralRow.in_progress_at || now) : referralRow.in_progress_at,
        updated_at: now
      })
      .eq('id', referralRow.id);
  }

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: 'diagnostic_center',
    action: 'diagnostic_order_created',
    entityType: 'diagnostic_test_order',
    entityId: finalOrder.id,
    patientId: resolvedPatientId,
    doctorId: resolvedDoctorId,
    metadata: {
      testName: resolvedTestName,
      totalPrice: cleanTotal,
      initialPaidAmount: cleanInitialPaid,
      paymentStatus: finalOrder.payment_status,
      sourceType
    }
  });

  await createNotification(supabase, {
    userId: resolvedPatientId,
    title: `Diagnostic Test Order Created: ${resolvedTestName}`,
    description:
      finalOrder.payment_status === 'fully_paid'
        ? `${diagnosticCenterProfile.center_name} logged "${resolvedTestName}" (Total: ${cleanTotal}, Fully Paid). Report upload unlocked once testing concludes.`
        : `${diagnosticCenterProfile.center_name} scheduled "${resolvedTestName}" (Total: ${cleanTotal}, Due: ${finalOrder.due_amount}). Report will publish once fully paid.`,
    category: 'Diagnostic Billing',
    icon: 'credit-card',
    actionUrl: '/referrals',
    metadata: { orderId: finalOrder.id, referralId: referralRow?.id || null }
  });

  return res.status(201).json({ order: finalOrder, transaction: initialTx });
}

async function handleRecordPayment(req, res) {
  const { supabase, user, diagnosticCenterProfile } = await requireApprovedDiagnosticCenter(req);
  const {
    orderId,
    amount,
    paymentMethod = 'cash',
    transactionReference = '',
    notes = ''
  } = req.body || {};

  if (!isValidUuid(orderId)) {
    throw new ApiError(400, 'Valid orderId is required.');
  }

  const cleanAmount = normalizeMoney(amount);
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    throw new ApiError(400, 'Payment amount must be greater than zero.');
  }
  if (!VALID_METHODS.includes(paymentMethod)) {
    throw new ApiError(400, 'Unsupported payment method.');
  }

  const { data: order, error: findErr } = await supabase
    .from('diagnostic_test_orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle();

  if (findErr) throw findErr;
  if (!order || order.center_user_id !== user.id) {
    throw new ApiError(404, 'Diagnostic test order not found for your center.');
  }

  const { data: rpcRes, error: rpcErr } = await supabase.rpc('record_diagnostic_payment', {
    p_order_id: orderId,
    p_amount: cleanAmount,
    p_payment_method: paymentMethod,
    p_transaction_reference: transactionReference?.trim() || null,
    p_notes: notes?.trim() || null,
    p_recorded_by: user.id
  });

  if (rpcErr) {
    throw new ApiError(rpcErr.code === '42501' ? 403 : 400, rpcErr.message || 'Could not record payment.');
  }

  const updatedOrder = rpcRes.order;
  const tx = rpcRes.transaction;

  // If referral was still pending/accepted, move to in_progress on payment activity
  if (order.referral_id) {
    const { data: refRow } = await supabase
      .from('test_referrals')
      .select('id, status, accepted_at')
      .eq('id', order.referral_id)
      .maybeSingle();
    if (refRow && ['pending', 'accepted'].includes(refRow.status)) {
      const now = new Date().toISOString();
      await supabase
        .from('test_referrals')
        .update({
          status: 'in_progress',
          accepted_at: refRow.accepted_at || now,
          in_progress_at: now,
          updated_at: now
        })
        .eq('id', refRow.id);
    }
  }

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: 'diagnostic_center',
    action: 'diagnostic_payment_recorded',
    entityType: 'diagnostic_payment_transaction',
    entityId: tx.id,
    patientId: order.patient_id,
    doctorId: order.doctor_id,
    metadata: {
      orderId,
      amount: cleanAmount,
      method: paymentMethod,
      receiptNumber: tx.receipt_number,
      newPaymentStatus: updatedOrder.payment_status,
      remainingDue: updatedOrder.due_amount
    }
  });

  await createNotification(supabase, {
    userId: order.patient_id,
    title:
      updatedOrder.payment_status === 'fully_paid'
        ? `Payment Completed: ${order.test_name}`
        : `Partial Payment Received: ${order.test_name}`,
    description:
      updatedOrder.payment_status === 'fully_paid'
        ? `${diagnosticCenterProfile.center_name} recorded ${cleanAmount} (${tx.receipt_number}). Your order is now Fully Paid and unlocked for report upload.`
        : `${diagnosticCenterProfile.center_name} recorded ${cleanAmount} (${tx.receipt_number}). Remaining due balance: ${updatedOrder.due_amount}.`,
    category: 'Payment Receipt',
    icon: 'check',
    actionUrl: '/referrals',
    metadata: { orderId, receiptNumber: tx.receipt_number, paymentStatus: updatedOrder.payment_status }
  });

  return res.status(200).json({ order: updatedOrder, transaction: tx });
}

async function handleUploadDiagnosticReport(req, res) {
  const { supabase, user, diagnosticCenterProfile } = await requireApprovedDiagnosticCenter(req);
  const {
    orderId,
    testName,
    category,
    testDate,
    doctorName,
    notes,
    storagePath,
    fileType = 'PDF',
    fileSize = 'N/A',
    parameters = []
  } = req.body || {};

  if (!isValidUuid(orderId)) {
    throw new ApiError(400, 'Valid orderId is required.');
  }
  if (!testDate || !/^\d{4}-\d{2}-\d{2}$/.test(testDate)) {
    throw new ApiError(400, 'Valid testDate (YYYY-MM-DD) is required.');
  }
  const todayIso = new Date().toISOString().slice(0, 10);
  if (testDate > todayIso) {
    throw new ApiError(400, 'Test date cannot be in the future.');
  }

  const { data: order, error: ordErr } = await supabase
    .from('diagnostic_test_orders')
    .select('*')
    .eq('id', orderId)
    .maybeSingle();

  if (ordErr) throw ordErr;
  if (!order || order.center_user_id !== user.id) {
    throw new ApiError(404, 'Diagnostic test order not found for your center.');
  }
  if (order.order_status === 'cancelled') {
    throw new ApiError(409, 'Cannot upload report for a cancelled order.');
  }
  if (order.medical_report_id) {
    throw new ApiError(409, 'A diagnostic report has already been uploaded for this test order.');
  }
  if (order.payment_status !== 'fully_paid' || Number(order.due_amount) !== 0) {
    throw new ApiError(
      403,
      `Report upload blocked: payment must be Fully Paid before uploading reports (remaining due: ${order.due_amount}).`
    );
  }

  const expectedPrefix = `${order.patient_id}/diagnostic/${user.id}/${order.id}/`;
  if (!storagePath || !String(storagePath).startsWith(expectedPrefix) || String(storagePath).includes('..')) {
    throw new ApiError(400, 'Invalid private diagnostic storage path.');
  }

  const folderPath = storagePath.slice(0, storagePath.lastIndexOf('/'));
  const objectName = storagePath.slice(storagePath.lastIndexOf('/') + 1);
  const { data: listed } = await supabase.storage.from('medical-reports').list(folderPath, { search: objectName });
  if (!listed || !listed.some(f => f.name === objectName)) {
    throw new ApiError(400, 'Uploaded report file could not be verified in private storage.');
  }

  const finalTestName = String(testName || order.test_name).trim();
  const finalCategory = String(category || order.test_category || 'General').trim();

  let referringDoctorName = doctorName?.trim() || null;
  if (!referringDoctorName && order.doctor_id) {
    const { data: docProf } = await supabase
      .from('doctor_profiles')
      .select('professional_title, full_name')
      .eq('user_id', order.doctor_id)
      .maybeSingle();
    if (docProf) {
      referringDoctorName = `${docProf.professional_title} ${docProf.full_name}`;
    }
  }

  const { data: reportRow, error: repErr } = await supabase
    .from('medical_reports')
    .insert({
      user_id: order.patient_id,
      uploaded_by: user.id,
      diagnostic_center_id: user.id,
      diagnostic_order_id: order.id,
      test_name: finalTestName,
      short_name: finalTestName.split(' ')[0],
      category: finalCategory,
      test_date: testDate,
      diagnostic_center: diagnosticCenterProfile.center_name,
      doctor: referringDoctorName,
      notes: notes?.trim() || null,
      file_path: storagePath,
      file_type: ['PDF', 'Image'].includes(fileType) ? fileType : 'PDF',
      file_size: fileSize || 'N/A',
      ocr_status: 'verified'
    })
    .select()
    .single();

  if (repErr) {
    await supabase.storage.from('medical-reports').remove([storagePath]).catch(() => {});
    throw repErr;
  }

  try {
    if (Array.isArray(parameters) && parameters.length > 0) {
      const validParams = parameters
        .filter(p => p?.name && String(p.result ?? '').trim() !== '')
        .map(p => ({
          user_id: order.patient_id,
          report_id: reportRow.id,
          parameter_name: String(p.name).trim(),
          parameter_key: String(p.key || p.name).toLowerCase().replace(/\s+/g, '_'),
          result_value: String(p.result).trim(),
          numeric_value: Number.isFinite(Number(p.result)) ? Number(p.result) : null,
          unit: String(p.unit || '').trim() || '-',
          reference_range: String(p.reference || '').trim() || null,
          status: ['Normal', 'Low', 'High', 'Borderline', 'Insufficient', 'Abnormal', 'Pending', 'Verified'].includes(p.status)
            ? p.status
            : 'Verified'
        }));

      if (validParams.length > 0) {
        const { error: paramErr } = await supabase.from('test_results').insert(validParams);
        if (paramErr) throw paramErr;
      }
    }

    const now = new Date().toISOString();
    const { data: updatedOrder, error: updOrdErr } = await supabase
      .from('diagnostic_test_orders')
      .update({
        medical_report_id: reportRow.id,
        order_status: 'report_uploaded',
        report_uploaded_at: now,
        updated_at: now
      })
      .eq('id', order.id)
      .select()
      .single();

    if (updOrdErr) throw updOrdErr;

    if (order.referral_id) {
      const { error: linkRefErr } = await supabase
        .from('referral_reports')
        .insert({
          referral_id: order.referral_id,
          medical_report_id: reportRow.id,
          patient_id: order.patient_id,
          uploaded_by: user.id,
          patient_note: `Uploaded by ${diagnosticCenterProfile.center_name}`
        });
      if (linkRefErr && linkRefErr.code !== '23505') throw linkRefErr;

      await supabase
        .from('test_referrals')
        .update({
          status: 'result_uploaded',
          result_submitted_at: now,
          updated_at: now
        })
        .eq('id', order.referral_id)
        .in('status', ['pending', 'accepted', 'in_progress']);

      if (order.doctor_id) {
        const { data: activeConn } = await supabase
          .from('doctor_patient_connections')
          .select('id')
          .eq('doctor_id', order.doctor_id)
          .eq('patient_id', order.patient_id)
          .eq('status', 'active')
          .maybeSingle();

        if (activeConn) {
          await createNotification(supabase, {
            userId: order.doctor_id,
            title: `Diagnostic Report Ready: ${finalTestName}`,
            description: `${diagnosticCenterProfile.center_name} uploaded the verified diagnostic report for your connected patient. Open their profile to review.`,
            category: 'Referral Result',
            icon: 'file-check',
            actionUrl: `/doctor/patients/${order.patient_id}?tab=referrals`,
            metadata: { referralId: order.referral_id, reportId: reportRow.id, patientId: order.patient_id }
          });
        }
      }
    }

    await writeAuditLog(supabase, {
      actorId: user.id,
      actorRole: 'diagnostic_center',
      action: 'diagnostic_report_uploaded',
      entityType: 'medical_report',
      entityId: reportRow.id,
      patientId: order.patient_id,
      doctorId: order.doctor_id,
      metadata: {
        orderId: order.id,
        referralId: order.referral_id,
        testName: finalTestName
      }
    });

    await createNotification(supabase, {
      userId: order.patient_id,
      title: `New Lab Report Published: ${finalTestName}`,
      description: `${diagnosticCenterProfile.center_name} uploaded your ${finalTestName} report to your medical vault.`,
      category: 'New Lab Report',
      icon: 'file-text',
      actionUrl: `/reports/${reportRow.id}`,
      metadata: { reportId: reportRow.id, orderId: order.id }
    });

    return res.status(201).json({ report: reportRow, order: updatedOrder });
  } catch (err) {
    await supabase.from('medical_reports').delete().eq('id', reportRow.id).catch(() => {});
    await supabase.storage.from('medical-reports').remove([storagePath]).catch(() => {});
    throw err;
  }
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      return await handleGetOrders(req, res);
    }

    if (req.method === 'POST') {
      const action = req.body?.action;
      if (action === 'accept_referral') return await handleAcceptReferral(req, res);
      if (action === 'create_order') return await handleCreateOrder(req, res);
      if (action === 'record_payment') return await handleRecordPayment(req, res);
      if (action === 'upload_report') return await handleUploadDiagnosticReport(req, res);
      throw new ApiError(400, 'Unsupported diagnostic order action.');
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return sendJsonError(res, err, 'Diagnostic test order operation failed.');
  }
}
