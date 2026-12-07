import { getPublicAuthClient, getServiceRoleClient } from '../_lib/supabaseServer.js';
import adminDoctorsHandler from '../_lib/adminDoctorsHandler.js';
import {
  ApiError,
  createNotification,
  generateDiagnosticCenterCode,
  generateDoctorCode,
  isValidUuid,
  requireActiveAdmin,
  requireAuthenticatedUser,
  sendJsonError,
  writeAuditLog
} from '../_lib/authHelpers.js';

const VALID_ROLES = ['patient', 'doctor', 'diagnostic_center', 'admin'];
const VALID_ACCOUNT_STATUSES = ['active', 'suspended', 'deactivated'];

const MUTABLE_ENTITIES = {
  reports: {
    table: 'medical_reports',
    orderBy: 'created_at',
    allowedFields: ['user_id', 'test_name', 'short_name', 'category', 'test_date', 'diagnostic_center', 'doctor', 'notes', 'ocr_status']
  },
  connections: {
    table: 'doctor_patient_connections',
    orderBy: 'created_at',
    allowedFields: ['doctor_id', 'patient_id', 'status', 'requested_by', 'initiated_by_user_id', 'request_note', 'revocation_reason']
  },
  prescriptions: {
    table: 'prescriptions',
    orderBy: 'created_at',
    allowedFields: ['patient_id', 'doctor_id', 'title', 'prescription_date', 'follow_up_date', 'notes', 'status']
  },
  referrals: {
    table: 'test_referrals',
    orderBy: 'created_at',
    allowedFields: ['patient_id', 'doctor_id', 'diagnostic_center_id', 'test_name', 'test_category', 'instructions', 'diagnostic_center', 'referral_date', 'recommended_date', 'doctor_notes', 'status', 'cancellation_reason']
  },
  catalog: {
    table: 'diagnostic_test_catalog',
    orderBy: 'created_at',
    allowedFields: ['center_user_id', 'test_name', 'test_category', 'base_price', 'turnaround_hours', 'preparation_notes', 'is_active']
  },
  orders: {
    table: 'diagnostic_test_orders',
    orderBy: 'created_at',
    allowedFields: ['center_user_id', 'patient_id', 'referral_id', 'doctor_id', 'catalog_test_id', 'test_name', 'test_category', 'source_type', 'order_status', 'total_price', 'clinical_notes', 'patient_notes']
  },
  vaccines: {
    table: 'vaccine_records',
    orderBy: 'created_at',
    allowedFields: ['user_id', 'vaccine_name', 'dose_label', 'date_given', 'next_due_date', 'provider_center', 'notes', 'status']
  },
  notifications: {
    table: 'notifications',
    orderBy: 'created_at',
    allowedFields: ['user_id', 'title', 'description', 'category', 'icon', 'read', 'action_url']
  }
};

function pickAllowedFields(input, allowedKeys) {
  const out = {};
  for (const key of allowedKeys) {
    if (Object.prototype.hasOwnProperty.call(input || {}, key)) {
      out[key] = input[key] === '' ? null : input[key];
    }
  }
  return out;
}

async function listAllAuthUsers(supabase) {
  const all = [];
  let page = 1;
  while (page <= 10) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const batch = data?.users || [];
    all.push(...batch);
    if (batch.length < 200) break;
    page++;
  }
  return all;
}

async function deleteStoragePrefixRecursively(supabase, prefix) {
  const pathsToDelete = [];
  const walk = async (dir) => {
    const { data, error } = await supabase.storage.from('medical-reports').list(dir, { limit: 100 });
    if (error || !data) return;
    for (const item of data) {
      const fullPath = `${dir}/${item.name}`;
      if (item.id === null) {
        await walk(fullPath);
      } else {
        pathsToDelete.push(fullPath);
      }
    }
  };
  await walk(prefix);
  if (pathsToDelete.length > 0) {
    for (let i = 0; i < pathsToDelete.length; i += 100) {
      await supabase.storage.from('medical-reports').remove(pathsToDelete.slice(i, i + 100));
    }
  }
  return pathsToDelete.length;
}

async function countOtherActiveAdmins(supabase, excludeUserId) {
  const { count, error } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('role', 'admin')
    .eq('account_status', 'active')
    .neq('id', excludeUserId);
  if (error) throw error;
  return count || 0;
}

