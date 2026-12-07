import crypto from 'crypto';
import { getPublicAuthClient, getServiceRoleClient } from '../_lib/supabaseServer.js';
import {
  ApiError,
  createNotification,
  generateDiagnosticCenterCode,
  isValidUuid,
  requireApprovedDiagnosticCenter,
  requireAuthenticatedUser,
  sanitizeDiagnosticCenterPublicInfo,
  sendJsonError,
  writeAuditLog
} from '../_lib/authHelpers.js';

const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

function maskEmail(email) {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  if (local.length <= 2) return `${local[0] || '*'}*@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}

async function handleRegisterCenter(req, res) {
  const {
    email,
    password,
    centerName,
    registrationNumber,
    address,
    city,
    country,
    phone,
    contactEmail,
    operatingHours,
    accreditation,
    description
  } = req.body || {};

  if (
    !email?.trim() ||
    !password ||
    password.length < 6 ||
    !centerName?.trim() ||
    !registrationNumber?.trim() ||
    !address?.trim() ||
    !country?.trim() ||
    !phone?.trim()
  ) {
    throw new ApiError(
      400,
      'Please complete all required diagnostic center registration fields and a password of at least 6 characters.'
    );
  }

  const normalizedEmail = email.trim().toLowerCase();
  const publicAuth = getPublicAuthClient();
  const serviceClient = getServiceRoleClient();

  const { data: authData, error: signUpError } = await publicAuth.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      data: {
        full_name: centerName.trim()
      }
    }
  });

  if (signUpError) {
    throw new ApiError(400, signUpError.message || 'Unable to register diagnostic center account.');
  }

  if (!authData?.user || (Array.isArray(authData.user.identities) && authData.user.identities.length === 0)) {
    throw new ApiError(409, 'An account with this email address already exists.');
  }

  const userId = authData.user.id;
  const centerCode = generateDiagnosticCenterCode();

  try {
    const { error: profErr } = await serviceClient
      .from('profiles')
      .upsert(
        {
          id: userId,
          full_name: centerName.trim(),
          username: normalizedEmail.split('@')[0],
          phone: phone.trim(),
          address: address.trim(),
          role: 'diagnostic_center',
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      );

    if (profErr) throw profErr;

    const { data: center, error: dcErr } = await serviceClient
      .from('diagnostic_centers')
      .insert({
        user_id: userId,
        center_code: centerCode,
        center_name: centerName.trim(),
        registration_number: registrationNumber.trim(),
        address: address.trim(),
        city: city?.trim() || null,
        country: country.trim(),
        phone: phone.trim(),
        contact_email: (contactEmail || normalizedEmail).trim().toLowerCase(),
        operating_hours: operatingHours?.trim() || null,
        accreditation: accreditation?.trim() || null,
        description: description?.trim() || null,
        verification_status: 'pending_verification'
      })
      .select()
      .single();

    if (dcErr) throw dcErr;

    await writeAuditLog(serviceClient, {
      actorId: userId,
      actorRole: 'diagnostic_center',
      action: 'diagnostic_center_registered',
      entityType: 'diagnostic_center',
      entityId: center.id,
      metadata: {
        centerCode,
        country: country.trim(),
        verificationStatus: 'pending_verification'
      }
    });

    return res.status(201).json({
      user: authData.user,
      session: authData.session || null,
      confirmationPending: !authData.session,
      diagnosticCenter: {
        id: center.id,
        centerCode: center.center_code,
        centerName: center.center_name,
        verificationStatus: center.verification_status
      }
    });
  } catch (err) {
    await serviceClient.auth.admin.deleteUser(userId).catch(() => {});
    throw err;
  }
}

async function handleDirectory(req, res) {
  const { supabase } = await requireAuthenticatedUser(req);
  const { data: centers, error } = await supabase
    .from('diagnostic_centers')
    .select('user_id, center_code, center_name, address, city, country, phone, contact_email, operating_hours, accreditation, description, verification_status')
    .eq('verification_status', 'approved')
    .order('center_name', { ascending: true });

  if (error) throw error;

  let activeCenters = centers || [];
  if (activeCenters.length > 0) {
    const { data: profs } = await supabase
      .from('profiles')
      .select('id, account_status')
      .in('id', activeCenters.map(c => c.user_id));
    const activeSet = new Set(
      (profs || []).filter(p => (p.account_status || 'active') === 'active').map(p => p.id)
    );
    activeCenters = activeCenters.filter(c => activeSet.has(c.user_id));
  }

  let catalogByCenter = {};
  if (req.query?.includeCatalog === '1' && activeCenters.length > 0) {
    const { data: catalogRows } = await supabase
      .from('diagnostic_test_catalog')
      .select('id, center_user_id, test_name, test_category, base_price, turnaround_hours, preparation_notes')
      .eq('is_active', true)
      .in('center_user_id', activeCenters.map(c => c.user_id))
      .order('test_name', { ascending: true });

    (catalogRows || []).forEach(item => {
      if (!catalogByCenter[item.center_user_id]) catalogByCenter[item.center_user_id] = [];
      catalogByCenter[item.center_user_id].push(item);
    });
  }

  return res.status(200).json({
    centers: activeCenters.map(c => ({
      ...sanitizeDiagnosticCenterPublicInfo(c),
      catalog: catalogByCenter[c.user_id] || []
    }))
  });
}

async function handleSearchAndListPatients(req, res) {
  const { supabase, user } = await requireApprovedDiagnosticCenter(req);
  const q = String(req.query?.q || '').trim();

  // Always load patients explicitly associated with this center
  const { data: links, error: linkErr } = await supabase
    .from('diagnostic_center_patients')
    .select('*')
    .eq('center_user_id', user.id)
    .order('created_at', { ascending: false });

  if (linkErr) throw linkErr;

  const linkedIds = new Set((links || []).map(l => l.patient_id));
  const candidateMap = new Map();
  const matchedIds = new Set();

  if (linkedIds.size > 0) {
    const { data: linkedProfiles } = await supabase
      .from('profiles')
      .select('id, full_name, username, blood_group, phone, address')
      .eq('role', 'patient')
      .in('id', Array.from(linkedIds));
    (linkedProfiles || []).forEach(p => candidateMap.set(p.id, p));
  }

  // Optional database search to match existing LabReportHub patients by name/username/phone/email
  if (q.length >= 2) {
    if (q.includes('@')) {
      const { data: emailMatchId } = await supabase.rpc('find_patient_id_by_email', { p_email: q });
      if (emailMatchId) {
        matchedIds.add(emailMatchId);
        const { data: exactProf } = await supabase
          .from('profiles')
          .select('id, full_name, username, blood_group, phone')
          .eq('id', emailMatchId)
          .eq('role', 'patient')
          .maybeSingle();
        if (exactProf && !candidateMap.has(exactProf.id)) {
          candidateMap.set(exactProf.id, exactProf);
        }
      }
    }

    const sanitized = q.replace(/[%_,]/g, ' ').trim();
    if (sanitized.length >= 2) {
      const { data: nameMatches } = await supabase
        .from('profiles')
        .select('id, full_name, username, blood_group, phone')
        .eq('role', 'patient')
        .or(`full_name.ilike.%${sanitized}%,username.ilike.%${sanitized}%,phone.ilike.%${sanitized}%`)
        .limit(20);
      (nameMatches || []).forEach(p => {
        matchedIds.add(p.id);
        if (!candidateMap.has(p.id)) candidateMap.set(p.id, p);
      });
    }
  }

  // Load center order & outstanding balance aggregates for associated patients ONLY
  const { data: centerOrders } = await supabase
    .from('diagnostic_test_orders')
    .select('patient_id, total_price, paid_amount, due_amount, payment_status, order_status')
    .eq('center_user_id', user.id);

  const statsMap = new Map();
  (centerOrders || []).forEach(o => {
    const cur = statsMap.get(o.patient_id) || { orderCount: 0, totalBilled: 0, totalPaid: 0, totalDue: 0 };
    if (o.order_status !== 'cancelled') {
      cur.orderCount += 1;
      cur.totalBilled += Number(o.total_price || 0);
      cur.totalPaid += Number(o.paid_amount || 0);
      cur.totalDue += Number(o.due_amount || 0);
    }
    statsMap.set(o.patient_id, cur);
  });

  const qLower = q.toLowerCase();
  const patients = Array.from(candidateMap.values())
    .filter(p => {
      if (!qLower) return linkedIds.has(p.id);
      return (
        matchedIds.has(p.id) ||
        (p.full_name || '').toLowerCase().includes(qLower) ||
        (p.username || '').toLowerCase().includes(qLower) ||
        (p.phone || '').toLowerCase().includes(qLower)
      );
    })
    .map(p => {
      const linkRow = (links || []).find(l => l.patient_id === p.id);
      const isLinked = linkedIds.has(p.id);
      const st = isLinked ? (statsMap.get(p.id) || { orderCount: 0, totalBilled: 0, totalPaid: 0, totalDue: 0 }) : null;
      return {
        id: p.id,
        fullName: p.full_name,
        username: p.username || '',
        bloodGroup: p.blood_group || '',
        phone: isLinked ? (p.phone || '') : '',
        address: isLinked ? (p.address || '') : '',
        isLinkedToCenter: isLinked,
        linkSource: linkRow?.source || null,
        stats: st
      };
    });

  return res.status(200).json({ patients });
}

async function handleGetCenterOverview(req, res) {
  const { supabase, user, profile, diagnosticCenterProfile } = await requireAuthenticatedUser(req);
  if (profile?.role !== 'diagnostic_center' || !diagnosticCenterProfile) {
    throw new ApiError(403, 'Diagnostic center profile required.');
  }

  if (diagnosticCenterProfile.verification_status !== 'approved') {
    return res.status(200).json({
      centerProfile: diagnosticCenterProfile,
      overview: null,
      catalog: []
    });
  }

  const [
    { count: linkedPatientsCount },
    { data: refRows },
    { data: orderRows },
    { data: txRows },
    { count: uploadedReportsCount },
    { data: catalogRows },
    { data: recentActivity }
  ] = await Promise.all([
    supabase
      .from('diagnostic_center_patients')
      .select('id', { count: 'exact', head: true })
      .eq('center_user_id', user.id),
    supabase
      .from('test_referrals')
      .select('id, status')
      .eq('diagnostic_center_id', user.id),
    supabase
      .from('diagnostic_test_orders')
      .select('id, total_price, paid_amount, due_amount, payment_status, order_status')
      .eq('center_user_id', user.id),
    supabase
      .from('diagnostic_payment_transactions')
      .select('id, amount, paid_at')
      .eq('center_user_id', user.id),
    supabase
      .from('medical_reports')
      .select('id', { count: 'exact', head: true })
      .eq('diagnostic_center_id', user.id),
    supabase
      .from('diagnostic_test_catalog')
      .select('*')
      .eq('center_user_id', user.id)
      .order('test_name', { ascending: true }),
    supabase
      .from('audit_logs')
      .select('id, action, entity_type, entity_id, created_at, metadata')
      .eq('actor_id', user.id)
      .order('created_at', { ascending: false })
      .limit(12)
  ]);

  const activeOrders = (orderRows || []).filter(o => o.order_status !== 'cancelled');
  const totalBilledAmount = activeOrders.reduce((sum, o) => sum + Number(o.total_price || 0), 0);
  const totalCollectedAmount = (txRows || []).reduce((sum, t) => sum + Number(t.amount || 0), 0);
  const totalDueAmount = activeOrders.reduce((sum, o) => sum + Number(o.due_amount || 0), 0);

  return res.status(200).json({
    centerProfile: diagnosticCenterProfile,
    catalog: catalogRows || [],
    overview: {
      linkedPatientsCount: linkedPatientsCount || 0,
      pendingReferralsCount: (refRows || []).filter(r => ['pending', 'accepted', 'in_progress'].includes(r.status)).length,
      totalReferralsCount: (refRows || []).length,
      activeOrdersCount: activeOrders.length,
      unpaidOrPartialCount: activeOrders.filter(o => o.payment_status !== 'fully_paid').length,
      readyForUploadCount: activeOrders.filter(o => o.payment_status === 'fully_paid' && o.order_status !== 'report_uploaded' && o.order_status !== 'completed').length,
      uploadedReportsCount: uploadedReportsCount || 0,
      totalBilledAmount: Number(totalBilledAmount.toFixed(2)),
      totalCollectedAmount: Number(totalCollectedAmount.toFixed(2)),
      totalDueAmount: Number(totalDueAmount.toFixed(2)),
      recentActivity: recentActivity || []
    }
  });
}

async function handleUpdateCenterProfile(req, res) {
  const { supabase, user, profile, diagnosticCenterProfile } = await requireAuthenticatedUser(req);
  if (profile?.role !== 'diagnostic_center' || !diagnosticCenterProfile) {
    throw new ApiError(403, 'Diagnostic center profile required.');
  }

  const {
    centerName,
    address,
    city,
    country,
    phone,
    contactEmail,
    operatingHours,
    accreditation,
    description
  } = req.body || {};

  const updates = {
    updated_at: new Date().toISOString()
  };
  if (centerName !== undefined) {
    if (!String(centerName).trim()) throw new ApiError(400, 'Center name is required.');
    updates.center_name = String(centerName).trim();
  }
  if (address !== undefined) {
    if (!String(address).trim()) throw new ApiError(400, 'Center address is required.');
    updates.address = String(address).trim();
  }
  if (city !== undefined) updates.city = city ? String(city).trim() : null;
  if (country !== undefined) {
    if (!String(country).trim()) throw new ApiError(400, 'Country is required.');
    updates.country = String(country).trim();
  }
  if (phone !== undefined) {
    if (!String(phone).trim()) throw new ApiError(400, 'Contact phone is required.');
    updates.phone = String(phone).trim();
  }
  if (contactEmail !== undefined) updates.contact_email = contactEmail ? String(contactEmail).trim().toLowerCase() : null;
  if (operatingHours !== undefined) updates.operating_hours = operatingHours ? String(operatingHours).trim() : null;
  if (accreditation !== undefined) updates.accreditation = accreditation ? String(accreditation).trim() : null;
  if (description !== undefined) updates.description = description ? String(description).trim() : null;

  const { data: updated, error } = await supabase
    .from('diagnostic_centers')
    .update(updates)
    .eq('user_id', user.id)
    .select()
    .single();

  if (error) throw error;

  if (updates.center_name || updates.phone || updates.address) {
    const pUpd = { updated_at: new Date().toISOString() };
    if (updates.center_name) pUpd.full_name = updates.center_name;
    if (updates.phone) pUpd.phone = updates.phone;
    if (updates.address) pUpd.address = updates.address;
    await supabase.from('profiles').update(pUpd).eq('id', user.id);
  }

  return res.status(200).json({ centerProfile: updated });
}

async function handleCreatePatientByCenter(req, res) {
  const { supabase, user, diagnosticCenterProfile } = await requireApprovedDiagnosticCenter(req);
  const {
    fullName,
    email,
    phone,
    address,
    bloodGroup,
    notes
  } = req.body || {};

  if (!fullName?.trim() || !email?.trim()) {
    throw new ApiError(400, 'Patient full name and email address are required.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new ApiError(400, 'Please enter a valid patient email address.');
  }

  if (bloodGroup && !VALID_BLOOD_GROUPS.includes(bloodGroup)) {
    throw new ApiError(400, `Invalid blood group. Allowed: ${VALID_BLOOD_GROUPS.join(', ')}`);
  }

  // Check whether an account with this email already exists
  const { data: existingPatientId } = await supabase.rpc('find_patient_id_by_email', {
    p_email: normalizedEmail
  });

  if (existingPatientId) {
    await supabase
      .from('diagnostic_center_patients')
      .upsert(
        {
          center_user_id: user.id,
          patient_id: existingPatientId,
          source: 'center_registration',
          created_by: user.id,
          notes: notes?.trim() || null,
          updated_at: new Date().toISOString()
        },
        { onConflict: 'center_user_id,patient_id' }
      );

    const { data: existingProfile } = await supabase
      .from('profiles')
      .select('id, full_name, username, blood_group, phone, address')
      .eq('id', existingPatientId)
      .single();

    return res.status(200).json({
      alreadyExisted: true,
      patient: {
        id: existingProfile.id,
        fullName: existingProfile.full_name,
        username: existingProfile.username || '',
        bloodGroup: existingProfile.blood_group || '',
        phone: existingProfile.phone || '',
        address: existingProfile.address || '',
        maskedEmail: maskEmail(normalizedEmail),
        isLinkedToCenter: true,
        linkSource: 'center_registration'
      }
    });
  }

  // Ensure email doesn't collide with non-patient account (doctor/admin/center)
  const tempPassword = crypto.randomBytes(18).toString('base64url') + '!A9';
  const { data: createdAuth, error: authCreateErr } = await supabase.auth.admin.createUser({
    email: normalizedEmail,
    password: tempPassword,
    email_confirm: true,
    user_metadata: {
      full_name: fullName.trim()
    }
  });

  if (authCreateErr) {
    if (String(authCreateErr.message || '').toLowerCase().includes('already')) {
      throw new ApiError(409, 'An account with this email address already exists under another role and cannot be re-created as a patient.');
    }
    throw new ApiError(400, authCreateErr.message || 'Unable to create patient account.');
  }

  const newPatientId = createdAuth.user.id;
  try {
    const { data: patProfile, error: profErr } = await supabase
      .from('profiles')
      .upsert(
        {
          id: newPatientId,
          full_name: fullName.trim(),
          username: normalizedEmail.split('@')[0],
          phone: phone?.trim() || null,
          address: address?.trim() || null,
          blood_group: bloodGroup || null,
          role: 'patient',
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      )
      .select('id, full_name, username, blood_group, phone, address')
      .single();

    if (profErr) throw profErr;

    await supabase
      .from('diagnostic_center_patients')
      .insert({
        center_user_id: user.id,
        patient_id: newPatientId,
        source: 'center_registration',
        created_by: user.id,
        notes: notes?.trim() || null
      });

    await writeAuditLog(supabase, {
      actorId: user.id,
      actorRole: 'diagnostic_center',
      action: 'center_created_patient',
      entityType: 'patient_profile',
      entityId: newPatientId,
      patientId: newPatientId,
      metadata: {
        centerCode: diagnosticCenterProfile.center_code
      }
    });

    await createNotification(supabase, {
      userId: newPatientId,
      title: `Patient Account Created at ${diagnosticCenterProfile.center_name}`,
      description: 'Your LabReportHub patient record was registered by an accredited diagnostic center. Use "Forgot Password" on the sign-in page with this email to set your personal password.',
      category: 'Account Created',
      icon: 'user',
      actionUrl: '/dashboard',
      metadata: { centerUserId: user.id }
    });

    return res.status(201).json({
      alreadyExisted: false,
      patient: {
        id: patProfile.id,
        fullName: patProfile.full_name,
        username: patProfile.username || '',
        bloodGroup: patProfile.blood_group || '',
        phone: patProfile.phone || '',
        address: patProfile.address || '',
        maskedEmail: maskEmail(normalizedEmail),
        isLinkedToCenter: true,
        linkSource: 'center_registration'
      }
    });
  } catch (err) {
    await supabase.auth.admin.deleteUser(newPatientId).catch(() => {});
    throw err;
  }
}

async function handleSaveCatalogTest(req, res) {
  const { supabase, user } = await requireApprovedDiagnosticCenter(req);
  const { id, testName, testCategory, basePrice, turnaroundHours, preparationNotes, isActive = true } = req.body || {};

  if (!testName?.trim()) {
    throw new ApiError(400, 'Test name is required.');
  }
  const priceNum = Number(basePrice);
  if (!Number.isFinite(priceNum) || priceNum <= 0) {
    throw new ApiError(400, 'Base price must be greater than zero.');
  }

  const payload = {
    center_user_id: user.id,
    test_name: testName.trim(),
    test_category: testCategory?.trim() || 'General',
    base_price: Number(priceNum.toFixed(2)),
    turnaround_hours: turnaroundHours ? Number(turnaroundHours) : null,
    preparation_notes: preparationNotes?.trim() || null,
    is_active: Boolean(isActive),
    updated_at: new Date().toISOString()
  };

  if (id) {
    if (!isValidUuid(id)) throw new ApiError(400, 'Invalid catalog item ID.');
    const { data, error } = await supabase
      .from('diagnostic_test_catalog')
      .update(payload)
      .eq('id', id)
      .eq('center_user_id', user.id)
      .select()
      .single();
    if (error) throw error;
    return res.status(200).json({ item: data });
  }

  const { data, error } = await supabase
    .from('diagnostic_test_catalog')
    .insert(payload)
    .select()
    .single();
  if (error) {
    if (error.code === '23505') throw new ApiError(409, 'A catalog test with that name already exists.');
    throw error;
  }
  return res.status(201).json({ item: data });
}

async function handleDeleteCatalogTest(req, res) {
  const { supabase, user } = await requireApprovedDiagnosticCenter(req);
  const { id } = req.body || {};
  if (!isValidUuid(id)) throw new ApiError(400, 'Valid catalog item ID is required.');

  const { error } = await supabase
    .from('diagnostic_test_catalog')
    .delete()
    .eq('id', id)
    .eq('center_user_id', user.id);

  if (error) throw error;
  return res.status(200).json({ deleted: true });
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const action = req.query?.action;
      if (action === 'directory') return await handleDirectory(req, res);
      if (action === 'patients') return await handleSearchAndListPatients(req, res);
      return await handleGetCenterOverview(req, res);
    }

    if (req.method === 'PATCH') {
      return await handleUpdateCenterProfile(req, res);
    }

    if (req.method === 'POST') {
      const action = req.body?.action;
      if (action === 'register') return await handleRegisterCenter(req, res);
      if (action === 'create_patient') return await handleCreatePatientByCenter(req, res);
      if (action === 'save_catalog_test') return await handleSaveCatalogTest(req, res);
      if (action === 'delete_catalog_test') return await handleDeleteCatalogTest(req, res);
      throw new ApiError(400, 'Unsupported diagnostic center action.');
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return sendJsonError(res, err, 'Diagnostic center operation failed.');
  }
}
