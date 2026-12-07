import { getServiceRoleClient } from '../_lib/supabaseServer.js';
import { ApiError, getBearerToken, sendJsonError, writeAuditLog } from '../_lib/authHelpers.js';

async function collectAllUserStoragePaths(storageBucket, prefix) {
  const paths = [];
  const { data: items, error } = await storageBucket.list(prefix, { limit: 1000 });
  if (error || !items) return paths;

  for (const item of items) {
    const fullPath = `${prefix}/${item.name}`;
    if (item.id === null) {
      const nested = await collectAllUserStoragePaths(storageBucket, fullPath);
      paths.push(...nested);
    } else {
      paths.push(fullPath);
    }
  }
  return paths;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const token = getBearerToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Missing authorization header.' });
  }

  try {
    const supabase = getServiceRoleClient();

    // 1. Verify caller identity using JWT
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }

    const userId = user.id;

    // 2. Check role & ledger constraints BEFORE deleting any storage or user rows
    const { data: profile } = await supabase
      .from('profiles')
      .select('role, account_status')
      .eq('id', userId)
      .maybeSingle();

    if (profile?.role === 'admin') {
      throw new ApiError(
        409,
        'Administrator accounts cannot be self-deleted from profile settings. Ask another active administrator to review and deactivate the account.'
      );
    }

    const { count: txCount, error: txErr } = await supabase
      .from('diagnostic_payment_transactions')
      .select('id', { count: 'exact', head: true })
      .or(`patient_id.eq.${userId},center_user_id.eq.${userId},recorded_by.eq.${userId}`);

    if (txErr) throw txErr;
    if ((txCount || 0) > 0) {
      throw new ApiError(
        409,
        'Permanent account deletion is blocked because immutable diagnostic billing ledger entries are linked to this account. Please contact an administrator to deactivate your account.'
      );
    }

    // 3. Delete from auth.users first (cascades profiles, medical_reports, etc.)
    const { error: deleteUserError } = await supabase.auth.admin.deleteUser(userId);
    if (deleteUserError) {
      throw deleteUserError;
    }

    // 4. Clean up private storage files belonging to this user AFTER auth deletion succeeds
    try {
      const bucket = supabase.storage.from('medical-reports');
      const pathsToDelete = await collectAllUserStoragePaths(bucket, userId);
      if (pathsToDelete.length > 0) {
        await bucket.remove(pathsToDelete);
      }
    } catch (storageErr) {
      console.warn('Storage cleanup warning:', storageErr.message);
    }

    await writeAuditLog(supabase, {
      actorId: null,
      actorRole: profile?.role || 'patient',
      action: 'user_self_deleted',
      entityType: 'profile',
      entityId: userId,
      metadata: { selfDeletedUserId: userId }
    }).catch(() => {});

    return res.status(200).json({
      success: true,
      message: 'Account and associated medical records permanently deleted.'
    });
  } catch (error) {
    return sendJsonError(res, error, 'Failed to complete account deletion.');
  }
}