async function handleCompleteFirstPasswordChange(req, res) {
  const { supabase, user, profile } = await requireAuthenticatedUser(req);
  if (profile?.role !== 'admin') {
    throw new ApiError(403, 'Only administrator accounts use this endpoint.');
  }

  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    throw new ApiError(400, 'Current temporary password and new password are required.');
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    throw new ApiError(400, 'New administrator password must be at least 8 characters long.');
  }
  if (!/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    throw new ApiError(400, 'New administrator password must contain both letters and numbers.');
  }
  if (newPassword === currentPassword) {
    throw new ApiError(400, 'New password must be different from your current temporary password.');
  }

  const publicAuth = getPublicAuthClient();
  const { data: verifyData, error: verifyErr } = await publicAuth.auth.signInWithPassword({
    email: user.email,
    password: currentPassword
  });

  if (verifyErr || !verifyData?.session?.access_token) {
    throw new ApiError(401, 'Current temporary password is incorrect.');
  }

  // Bind verified session onto the stateless auth client so Auth password rules & updateUser execute cleanly
  await publicAuth.auth.setSession({
    access_token: verifyData.session.access_token,
    refresh_token: verifyData.session.refresh_token
  });

  const { error: updatePwErr } = await publicAuth.auth.updateUser({ password: newPassword });
  if (updatePwErr) {
    throw new ApiError(400, updatePwErr.message || 'Password rejected by authentication security policy.');
  }

  const now = new Date().toISOString();
  const { error: metaErr } = await supabase.auth.admin.updateUserById(user.id, {
    app_metadata: {
      ...(user.app_metadata || {}),
      must_change_password: false,
      password_rotated_at: now
    }
  });
  if (metaErr) throw metaErr;

  const { data: updatedProf, error: profErr } = await supabase
    .from('profiles')
    .update({
      must_change_password: false,
      password_changed_at: now,
      updated_at: now
    })
    .eq('id', user.id)
    .select('*')
    .single();
  if (profErr) throw profErr;

  await writeAuditLog(supabase, {
    actorId: user.id,
    actorRole: 'admin',
    action: 'admin_initial_password_changed',
    entityType: 'profile',
    entityId: user.id,
    metadata: { rotatedAt: now }
  });

  const { data: freshSignIn, error: freshSignInErr } = await getPublicAuthClient().auth.signInWithPassword({
    email: user.email,
    password: newPassword
  });

  return res.status(200).json({
    updated: true,
    mustChangePassword: false,
    profile: updatedProf,
    session: freshSignIn?.session || null,
    reauthRequired: Boolean(freshSignInErr || !freshSignIn?.session)
  });
}

const SYNTHETIC_SUSPEND_REASON = 'Suspended synthetic integration test account awaiting SQL Editor purge';

async function buildDashboardSummary(supabase) {
  const [
    authUsers,
    { data: profiles, error: profErr },
    { data: doctors },
    { data: centers },
    { data: reports },
    { data: referrals },
    { data: orders },
    { count: vaccinesCount },
    { count: activeConnectionsCount },
    { count: prescriptionsCount },
    { data: auditLogs }
  ] = await Promise.all([
    listAllAuthUsers(supabase),
    supabase.from('profiles').select('id, full_name, role, account_status, must_change_password, suspended_reason'),
    supabase.from('doctor_profiles').select('user_id, verification_status'),
    supabase.from('diagnostic_centers').select('user_id, verification_status'),
    supabase.from('medical_reports').select('id, user_id, diagnostic_center_id'),
    supabase.from('test_referrals').select('id, status, patient_id, doctor_id, diagnostic_center_id'),
    supabase.from('diagnostic_test_orders').select('id, patient_id, center_user_id, doctor_id, order_status, payment_status, total_price, paid_amount, due_amount'),
    supabase.from('vaccine_records').select('id', { count: 'exact', head: true }),
    supabase.from('doctor_patient_connections').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    supabase.from('prescriptions').select('id', { count: 'exact', head: true }),
    supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(30)
  ]);

  if (profErr) throw profErr;

  const allProfiles = profiles || [];
  const retainedSyntheticIds = new Set(
    allProfiles
      .filter(p => p.account_status === 'suspended' && p.suspended_reason === SYNTHETIC_SUSPEND_REASON)
      .map(p => p.id)
  );

  const profileRows = allProfiles.filter(p => !retainedSyntheticIds.has(p.id));
  const genuineAuthUsers = authUsers.filter(u => !retainedSyntheticIds.has(u.id));
  const profileNameMap = new Map(allProfiles.map(p => [p.id, p.full_name]));

  const roleCounts = profileRows.reduce(
    (acc, p) => {
      acc[p.role] = (acc[p.role] || 0) + 1;
      if (p.account_status !== 'active') acc.inactive += 1;
      return acc;
    },
    { patient: 0, doctor: 0, diagnostic_center: 0, admin: 0, inactive: 0 }
  );

  const genuineDoctors = (doctors || []).filter(d => !retainedSyntheticIds.has(d.user_id));
  const genuineCenters = (centers || []).filter(c => !retainedSyntheticIds.has(c.user_id));
  const genuineReports = (reports || []).filter(
    r => !retainedSyntheticIds.has(r.user_id) && !retainedSyntheticIds.has(r.diagnostic_center_id)
  );
  const genuineReferrals = (referrals || []).filter(
    r =>
      !retainedSyntheticIds.has(r.patient_id) &&
      !retainedSyntheticIds.has(r.doctor_id) &&
      !retainedSyntheticIds.has(r.diagnostic_center_id)
  );
  const genuineOrders = (orders || []).filter(
    o =>
      !retainedSyntheticIds.has(o.patient_id) &&
      !retainedSyntheticIds.has(o.center_user_id) &&
      !retainedSyntheticIds.has(o.doctor_id)
  );
  const retainedOrdersCount = (orders || []).length - genuineOrders.length;

  const pendingDoctors = genuineDoctors.filter(d => d.verification_status === 'pending_verification').length;
  const pendingCenters = genuineCenters.filter(c => c.verification_status === 'pending_verification').length;
  const activeReferrals = genuineReferrals.filter(r => !['completed', 'cancelled'].includes(r.status)).length;
  const activeOrders = genuineOrders.filter(o => o.order_status !== 'cancelled');
  const outstandingAmount = activeOrders.reduce((sum, o) => sum + Number(o.due_amount || 0), 0);
  const collectedAmount = activeOrders.reduce((sum, o) => sum + Number(o.paid_amount || 0), 0);

  return {
    summary: {
      totalUsers: Math.max(genuineAuthUsers.length, profileRows.length),
      totalAuthUsers: genuineAuthUsers.length,
      totalProfiles: profileRows.length,
      totalPatients: roleCounts.patient,
      totalDoctors: roleCounts.doctor,
      totalDiagnosticCenters: roleCounts.diagnostic_center,
      totalAdmins: roleCounts.admin,
      inactiveAccounts: roleCounts.inactive,
      pendingDoctors,
      pendingDiagnosticCenters: pendingCenters,
      totalMedicalReports: genuineReports.length,
      activeReferrals,
      totalReferrals: genuineReferrals.length,
      diagnosticOrders: activeOrders.length,
      outstandingAmount: Number(outstandingAmount.toFixed(2)),
      collectedAmount: Number(collectedAmount.toFixed(2)),
      totalVaccines: vaccinesCount || 0,
      activeConnections: activeConnectionsCount || 0,
      totalPrescriptions: prescriptionsCount || 0,
      retainedSyntheticTestAccounts: retainedSyntheticIds.size,
      retainedSyntheticOrders: retainedOrdersCount
    },
    recentActivities: (auditLogs || []).map(log => ({
      ...log,
      actorName: log.actor_id ? profileNameMap.get(log.actor_id) || 'User' : 'System',
      patientName: log.patient_id ? profileNameMap.get(log.patient_id) || null : null
    }))
  };
}

