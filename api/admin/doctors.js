import {
  ApiError,
  createNotification,
  isValidUuid,
  requireAdminOrSecret,
  sendJsonError,
  writeAuditLog
} from '../_lib/authHelpers.js';

export default async function handler(req, res) {
  try {
    const adminCtx = await requireAdminOrSecret(req);
    const { supabase } = adminCtx;

    if (req.method === 'GET') {
      const statusFilter = req.query?.status;
      let query = supabase
        .from('doctor_profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (statusFilter && statusFilter !== 'all') {
        query = query.eq('verification_status', statusFilter);
      }

      const { data: doctors, error } = await query;
      if (error) throw error;

      const { data: logs } = await supabase
        .from('audit_logs')
        .select('*')
        .in('action', ['doctor_registered', 'doctor_approved', 'doctor_rejected', 'doctor_suspended'])
        .order('created_at', { ascending: false })
        .limit(50);

      return res.status(200).json({
        doctors: doctors || [],
        verificationLogs: logs || []
      });
    }

    if (req.method === 'POST') {
      const { doctorUserId, action, notes } = req.body || {};
      if (!isValidUuid(doctorUserId)) {
        throw new ApiError(400, 'A valid doctorUserId is required.');
      }
      if (!['approve', 'reject', 'suspend'].includes(action)) {
        throw new ApiError(400, 'Action must be approve, reject, or suspend.');
      }

      const { data: existing, error: findErr } = await supabase
        .from('doctor_profiles')
        .select('*')
        .eq('user_id', doctorUserId)
        .maybeSingle();

      if (findErr) throw findErr;
      if (!existing) {
        throw new ApiError(404, 'Doctor profile not found.');
      }

      const now = new Date().toISOString();
      let newStatus = 'approved';
      let updates = {
        verification_notes: notes?.trim() || null,
        verified_by: adminCtx.actorId,
        updated_at: now
      };

      if (action === 'approve') {
        newStatus = 'approved';
        updates.verification_status = 'approved';
        updates.verified_at = now;
        updates.rejected_at = null;
        updates.suspended_at = null;
      } else if (action === 'reject') {
        if (!notes?.trim()) {
          throw new ApiError(400, 'Please provide a reason when rejecting a doctor application.');
        }
        newStatus = 'rejected';
        updates.verification_status = 'rejected';
        updates.rejected_at = now;
      } else if (action === 'suspend') {
        if (!notes?.trim()) {
          throw new ApiError(400, 'Please provide a reason when suspending a doctor account.');
        }
        newStatus = 'suspended';
        updates.verification_status = 'suspended';
        updates.suspended_at = now;
      }

      const { data: updated, error: updErr } = await supabase
        .from('doctor_profiles')
        .update(updates)
        .eq('user_id', doctorUserId)
        .select()
        .single();

      if (updErr) throw updErr;

      await writeAuditLog(supabase, {
        actorId: adminCtx.actorId,
        actorRole: adminCtx.actorType,
        action: `doctor_${action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'suspended'}`,
        entityType: 'doctor_profile',
        entityId: updated.id,
        doctorId: doctorUserId,
        metadata: {
          previousStatus: existing.verification_status,
          newStatus,
          notes: updates.verification_notes
        }
      });

      const notifTitle =
        action === 'approve'
          ? 'Doctor Verification Approved'
          : action === 'reject'
            ? 'Doctor Verification Rejected'
            : 'Doctor Account Suspended';

      const notifDesc =
        action === 'approve'
          ? `Your LabReportHub doctor credentials (${updated.doctor_code}) have been verified. You can now connect with patients.`
          : `Your verification status was updated to ${newStatus.replace(/_/g, ' ')}. Reason: ${updates.verification_notes}`;

      await createNotification(supabase, {
        userId: doctorUserId,
        title: notifTitle,
        description: notifDesc,
        category: 'Doctor Verification',
        icon: 'shield',
        actionUrl: '/doctor/dashboard',
        metadata: { verificationStatus: newStatus }
      });

      return res.status(200).json({ doctor: updated });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return sendJsonError(res, err, 'Administrator doctor verification failed.');
  }
}
