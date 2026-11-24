import {
  ApiError,
  isValidUuid,
  requireActiveConnection,
  requireAuthenticatedUser,
  sendJsonError,
  signStoragePath,
  writeAuditLog
} from '../_lib/authHelpers.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const { supabase, user, profile } = await requireAuthenticatedUser(req);
    const { filePath, kind = 'report', downloadFileName = null } = req.body || {};

    if (!filePath || typeof filePath !== 'string' || filePath.includes('..')) {
      throw new ApiError(400, 'Valid storage file path is required.');
    }

    const segments = filePath.split('/');
    const ownerFolder = segments[0];
    const subFolder = segments[1] || '';

    if (!isValidUuid(ownerFolder)) {
      throw new ApiError(400, 'Invalid file path structure.');
    }

    // Short TTL (3 minutes) so revoked connections expire rapidly
    const TTL_SECONDS = 180;

    if (kind === 'avatar') {
      // Owner or verified doctor avatar visible to authenticated users
      const { data: doc } = await supabase
        .from('doctor_profiles')
        .select('user_id, verification_status')
        .eq('avatar_path', filePath)
        .maybeSingle();

      if (!doc || (doc.user_id !== user.id && doc.verification_status !== 'approved')) {
        throw new ApiError(403, 'Not authorized to access this profile image.');
      }

      const signedUrl = await signStoragePath(supabase, filePath, TTL_SECONDS);
      return res.status(200).json({ signedUrl, expiresIn: TTL_SECONDS });
    }

    if (kind === 'prescription' || subFolder === 'prescriptions') {
      const { data: rx } = await supabase
        .from('prescriptions')
        .select('id, patient_id, doctor_id, file_name')
        .eq('storage_path', filePath)
        .maybeSingle();

      if (!rx) {
        throw new ApiError(404, 'Prescription document not found.');
      }

      if (rx.patient_id === user.id) {
        const signedUrl = await signStoragePath(supabase, filePath, TTL_SECONDS, downloadFileName);
        return res.status(200).json({ signedUrl, expiresIn: TTL_SECONDS });
      }

      if (profile?.role === 'doctor' && rx.doctor_id === user.id) {
        await requireActiveConnection(supabase, user.id, rx.patient_id);
        const signedUrl = await signStoragePath(supabase, filePath, TTL_SECONDS, downloadFileName);
        await writeAuditLog(supabase, {
          actorId: user.id,
          actorRole: 'doctor',
          action: 'signed_url_issued',
          entityType: 'prescription',
          entityId: rx.id,
          patientId: rx.patient_id,
          doctorId: user.id
        });
        return res.status(200).json({ signedUrl, expiresIn: TTL_SECONDS });
      }

      throw new ApiError(403, 'You are not authorized to access this prescription.');
    }

    // Patient medical report or vaccine attachment
    if (ownerFolder === user.id) {
      const signedUrl = await signStoragePath(supabase, filePath, TTL_SECONDS, downloadFileName);
      return res.status(200).json({ signedUrl, expiresIn: TTL_SECONDS });
    }

    if (profile?.role === 'doctor') {
      await requireActiveConnection(supabase, user.id, ownerFolder);
      const signedUrl = await signStoragePath(supabase, filePath, TTL_SECONDS, downloadFileName);
      await writeAuditLog(supabase, {
        actorId: user.id,
        actorRole: 'doctor',
        action: 'signed_url_issued',
        entityType: 'medical_document',
        patientId: ownerFolder,
        doctorId: user.id
      });
      return res.status(200).json({ signedUrl, expiresIn: TTL_SECONDS });
    }

    throw new ApiError(403, 'Not authorized to access this document.');
  } catch (err) {
    return sendJsonError(res, err, 'Failed to authorize document access.');
  }
}