async function handleListUsers(supabase, query = {}) {
  const [authUsers, { data: profiles }, { data: doctors }, { data: centers }, { data: reports }, { data: orders }, { data: txs }] =
    await Promise.all([
      listAllAuthUsers(supabase),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('doctor_profiles').select('*'),
      supabase.from('diagnostic_centers').select('*'),
      supabase.from('medical_reports').select('id, user_id, diagnostic_center_id'),
      supabase.from('diagnostic_test_orders').select('id, patient_id, center_user_id, due_amount, order_status'),
      supabase.from('diagnostic_payment_transactions').select('id, patient_id, center_user_id')
    ]);

  const profMap = new Map((profiles || []).map(p => [p.id, p]));
  const docMap = new Map((doctors || []).map(d => [d.user_id, d]));
  const dcMap = new Map((centers || []).map(c => [c.user_id, c]));

  const reportCountByUser = new Map();
  (reports || []).forEach(r => {
    reportCountByUser.set(r.user_id, (reportCountByUser.get(r.user_id) || 0) + 1);
    if (r.diagnostic_center_id) {
      reportCountByUser.set(r.diagnostic_center_id, (reportCountByUser.get(r.diagnostic_center_id) || 0) + 1);
    }
  });

  const txCountByUser = new Map();
  (txs || []).forEach(t => {
    txCountByUser.set(t.patient_id, (txCountByUser.get(t.patient_id) || 0) + 1);
    txCountByUser.set(t.center_user_id, (txCountByUser.get(t.center_user_id) || 0) + 1);
  });

  const dueByUser = new Map();
  (orders || []).forEach(o => {
    if (o.order_status === 'cancelled') return;
    dueByUser.set(o.patient_id, (dueByUser.get(o.patient_id) || 0) + Number(o.due_amount || 0));
    dueByUser.set(o.center_user_id, (dueByUser.get(o.center_user_id) || 0) + Number(o.due_amount || 0));
  });

  const allIds = new Set([
    ...authUsers.map(u => u.id),
    ...(profiles || []).map(p => p.id)
  ]);
  const authMap = new Map(authUsers.map(u => [u.id, u]));

  let users = Array.from(allIds).map(id => {
    const authUser = authMap.get(id);
    const prof = profMap.get(id);
    const doc = docMap.get(id) || null;
    const dc = dcMap.get(id) || null;
    const role = prof?.role || 'patient';
    const accountStatus = prof?.account_status || 'active';

    return {
      id,
      email: authUser?.email || '',
      emailConfirmed: Boolean(authUser?.email_confirmed_at),
      lastSignInAt: authUser?.last_sign_in_at || null,
      bannedUntil: authUser?.banned_until || null,
      createdAt: authUser?.created_at || prof?.created_at || null,
      fullName: prof?.full_name || authUser?.user_metadata?.full_name || dc?.center_name || doc?.full_name || 'Unlinked Auth Account',
      username: prof?.username || null,
      phone: prof?.phone || doc?.professional_contact || dc?.phone || '',
      address: prof?.address || dc?.address || '',
      bloodGroup: prof?.blood_group || '',
      heightCm: prof?.height_cm || null,
      weightKg: prof?.weight_kg || null,
      timezone: prof?.timezone || 'UTC',
      role,
      hasProfile: Boolean(prof),
      accountStatus,
      mustChangePassword: Boolean(prof?.must_change_password || authUser?.app_metadata?.must_change_password),
      passwordChangedAt: prof?.password_changed_at || null,
      suspendedReason: prof?.suspended_reason || null,
      deactivationReason: prof?.deactivation_reason || null,
      verificationStatus: doc?.verification_status || dc?.verification_status || null,
      providerCode: doc?.doctor_code || dc?.center_code || null,
      doctorProfile: doc,
      diagnosticCenterProfile: dc,
      metrics: {
        reportsCount: reportCountByUser.get(id) || 0,
        transactionsCount: txCountByUser.get(id) || 0,
        outstandingDue: Number((dueByUser.get(id) || 0).toFixed(2))
      }
    };
  });

  const roleFilter = query.role;
  const statusFilter = query.status;
  const searchTerm = String(query.q || '').trim().toLowerCase();

  if (roleFilter && roleFilter !== 'all') {
    users = users.filter(u => u.role === roleFilter);
  }
  if (statusFilter && statusFilter !== 'all') {
    users = users.filter(u => u.accountStatus === statusFilter);
  }
  if (searchTerm) {
    users = users.filter(u =>
      u.id.toLowerCase().includes(searchTerm) ||
      u.email.toLowerCase().includes(searchTerm) ||
      u.fullName.toLowerCase().includes(searchTerm) ||
      (u.username || '').toLowerCase().includes(searchTerm) ||
      (u.providerCode || '').toLowerCase().includes(searchTerm) ||
      (u.phone || '').toLowerCase().includes(searchTerm)
    );
  }

  users.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return { users };
}

