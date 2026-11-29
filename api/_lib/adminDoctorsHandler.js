import {
  ApiError,
  createNotification,
  isValidUuid,
  requireAdminOrSecret,
  sendJsonError,
  writeAuditLog
} from './authHelpers.js';

function buildVerificationUpdate({ action, notes, actorId }) {
  const now = new Date().toISOString();
  const updates = {
    verification_notes: notes?.trim() || null,
    verified_by: actorId,
    updated_at: now
  };

  if (action === 'approve') {
    updates.verification_status = 'approved';
    updates.verified_at = now;
    updates.rejected_at = null;
    updates.suspended_at = null;
  } else if (action === 'reject') {
    if (!notes?.trim()) {
      throw new ApiError(400, 'Please provide a clear administrative reason when rejecting an application.');
    }
    updates.verification_status = 'rejected';
    updates.rejected_at = now;
  } else if (action === 'suspend') {
    if (!notes?.trim()) {
      throw new ApiError(400, 'Please provide a clear administrative reason when suspending an account.');
    }
    updates.verification_status = 'suspended';
    updates.suspended_at = now;
  } else {
    throw new ApiError(400, 'Action must be approve, reject, or suspend.');
  }

  return updates;
}

export default async function adminDoctorsHandler(req, res) {
  try {
    const adminCtx = await requireAdminOrSecret(req);
    const { supabase } = adminCtx;

    if (req.method === 'GET') {
      const statusFilter = req.query?.status;
      const entity = req.query?.entity || 'all';

      let doctors = [];
      let diagnosticCenters = [];

      if (entity === 'all' || entity === 'doctor') {
        let docQuery = supabase
          .from('doctor_profiles')
          .select('*')
          .order('created_at', { ascending: false });

        if (statusFilter && statusFilter !== 'all') {
          docQuery = docQuery.eq('verification_status', statusFilter);
        }
        const { data, error } = await docQuery;
        if (error) throw error;
        doctors = data || [];
      }

      if (entity === 'all' || entity === 'diagnostic_center') {
        let dcQuery = supabase
          .from('diagnostic_centers')
          .select('*')
          .order('created_at', { ascending: false });

        if (statusFilter && statusFilter !== 'all') {
          dcQuery = dcQuery.eq('verification_status', statusFilter);
        }
        const { data, error } = await dcQuery;
        if (error && error.code !== '42P01') throw error;
        diagnosticCenters = data || [];
      }

      const { data: logs } = await supabase
        .from('audit_logs')
        .select('*')
        .in('action', [
          'doctor_registered',
          'doctor_approved',
          'doctor_rejected',
          'doctor_suspended',
          'diagnostic_center_registered',
          'diagnostic_center_approved',
          'diagnostic_center_rejected',
          'diagnostic_center_suspended'
        ])
        .order('created_at', { ascending: false })
        .limit(60);

      return res.status(200).json({
        doctors,
        diagnosticCenters,
        verificationLogs: logs || []
      });
    }

    if (req.method === 'POST') {
      const {
        entityType = 'doctor',
        doctorUserId,
        centerUserId,
        targetUserId,
        action,
        notes
      } = req.body || {};

      const resolvedTargetId = targetUserId || (entityType === 'diagnostic_center' ? centerUserId : doctorUserId);

      if (!isValidUuid(resolvedTargetId)) {
        throw new ApiError(
          400,
          entityType === 'diagnostic_center'
            ? 'A valid centerUserId is required.'
            : 'A valid doctorUserId is required.'
        );
      }

      const updates = buildVerificationUpdate({
        action,
        notes,
        actorId: adminCtx.actorId
      });
      const newStatus = updates.verification_status;

      if (entityType === 'diagnostic_center') {
        const { data: existing, error: findErr } = await supabase
          .from('diagnostic_centers')
          .select('*')
          .eq('user_id', resolvedTargetId)
          .maybeSingle();

        if (findErr) throw findErr;
        if (!existing) {
          throw new ApiError(404, 'Diagnostic center profile not found.');
        }

        const { data: updated, error: updErr } = await supabase
          .from('diagnostic_centers')
          .update(updates)
          .eq('user_id', resolvedTargetId)
          .select()
          .single();

        if (updErr) throw updErr;

        const verb = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'suspended';
        await writeAuditLog(supabase, {
          actorId: adminCtx.actorId,
          actorRole: adminCtx.actorType,
          action: `diagnostic_center_${verb}`,
          entityType: 'diagnostic_center',
          entityId: updated.id,
          metadata: {
            centerUserId: resolvedTargetId,
            previousStatus: existing.verification_status,
            newStatus,
            notes: updates.verification_notes
          }
        });

        await createNotification(supabase, {
          userId: resolvedTargetId,
          title:
            action === 'approve'
              ? 'Diagnostic Center Verification Approved'
              : action === 'reject'
                ? 'Diagnostic Center Verification Rejected'
                : 'Diagnostic Center Account Suspended',
          description:
            action === 'approve'
              ? `Your diagnostic center (${updated.center_name}, ${updated.center_code}) is now verified and active for doctor referrals, patient management, billing, and report publication.`
              : `Your center verification status changed to ${newStatus.replace(/_/g, ' ')}. Reason: ${updates.verification_notes}`,
          category: 'Diagnostic Center Verification',
          icon: 'shield',
          actionUrl: '/diagnostic-center/dashboard',
          metadata: { verificationStatus: newStatus }
        });

        return res.status(200).json({ diagnosticCenter: updated });
      }

      const { data: existing, error: findErr } = await supabase
        .from('doctor_profiles')
        .select('*')
        .eq('user_id', resolvedTargetId)
        .maybeSingle();

      if (findErr) throw findErr;
      if (!existing) {
        throw new ApiError(404, 'Doctor profile not found.');
      }

      const { data: updated, error: updErr } = await supabase
        .from('doctor_profiles')
        .update(updates)
        .eq('user_id', resolvedTargetId)
        .select()
        .single();

      if (updErr) throw updErr;

      const verb = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'suspended';
      await writeAuditLog(supabase, {
        actorId: adminCtx.actorId,
        actorRole: adminCtx.actorType,
        action: `doctor_${verb}`,
        entityType: 'doctor_profile',
        entityId: updated.id,
        doctorId: resolvedTargetId,
        metadata: {
          previousStatus: existing.verification_status,
          newStatus,
          notes: updates.verification_notes
        }
      });

      await createNotification(supabase, {
        userId: resolvedTargetId,
        title:
          action === 'approve'
            ? 'Doctor Verification Approved'
            : action === 'reject'
              ? 'Doctor Verification Rejected'
              : 'Doctor Account Suspended',
        description:
          action === 'approve'
            ? `Your LabReportHub doctor credentials (${updated.doctor_code}) have been verified. You can now connect with patients.`
            : `Your verification status was updated to ${newStatus.replace(/_/g, ' ')}. Reason: ${updates.verification_notes}`,
        category: 'Doctor Verification',
        icon: 'shield',
        actionUrl: '/doctor/dashboard',
        metadata: { verificationStatus: newStatus }
      });

      return res.status(200).json({ doctor: updated });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return sendJsonError(res, err, 'Administrator verification operation failed.');
  }
}
