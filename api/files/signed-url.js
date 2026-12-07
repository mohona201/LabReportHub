import {
  ApiError,
  isValidUuid,
  requireActiveConnection,
  requireApprovedDiagnosticCenter,
  requireAuthenticatedUser,
  sendJsonError,
  signStoragePath,
  writeAuditLog
} from '../_lib/authHelpers.js';

const isUnlockedAdmin = (profile, user) =>
  profile?.role === 'admin' &&
  !profile?.must_change_password &&
  user?.app_metadata?.must_change_password !== true;

const deriveDownloadName = (filePath, explicitName) => {
  if (explicitName && typeof explicitName === 'string') {
    return explicitName;
  }
  const rawSegment = String(filePath || '').split('/').pop() || 'document';
  const stripped = rawSegment.replace(/^\d+-[a-z0-9]+-/i, '');
  return stripped || rawSegment || 'document';
};

async function buildSignedResponse(supabase, filePath, ttlSeconds, downloadFileName, defaultName = null) {
  const signedUrl = await signStoragePath(supabase, filePath, ttlSeconds, downloadFileName);
  const effectiveDownloadName = downloadFileName || defaultName || deriveDownloadName(filePath);
  const downloadUrl = downloadFileName
    ? signedUrl
    : await signStoragePath(supabase, filePath, ttlSeconds, effectiveDownloadName);
  return { signedUrl, downloadUrl, expiresIn: ttlSeconds };
}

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
      // Owner, approved doctor avatars (authenticated users), or unlocked admin during review
      const { data: doc } = await supabase
        .from('doctor_profiles')
        .select('user_id, verification_status')
        .eq('avatar_path', filePath)
        .maybeSingle();

      const adminAllowed = isUnlockedAdmin(profile, user);
      if (!doc || (doc.user_id !== user.id && doc.verification_status !== 'approved' && !adminAllowed)) {
        throw new ApiError(403, 'Not authorized to access this profile image.');
      }

      const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName);
      if (adminAllowed && doc.user_id !== user.id && doc.verification_status !== 'approved') {
        await writeAuditLog(supabase, {
          actorId: user.id,
          actorRole: 'admin',
          action: 'signed_url_issued',
          entityType: 'doctor_avatar',
          doctorId: doc.user_id
        });
      }
      return res.status(200).json(payload);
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
        const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName, rx.file_name);
        return res.status(200).json(payload);
      }

      if (profile?.role === 'doctor' && rx.doctor_id === user.id) {
        await requireActiveConnection(supabase, user.id, rx.patient_id);
        const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName, rx.file_name);
        await writeAuditLog(supabase, {
          actorId: user.id,
          actorRole: 'doctor',
          action: 'signed_url_issued',
          entityType: 'prescription',
          entityId: rx.id,
          patientId: rx.patient_id,
          doctorId: user.id
        });
        return res.status(200).json(payload);
      }

      if (isUnlockedAdmin(profile, user)) {
        const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName, rx.file_name);
        await writeAuditLog(supabase, {
          actorId: user.id,
          actorRole: 'admin',
          action: 'signed_url_issued',
          entityType: 'prescription',
          entityId: rx.id,
          patientId: rx.patient_id,
          doctorId: rx.doctor_id
        });
        return res.status(200).json(payload);
      }

      throw new ApiError(403, 'You are not authorized to access this prescription.');
    }

    if (kind === 'diagnostic' || subFolder === 'diagnostic') {
      const centerFolderId = segments[2];
      const orderFolderId = segments[3];
      if (!isValidUuid(centerFolderId) || !isValidUuid(orderFolderId)) {
        throw new ApiError(400, 'Invalid diagnostic file path structure.');
      }

      const { data: orderRow } = await supabase
        .from('diagnostic_test_orders')
        .select('id, center_user_id, patient_id, payment_status')
        .eq('id', orderFolderId)
        .maybeSingle();

      if (!orderRow || orderRow.patient_id !== ownerFolder || orderRow.center_user_id !== centerFolderId) {
        throw new ApiError(404, 'Diagnostic order document not found.');
      }

      const assertPaymentSettledForReport = () => {
        if (orderRow.payment_status !== 'fully_paid') {
          throw new ApiError(403, 'Diagnostic report remains locked until order payment is fully settled.');
        }
      };

      if (orderRow.patient_id === user.id) {
        assertPaymentSettledForReport();
        const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName);
        return res.status(200).json(payload);
      }

      if (profile?.role === 'diagnostic_center' && orderRow.center_user_id === user.id) {
        await requireApprovedDiagnosticCenter(req);
        assertPaymentSettledForReport();
        const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName);
        await writeAuditLog(supabase, {
          actorId: user.id,
          actorRole: 'diagnostic_center',
          action: 'signed_url_issued',
          entityType: 'diagnostic_report',
          entityId: orderRow.id,
          patientId: orderRow.patient_id
        });
        return res.status(200).json(payload);
      }

      if (profile?.role === 'doctor') {
        await requireActiveConnection(supabase, user.id, orderRow.patient_id);
        assertPaymentSettledForReport();
        const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName);
        await writeAuditLog(supabase, {
          actorId: user.id,
          actorRole: 'doctor',
          action: 'signed_url_issued',
          entityType: 'diagnostic_report',
          entityId: orderRow.id,
          patientId: orderRow.patient_id,
          doctorId: user.id
        });
        return res.status(200).json(payload);
      }

      if (isUnlockedAdmin(profile, user)) {
        const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName);
        await writeAuditLog(supabase, {
          actorId: user.id,
          actorRole: 'admin',
          action: 'signed_url_issued',
          entityType: 'diagnostic_report',
          entityId: orderRow.id,
          patientId: orderRow.patient_id
        });
        return res.status(200).json(payload);
      }

      throw new ApiError(403, 'Not authorized to access this diagnostic report.');
    }

    // Patient medical report or vaccine attachment
    if (ownerFolder === user.id) {
      const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName);
      return res.status(200).json(payload);
    }

    if (profile?.role === 'doctor') {
      await requireActiveConnection(supabase, user.id, ownerFolder);
      const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName);
      await writeAuditLog(supabase, {
        actorId: user.id,
        actorRole: 'doctor',
        action: 'signed_url_issued',
        entityType: 'medical_document',
        patientId: ownerFolder,
        doctorId: user.id
      });
      return res.status(200).json(payload);
    }

    if (isUnlockedAdmin(profile, user)) {
      const payload = await buildSignedResponse(supabase, filePath, TTL_SECONDS, downloadFileName);
      await writeAuditLog(supabase, {
        actorId: user.id,
        actorRole: 'admin',
        action: 'signed_url_issued',
        entityType: 'medical_document',
        patientId: ownerFolder
      });
      return res.status(200).json(payload);
    }

    throw new ApiError(403, 'Not authorized to access this document.');
  } catch (err) {
    return sendJsonError(res, err, 'Failed to authorize document access.');
  }
}