async function handleGetPlatformResource(supabase, resource, query = {}) {
  const { data: profList } = await supabase.from('profiles').select('id, full_name, role, account_status, username, phone');
  const { data: dcList } = await supabase.from('diagnostic_centers').select('user_id, center_code, center_name, verification_status');
  const { data: docList } = await supabase.from('doctor_profiles').select('user_id, doctor_code, full_name, professional_title, verification_status');

  const nameMap = new Map((profList || []).map(p => [p.id, p.full_name]));
  const dcNameMap = new Map((dcList || []).map(c => [c.user_id, `${c.center_name} (${c.center_code})`]));
  const docNameMap = new Map((docList || []).map(d => [d.user_id, `${d.professional_title} ${d.full_name} (${d.doctor_code})`]));

  if (resource === 'patients') {
    const authUsers = await listAllAuthUsers(supabase);
    const emailMap = new Map(authUsers.map(u => [u.id, u.email]));
    const { data, error } = await supabase.from('profiles').select('*').eq('role', 'patient').order('created_at', { ascending: false });
    if (error) throw error;
    return { records: (data || []).map(r => ({ ...r, email: emailMap.get(r.id) || '' })) };
  }

  if (resource === 'doctors') {
    const { data, error } = await supabase.from('doctor_profiles').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return { records: data || [] };
  }

  if (resource === 'diagnostic_centers') {
    const { data, error } = await supabase.from('diagnostic_centers').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return { records: data || [] };
  }

  if (resource === 'reports') {
    const { data, error } = await supabase
      .from('medical_reports')
      .select('*, test_results(id, parameter_name, result_value, unit, status)')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw error;
    return {
      records: (data || []).map(r => ({
        ...r,
        patientName: nameMap.get(r.user_id) || 'Patient',
        centerLabel: r.diagnostic_center_id ? dcNameMap.get(r.diagnostic_center_id) || r.diagnostic_center : r.diagnostic_center
      }))
    };
  }

  if (resource === 'connections') {
    const { data, error } = await supabase.from('doctor_patient_connections').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    return {
      records: (data || []).map(c => ({
        ...c,
        patientName: nameMap.get(c.patient_id) || 'Patient',
        doctorLabel: docNameMap.get(c.doctor_id) || nameMap.get(c.doctor_id) || 'Doctor'
      }))
    };
  }

  if (resource === 'prescriptions') {
    const { data, error } = await supabase.from('prescriptions').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    return {
      records: (data || []).map(rx => ({
        ...rx,
        patientName: nameMap.get(rx.patient_id) || 'Patient',
        doctorLabel: docNameMap.get(rx.doctor_id) || nameMap.get(rx.doctor_id) || 'Doctor'
      }))
    };
  }

  if (resource === 'referrals') {
    const { data, error } = await supabase.from('test_referrals').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    return {
      records: (data || []).map(ref => ({
        ...ref,
        patientName: nameMap.get(ref.patient_id) || 'Patient',
        doctorLabel: docNameMap.get(ref.doctor_id) || nameMap.get(ref.doctor_id) || 'Doctor',
        centerLabel: ref.diagnostic_center_id ? dcNameMap.get(ref.diagnostic_center_id) || ref.diagnostic_center : ref.diagnostic_center || 'Unassigned'
      }))
    };
  }

  if (resource === 'catalog') {
    const { data, error } = await supabase.from('diagnostic_test_catalog').select('*').order('created_at', { ascending: false }).limit(250);
    if (error) throw error;
    return {
      records: (data || []).map(item => ({
        ...item,
        centerLabel: dcNameMap.get(item.center_user_id) || nameMap.get(item.center_user_id) || 'Diagnostic Center'
      }))
    };
  }

  if (resource === 'orders') {
    const { data, error } = await supabase.from('diagnostic_test_orders').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    return {
      records: (data || []).map(ord => ({
        ...ord,
        patientName: nameMap.get(ord.patient_id) || 'Patient',
        centerLabel: dcNameMap.get(ord.center_user_id) || nameMap.get(ord.center_user_id) || 'Diagnostic Center',
        doctorLabel: ord.doctor_id ? docNameMap.get(ord.doctor_id) || nameMap.get(ord.doctor_id) : 'Walk-in / Self'
      }))
    };
  }

  if (resource === 'payments') {
    const { data, error } = await supabase.from('diagnostic_payment_transactions').select('*').order('paid_at', { ascending: false }).limit(250);
    if (error) throw error;
    return {
      records: (data || []).map(tx => ({
        ...tx,
        patientName: nameMap.get(tx.patient_id) || 'Patient',
        centerLabel: dcNameMap.get(tx.center_user_id) || nameMap.get(tx.center_user_id) || 'Diagnostic Center',
        recordedByName: nameMap.get(tx.recorded_by) || 'System'
      }))
    };
  }

  if (resource === 'vaccines') {
    const { data, error } = await supabase.from('vaccine_records').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    return {
      records: (data || []).map(v => ({
        ...v,
        patientName: nameMap.get(v.user_id) || 'Patient'
      }))
    };
  }

  if (resource === 'notifications') {
    const { data, error } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(200);
    if (error) throw error;
    return {
      records: (data || []).map(n => ({
        ...n,
        userName: nameMap.get(n.user_id) || 'User'
      }))
    };
  }

  if (resource === 'audit_logs') {
    const limit = Math.min(Number(query.limit) || 150, 400);
    const { data, error } = await supabase.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return {
      records: (data || []).map(a => ({
        ...a,
        actorName: a.actor_id ? nameMap.get(a.actor_id) || 'User' : 'System',
        patientName: a.patient_id ? nameMap.get(a.patient_id) || null : null
      }))
    };
  }

  throw new ApiError(400, 'Unknown administrative resource requested.');
}

