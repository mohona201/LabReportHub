import crypto from 'crypto';
import { getServiceRoleClient } from './supabaseServer.js';

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function getBearerToken(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization;
  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  return authHeader.slice(7).trim() || null;
}

export function timingSafeCompare(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Authenticates the caller via Supabase JWT and loads their profile + doctor_profile (if doctor).
 */
export async function requireAuthenticatedUser(req) {
  const token = getBearerToken(req);
  if (!token) {
    throw new ApiError(401, 'Authentication required.');
  }

  const supabase = getServiceRoleClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) {
    throw new ApiError(401, 'Invalid or expired session token.');
  }

  const { data: profile, error: profError } = await supabase
    .from('profiles')
    .select('id, full_name, role, blood_group, height_cm, weight_kg, timezone, phone, address, username')
    .eq('id', user.id)
    .maybeSingle();

  if (profError) {
    throw new ApiError(500, 'Failed to resolve account profile.');
  }

  let doctorProfile = null;
  if (profile?.role === 'doctor') {
    const { data: docProf, error: docErr } = await supabase
      .from('doctor_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (docErr) {
      throw new ApiError(500, 'Failed to resolve doctor professional profile.');
    }
    doctorProfile = docProf;
  }

  return { supabase, user, profile, doctorProfile };
}

/**
 * Ensures the caller is an approved, active doctor.
 */
export async function requireApprovedDoctor(req) {
  const ctx = await requireAuthenticatedUser(req);
  if (ctx.profile?.role !== 'doctor' || !ctx.doctorProfile) {
    throw new ApiError(403, 'Doctor account required.');
  }
  if (ctx.doctorProfile.verification_status !== 'approved') {
    throw new ApiError(
      403,
      `Doctor account is currently ${ctx.doctorProfile.verification_status.replace(/_/g, ' ')}. Verification approval is required before accessing clinical tools.`
    );
  }
  return ctx;
}

/**
 * Authorizes an administrator either via ADMIN_VERIFICATION_SECRET header/Bearer
 * or an authenticated user whose profiles.role === 'admin'.
 */
export async function requireAdminOrSecret(req) {
  const expectedSecret = process.env.ADMIN_VERIFICATION_SECRET;
  const headerSecret = req.headers?.['x-admin-secret'];
  const bearer = getBearerToken(req);

  if (expectedSecret && (timingSafeCompare(headerSecret, expectedSecret) || timingSafeCompare(bearer, expectedSecret))) {
    const supabase = getServiceRoleClient();
    return { supabase, actorId: null, actorType: 'operator_secret' };
  }

  const ctx = await requireAuthenticatedUser(req);
  if (ctx.profile?.role !== 'admin') {
    throw new ApiError(403, 'Administrator privileges required.');
  }
  return { supabase: ctx.supabase, actorId: ctx.user.id, actorType: 'admin_user', profile: ctx.profile };
}

/**
 * Verifies an active care connection between an approved doctor and a patient.
 */
export async function requireActiveConnection(supabase, doctorId, patientId) {
  if (!doctorId || !patientId) {
    throw new ApiError(400, 'Doctor and patient identifiers are required.');
  }

  const { data: doctorProf } = await supabase
    .from('doctor_profiles')
    .select('user_id, verification_status, full_name, specialization')
    .eq('user_id', doctorId)
    .maybeSingle();

  if (!doctorProf || doctorProf.verification_status !== 'approved') {
    throw new ApiError(403, 'Doctor account is not verified and approved.');
  }

  const { data: conn, error } = await supabase
    .from('doctor_patient_connections')
    .select('*')
    .eq('doctor_id', doctorId)
    .eq('patient_id', patientId)
    .eq('status', 'active')
    .maybeSingle();

  if (error) {
    throw new ApiError(500, 'Unable to verify doctor-patient authorization.');
  }
  if (!conn) {
    throw new ApiError(403, 'No active patient-authorized connection exists for this patient.');
  }

  return { connection: conn, doctorProfile: doctorProf };
}

/**
 * Generates a collision-resistant human-readable doctor identification code.
 */
export function generateDoctorCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let suffix = '';
  for (let i = 0; i < 8; i++) {
    suffix += alphabet[bytes[i] % alphabet.length];
  }
  return `DR-${suffix}`;
}

/**
 * Strips sensitive fields (such as license_number) before returning doctor information to patients or listings.
 */
export function sanitizeDoctorPublicInfo(doc, avatarUrl = null) {
  if (!doc) return null;
  return {
    userId: doc.user_id,
    doctorCode: doc.doctor_code,
    fullName: doc.full_name,
    professionalTitle: doc.professional_title,
    specialization: doc.specialization,
    countryOfPractice: doc.country_of_practice,
    institution: doc.institution || '',
    professionalContact: doc.professional_contact,
    bio: doc.bio || '',
    verificationStatus: doc.verification_status,
    avatarUrl: avatarUrl || null
  };
}

/**
 * Signs a private storage path in 'medical-reports' with a short TTL.
 */
export async function signStoragePath(supabase, filePath, expiresInSeconds = 180, downloadFileName = null) {
  if (!filePath) return null;
  const options = downloadFileName ? { download: downloadFileName } : undefined;
  const { data, error } = await supabase.storage
    .from('medical-reports')
    .createSignedUrl(filePath, expiresInSeconds, options);

  if (error) return null;
  return data?.signedUrl || null;
}

/**
 * Writes an append-only audit record.
 */
export async function writeAuditLog(supabase, {
  actorId = null,
  actorRole = 'system',
  action,
  entityType,
  entityId = null,
  patientId = null,
  doctorId = null,
  metadata = {}
}) {
  try {
    await supabase.from('audit_logs').insert({
      actor_id: actorId,
      actor_role: actorRole,
      action,
      entity_type: entityType,
      entity_id: entityId,
      patient_id: patientId,
      doctor_id: doctorId,
      metadata
    });
  } catch (err) {
    console.warn('Audit log write notice:', err.message);
  }
}

/**
 * Inserts an in-app notification safely without leaking document payloads.
 */
export async function createNotification(supabase, {
  userId,
  title,
  description,
  category,
  icon = 'bell',
  actionUrl = null,
  metadata = {},
  idempotencyKey = null
}) {
  if (!userId) return null;
  try {
    const { data, error } = await supabase
      .from('notifications')
      .insert({
        user_id: userId,
        title,
        description,
        category,
        icon,
        read: false,
        action_url: actionUrl,
        metadata,
        idempotency_key: idempotencyKey
      })
      .select()
      .maybeSingle();

    if (error && error.code === '23505') return null;
    if (error) console.warn('Notification insert notice:', error.message);
    return data || null;
  } catch (err) {
    console.warn('Notification create error:', err.message);
    return null;
  }
}

export function isValidUuid(value) {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function sendJsonError(res, err, fallbackMessage = 'Request could not be processed.') {
  const status = err instanceof ApiError ? err.status : 500;
  const message = err instanceof ApiError ? err.message : fallbackMessage;
  if (status >= 500) {
    console.error('Server API error:', err?.message || err);
  }
  return res.status(status).json({ error: message });
}
