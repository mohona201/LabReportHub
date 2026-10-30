import { getServiceRoleClient } from '../_lib/supabaseServer.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing authorization header.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const supabase = getServiceRoleClient();

    // 1. Verify caller identity using JWT
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return res.status(401).json({ error: 'Invalid or expired session token.' });
    }

    const userId = user.id;

    // 2. Clean up private storage files belonging to this user
    try {
      const { data: files } = await supabase.storage
        .from('medical-reports')
        .list(userId);

      if (files && files.length > 0) {
        // Find nested files/directories
        const pathsToDelete = files.map(f => `${userId}/${f.name}`);
        await supabase.storage.from('medical-reports').remove(pathsToDelete);
      }
    } catch (storageErr) {
      console.warn('Storage cleanup warning:', storageErr.message);
    }

    // 3. Delete from auth.users (cascades profiles, medical_reports, etc.)
    const { error: deleteUserError } = await supabase.auth.admin.deleteUser(userId);
    if (deleteUserError) {
      throw deleteUserError;
    }

    return res.status(200).json({
      success: true,
      message: 'Account and associated medical records permanently deleted.'
    });
  } catch (error) {
    console.error('Account deletion error:', error);
    return res.status(500).json({ error: 'Failed to complete account deletion.' });
  }
}