async function handleCreateUser(supabase, adminCtx, body) {
  const {
    email,
    password,
    fullName,
    role = 'patient',
    phone = '',
    address = '',
    bloodGroup = null,
    mustChangePassword = false,
    doctorDetails = {},
    centerDetails = {}
  } = body || {};

  if (!email?.trim() || !password || password.length < 6 || !fullName?.trim()) {
    throw new ApiError(400, 'Email, password (min 6 characters), and full name are required.');
  }
  if (!VALID_ROLES.includes(role)) {
    throw new ApiError(400, 'Unsupported role requested.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const { data: created, error: createErr } = await supabase.auth.admin.createUser({
    email: normalizedEmail,
    password,
    email_confirm: true,
    user_metadata: {
      full_name: fullName.trim(),
      username: normalizedEmail.split('@')[0]
    },
    app_metadata: {
      must_change_password: Boolean(mustChangePassword),
      created_by_admin: adminCtx.actorId || 'operator'
    }
  });

  if (createErr) {
    throw new ApiError(400, createErr.message || 'Unable to create Auth user.');
  }

  const userId = created.user.id;
  try {
    const { data: profile, error: profErr } = await supabase
      .from('profiles')
      .upsert(
        {
          id: userId,
          full_name: fullName.trim(),
          username: normalizedEmail.split('@')[0],
          phone: phone?.trim() || null,
          address: address?.trim() || null,
          blood_group: bloodGroup || null,
          role,
          account_status: 'active',
          must_change_password: Boolean(mustChangePassword),
          updated_at: new Date().toISOString()
        },
        { onConflict: 'id' }
      )
      .select()
      .single();

    if (profErr) throw profErr;

    if (role === 'doctor') {
      const doctorCode = generateDoctorCode();
      const { error: docErr } = await supabase.from('doctor_profiles').insert({
        user_id: userId,
        doctor_code: doctorCode,
        full_name: fullName.trim(),
        professional_title: doctorDetails.professionalTitle || 'MD',
        specialization: doctorDetails.specialization || 'General Medicine',
        license_number: doctorDetails.licenseNumber || `ADMIN-VER-${doctorCode.slice(3)}`,
        country_of_practice: doctorDetails.countryOfPractice || 'Bangladesh',
        institution: doctorDetails.institution || null,
        professional_contact: phone?.trim() || normalizedEmail,
        verification_status: doctorDetails.verificationStatus || 'approved',
        verified_by: adminCtx.actorId,
        verified_at: new Date().toISOString()
      });
      if (docErr) throw docErr;
    }

    if (role === 'diagnostic_center') {
      const centerCode = generateDiagnosticCenterCode();
      const { error: dcErr } = await supabase.from('diagnostic_centers').insert({
        user_id: userId,
        center_code: centerCode,
        center_name: fullName.trim(),
        registration_number: centerDetails.registrationNumber || `REG-${centerCode.slice(3)}`,
        address: address?.trim() || centerDetails.address || 'Dhaka',
        city: centerDetails.city || null,
        country: centerDetails.country || 'Bangladesh',
        phone: phone?.trim() || centerDetails.phone || '+880-0000-0000',
        contact_email: normalizedEmail,
        verification_status: centerDetails.verificationStatus || 'approved',
        verified_by: adminCtx.actorId,
        verified_at: new Date().toISOString()
      });
      if (dcErr) throw dcErr;
    }

    await writeAuditLog(supabase, {
      actorId: adminCtx.actorId,
      actorRole: adminCtx.actorType,
      action: 'admin_created_user',
      entityType: 'profile',
      entityId: userId,
      metadata: { email: normalizedEmail, role }
    });

    return { user: profile };
  } catch (err) {
    await supabase.auth.admin.deleteUser(userId).catch(() => {});
    throw err;
  }
}

async function handleUpdateUser(supabase, adminCtx, body) {
  const { userId, fullName, phone, address, bloodGroup, heightCm, weightKg, timezone } = body || {};
  if (!isValidUuid(userId)) throw new ApiError(400, 'Valid userId is required.');

  const updates = { updated_at: new Date().toISOString() };
  if (fullName !== undefined) {
    if (!String(fullName).trim()) throw new ApiError(400, 'Full name cannot be empty.');
    updates.full_name = String(fullName).trim();
  }
  if (phone !== undefined) updates.phone = phone?.trim() || null;
  if (address !== undefined) updates.address = address?.trim() || null;
  if (bloodGroup !== undefined) updates.blood_group = bloodGroup || null;
  if (heightCm !== undefined) updates.height_cm = heightCm === '' || heightCm === null ? null : Number(heightCm);
  if (weightKg !== undefined) updates.weight_kg = weightKg === '' || weightKg === null ? null : Number(weightKg);
  if (timezone !== undefined) updates.timezone = timezone?.trim() || 'UTC';

  const { data: updated, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw error;

  await writeAuditLog(supabase, {
    actorId: adminCtx.actorId,
    actorRole: adminCtx.actorType,
    action: 'admin_updated_user_profile',
    entityType: 'profile',
    entityId: userId,
    patientId: updated.role === 'patient' ? userId : null,
    metadata: { fields: Object.keys(updates) }
  });

  return { profile: updated };
}

async function handleChangeRole(supabase, adminCtx, body) {
  const { userId, newRole, reason = '' } = body || {};
  if (!isValidUuid(userId)) throw new ApiError(400, 'Valid userId is required.');
  if (!VALID_ROLES.includes(newRole)) throw new ApiError(400, 'Invalid target role.');

  const { data: current, error: findErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!current) throw new ApiError(404, 'User profile not found.');

  if (current.role === 'admin' && current.account_status === 'active' && newRole !== 'admin') {
    const others = await countOtherActiveAdmins(supabase, userId);
    if (others < 1) {
      throw new ApiError(409, 'Protected action: cannot demote the last active administrator.');
    }
  }

  const { data: updated, error: updErr } = await supabase
    .from('profiles')
    .update({ role: newRole, updated_at: new Date().toISOString() })
    .eq('id', userId)
    .select()
    .single();
  if (updErr) throw updErr;

  if (current.role === 'doctor' && newRole !== 'doctor') {
    await supabase
      .from('doctor_profiles')
      .update({ verification_status: 'suspended', suspended_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .neq('verification_status', 'suspended');
  } else if (current.role === 'diagnostic_center' && newRole !== 'diagnostic_center') {
    await supabase
      .from('diagnostic_centers')
      .update({ verification_status: 'suspended', suspended_at: new Date().toISOString(), updated_at: new Date().toISOString() })
      .eq('user_id', userId)
      .neq('verification_status', 'suspended');
  }

  if (newRole === 'doctor') {
    const { data: docExists } = await supabase.from('doctor_profiles').select('id').eq('user_id', userId).maybeSingle();
    if (!docExists) {
      const doctorCode = generateDoctorCode();
      const { error: insDocErr } = await supabase.from('doctor_profiles').insert({
        user_id: userId,
        doctor_code: doctorCode,
        full_name: current.full_name,
        professional_title: 'MD',
        specialization: 'General Practice',
        license_number: `ADMIN-PROM-${doctorCode.slice(3)}`,
        country_of_practice: 'Bangladesh',
        professional_contact: current.phone || 'Verified by Admin',
        verification_status: 'pending_verification'
      });
      if (insDocErr) throw insDocErr;
    }
  } else if (newRole === 'diagnostic_center') {
    const { data: dcExists } = await supabase.from('diagnostic_centers').select('id').eq('user_id', userId).maybeSingle();
    if (!dcExists) {
      const centerCode = generateDiagnosticCenterCode();
      const { error: insDcErr } = await supabase.from('diagnostic_centers').insert({
        user_id: userId,
        center_code: centerCode,
        center_name: current.full_name,
        registration_number: `ADMIN-PROM-${centerCode.slice(3)}`,
        address: current.address || 'Dhaka',
        country: 'Bangladesh',
        phone: current.phone || 'On file',
        verification_status: 'pending_verification'
      });
      if (insDcErr) throw insDcErr;
    }
  }

  await writeAuditLog(supabase, {
    actorId: adminCtx.actorId,
    actorRole: adminCtx.actorType,
    action: 'admin_changed_user_role',
    entityType: 'profile',
    entityId: userId,
    metadata: { previousRole: current.role, newRole, reason: reason?.trim() || null }
  });

  await createNotification(supabase, {
    userId,
    title: 'Account Role Updated',
    description: `An administrator updated your account role to "${newRole.replace(/_/g, ' ')}".`,
    category: 'Security & Governance',
    icon: 'shield'
  });

  return { profile: updated };
}

async function handleSetAccountStatus(supabase, adminCtx, body) {
  const { userId, accountStatus, reason = '' } = body || {};
  if (!isValidUuid(userId)) throw new ApiError(400, 'Valid userId is required.');
  if (!VALID_ACCOUNT_STATUSES.includes(accountStatus)) throw new ApiError(400, 'Invalid account status.');

  const { data: current, error: findErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (findErr) throw findErr;
  if (!current) throw new ApiError(404, 'User profile not found.');

  if (current.role === 'admin' && current.account_status === 'active' && accountStatus !== 'active') {
    const others = await countOtherActiveAdmins(supabase, userId);
    if (others < 1) {
      throw new ApiError(409, 'Protected action: cannot suspend or deactivate the last active administrator.');
    }
  }

  const now = new Date().toISOString();
  const updates = { account_status: accountStatus, updated_at: now };
  if (accountStatus === 'suspended') {
    updates.suspended_at = now;
    updates.suspended_reason = reason?.trim() || 'Suspended by administrator';
  } else if (accountStatus === 'deactivated') {
    updates.deactivated_at = now;
    updates.deactivation_reason = reason?.trim() || 'Deactivated by administrator';
  } else {
    updates.suspended_at = null;
    updates.suspended_reason = null;
    updates.deactivated_at = null;
    updates.deactivation_reason = null;
  }

  const { data: updated, error: updErr } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  if (updErr) throw updErr;

  await supabase.auth.admin.updateUserById(userId, {
    ban_duration: accountStatus === 'active' ? 'none' : '876000h'
  });

  await writeAuditLog(supabase, {
    actorId: adminCtx.actorId,
    actorRole: adminCtx.actorType,
    action: `admin_account_${accountStatus}`,
    entityType: 'profile',
    entityId: userId,
    metadata: { previousStatus: current.account_status, newStatus: accountStatus, reason: reason?.trim() || null }
  });

  return { profile: updated };
}

async function handleDeleteUser(supabase, adminCtx, body) {
  const { userId, mode = 'soft', reason = '', confirmText = '' } = body || {};
  if (!isValidUuid(userId)) throw new ApiError(400, 'Valid userId is required.');
  if (userId === adminCtx.actorId) {
    throw new ApiError(409, 'An administrator cannot delete their own currently signed-in account.');
  }

  const { data: current, error: findErr } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (findErr) throw findErr;

  if (current?.role === 'admin' && current?.account_status === 'active') {
    const others = await countOtherActiveAdmins(supabase, userId);
    if (others < 1) {
      throw new ApiError(409, 'Protected action: cannot delete or deactivate the last active administrator.');
    }
  }

  if (mode !== 'permanent') {
    return await handleSetAccountStatus(supabase, adminCtx, {
      userId,
      accountStatus: 'deactivated',
      reason: reason?.trim() || 'Soft-deactivated by administrator to retain clinical/financial audit history'
    });
  }

  if (confirmText !== 'PERMANENTLY DELETE') {
    throw new ApiError(400, 'Type "PERMANENTLY DELETE" to confirm irreversible account removal.');
  }

  const [{ count: txCount }, { count: repCount }] = await Promise.all([
    supabase
      .from('diagnostic_payment_transactions')
      .select('id', { count: 'exact', head: true })
      .or(`patient_id.eq.${userId},center_user_id.eq.${userId},recorded_by.eq.${userId}`),
    supabase
      .from('medical_reports')
      .select('id', { count: 'exact', head: true })
      .or(`user_id.eq.${userId},diagnostic_center_id.eq.${userId}`)
  ]);

  if ((txCount || 0) > 0) {
    throw new ApiError(
      409,
      'Permanent deletion blocked: this account is linked to immutable diagnostic payment ledger history. Use Soft Deactivation to revoke access while preserving financial records.'
    );
  }

  const removedFiles = await deleteStoragePrefixRecursively(supabase, userId);

  await writeAuditLog(supabase, {
    actorId: adminCtx.actorId,
    actorRole: adminCtx.actorType,
    action: 'admin_permanently_deleted_user',
    entityType: 'auth_user',
    entityId: userId,
    metadata: {
      previousRole: current?.role || 'orphan_auth',
      removedStorageObjects: removedFiles,
      relatedReportsRemoved: repCount || 0,
      reason: reason?.trim() || 'Confirmed permanent admin removal'
    }
  });

  const { error: delErr } = await supabase.auth.admin.deleteUser(userId);
  if (delErr) throw delErr;

  return { deleted: true, mode: 'permanent', userId, removedStorageObjects: removedFiles };
}

export default async function handler(req, res) {
  try {
    if (req.query?.__scope === 'doctors') {
      return await adminDoctorsHandler(req, res);
    }

    if (!['GET', 'POST'].includes(req.method)) {
      return res.status(405).json({ error: 'Method Not Allowed' });
    }

    if (req.method === 'POST' && req.body?.action === 'complete_first_password_change') {
      return await handleCompleteFirstPasswordChange(req, res);
    }

    const adminCtx = await requireActiveAdmin(req);
    const { supabase } = adminCtx;

    if (req.method === 'GET') {
      const resource = req.query?.resource || 'dashboard';
      if (resource === 'dashboard') {
        return res.status(200).json(await buildDashboardSummary(supabase));
      }
      if (resource === 'users') {
        return res.status(200).json(await handleListUsers(supabase, req.query));
      }
      return res.status(200).json(await handleGetPlatformResource(supabase, resource, req.query));
    }

    if (req.method === 'POST') {
      const { action } = req.body || {};

      if (action === 'create_user') {
        return res.status(201).json(await handleCreateUser(supabase, adminCtx, req.body));
      }
      if (action === 'update_user') {
        return res.status(200).json(await handleUpdateUser(supabase, adminCtx, req.body));
      }
      if (action === 'change_role') {
        return res.status(200).json(await handleChangeRole(supabase, adminCtx, req.body));
      }
      if (action === 'set_account_status') {
        return res.status(200).json(await handleSetAccountStatus(supabase, adminCtx, req.body));
      }
      if (action === 'delete_user') {
        return res.status(200).json(await handleDeleteUser(supabase, adminCtx, req.body));
      }

      if (action === 'record_payment_adjustment') {
        const { orderId, amount, transactionType = 'adjustment', paymentMethod = 'other', transactionReference = '', notes = '', relatedTransactionId = null } = req.body || {};
        if (!isValidUuid(orderId)) throw new ApiError(400, 'Valid orderId is required.');
        const numericAmount = Number(amount);
        if (!Number.isFinite(numericAmount) || numericAmount === 0) {
          throw new ApiError(400, 'A non-zero numeric adjustment amount is required.');
        }
        if (!notes?.trim()) throw new ApiError(400, 'A clear administrative reason note is required.');

        const { data: rpcRes, error: rpcErr } = await supabase.rpc('record_diagnostic_payment_adjustment', {
          p_order_id: orderId,
          p_amount: numericAmount,
          p_transaction_type: transactionType,
          p_payment_method: paymentMethod,
          p_transaction_reference: transactionReference?.trim() || null,
          p_notes: notes.trim(),
          p_related_transaction_id: isValidUuid(relatedTransactionId) ? relatedTransactionId : null,
          p_recorded_by: adminCtx.actorId
        });
        if (rpcErr) throw new ApiError(400, rpcErr.message || 'Financial adjustment failed.');

        await writeAuditLog(supabase, {
          actorId: adminCtx.actorId,
          actorRole: adminCtx.actorType,
          action: `admin_payment_${transactionType}`,
          entityType: 'diagnostic_payment_transaction',
          entityId: rpcRes.transaction?.id || null,
          patientId: rpcRes.order?.patient_id || null,
          metadata: {
            orderId,
            receiptNumber: rpcRes.transaction?.receipt_number,
            amount: rpcRes.transaction?.amount,
            notes: notes.trim()
          }
        });

        return res.status(200).json(rpcRes);
      }

      if (['create_record', 'update_record', 'delete_record'].includes(action)) {
        const { entity, id, payload = {} } = req.body || {};
        if (entity === 'payments' || entity === 'audit_logs') {
          throw new ApiError(
            403,
            'Historical payment transactions and audit logs are immutable and cannot be modified or deleted. Use record_payment_adjustment for financial corrections.'
          );
        }

        const spec = MUTABLE_ENTITIES[entity];
        if (!spec) {
          throw new ApiError(400, `Unsupported platform entity "${entity}".`);
        }

        if (action === 'create_record') {
          const clean = pickAllowedFields(payload, spec.allowedFields);
          const { data: created, error } = await supabase.from(spec.table).insert(clean).select().single();
          if (error) throw new ApiError(400, error.message || 'Could not create record.');

          await writeAuditLog(supabase, {
            actorId: adminCtx.actorId,
            actorRole: adminCtx.actorType,
            action: `admin_created_${entity}`,
            entityType: spec.table,
            entityId: created.id,
            patientId: created.patient_id || created.user_id || null,
            metadata: { payload: clean }
          });
          return res.status(201).json({ record: created });
        }

        if (!isValidUuid(id)) {
          throw new ApiError(400, 'Valid record UUID is required.');
        }

        if (action === 'update_record') {
          const clean = pickAllowedFields(payload, spec.allowedFields);
          clean.updated_at = new Date().toISOString();
          const { data: updated, error } = await supabase.from(spec.table).update(clean).eq('id', id).select().single();
          if (error) throw new ApiError(400, error.message || 'Could not update record.');

          await writeAuditLog(supabase, {
            actorId: adminCtx.actorId,
            actorRole: adminCtx.actorType,
            action: `admin_updated_${entity}`,
            entityType: spec.table,
            entityId: updated.id,
            patientId: updated.patient_id || updated.user_id || null,
            metadata: { updatedFields: Object.keys(clean) }
          });
          return res.status(200).json({ record: updated });
        }

        if (action === 'delete_record') {
          const { data: existing } = await supabase.from(spec.table).select('*').eq('id', id).maybeSingle();
          if (!existing) throw new ApiError(404, 'Record not found.');

          if (spec.table === 'medical_reports' && existing.diagnostic_order_id) {
            throw new ApiError(
              409,
              'Cannot delete a diagnostic-center medical report tied to an active billing order.'
            );
          }

          const { error } = await supabase.from(spec.table).delete().eq('id', id);
          if (error) {
            if (error.code === '23503') {
              throw new ApiError(409, 'This record cannot be deleted because immutable child payment or clinical records reference it.');
            }
            throw new ApiError(400, error.message || 'Could not delete record.');
          }

          const storageKey = existing.file_path || existing.storage_path || existing.attachment_path;
          if (storageKey) {
            await supabase.storage.from('medical-reports').remove([storageKey]).catch(() => {});
          }

          await writeAuditLog(supabase, {
            actorId: adminCtx.actorId,
            actorRole: adminCtx.actorType,
            action: `admin_deleted_${entity}`,
            entityType: spec.table,
            entityId: id,
            patientId: existing.patient_id || existing.user_id || null,
            metadata: { table: spec.table }
          });
          return res.status(200).json({ deleted: true, id });
        }
      }

      throw new ApiError(400, 'Unsupported administrator platform action.');
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return sendJsonError(res, err, 'Administrator platform operation failed.');
  }
}
