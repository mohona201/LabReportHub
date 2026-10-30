import { getSupabase } from './supabaseClient';
import { generateSecureToken, sha256Hex } from '../utils/cryptoUtils';

export const shareService = {
  /**
   * Create a new secure share link.
   * Generates a random cryptographic token, stores SHA-256 hashes of the token and optional PIN,
   * maps selected reports, and returns the raw link URL only once.
   */
  async createShareLink(userId, { reportIds, recipientName, expiryDays = '7', pin = '' }) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    if (!reportIds || reportIds.length === 0) {
      throw new Error('Please select at least one report to share.');
    }

    if (pin && !/^\d{4,6}$/.test(pin.trim())) {
      throw new Error('PIN must be a 4 to 6 digit numeric code.');
    }

    // 1. Generate high-entropy token
    const rawToken = generateSecureToken(24);
    const tokenHash = await sha256Hex(rawToken);

    // 2. Hash optional PIN
    const pinHash = pin.trim() ? await sha256Hex(pin.trim()) : null;

    // 3. Compute expiration timestamp
    const days = parseInt(expiryDays, 10) || 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + days);

    // 4. Insert into share_links
    const { data: shareLink, error: linkError } = await supabase
      .from('share_links')
      .insert({
        user_id: userId,
        token_hash: tokenHash,
        pin_hash: pinHash,
        recipient_name: recipientName || null,
        expires_at: expiresAt.toISOString()
      })
      .select()
      .single();

    if (linkError) throw linkError;

    // 5. Insert mapped reports into share_link_reports
    const mapPayload = reportIds.map(reportId => ({
      share_link_id: shareLink.id,
      report_id: reportId
    }));

    const { error: mapError } = await supabase
      .from('share_link_reports')
      .insert(mapPayload);

    if (mapError) {
      // Rollback share link if mapping fails
      await supabase.from('share_links').delete().eq('id', shareLink.id);
      throw mapError;
    }

    // Return the generated link with raw token (one-time return)
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareUrl = `${origin}/share/${rawToken}`;

    return {
      shareLink,
      shareUrl,
      rawToken,
      expiresAt: expiresAt.toISOString(),
      requiresPin: Boolean(pinHash)
    };
  },

  /**
   * List all share links created by the authenticated patient.
   */
  async listShareLinks(userId) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase
      .from('share_links')
      .select(`
        id,
        recipient_name,
        expires_at,
        revoked_at,
        created_at,
        pin_hash,
        share_link_reports (
          report_id,
          medical_reports (id, test_name, test_date, category)
        )
      `)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []).map(link => ({
      id: link.id,
      recipientName: link.recipient_name,
      createdAt: link.created_at,
      expiresAt: link.expires_at,
      isRevoked: Boolean(link.revoked_at),
      hasPin: Boolean(link.pin_hash),
      isExpired: new Date(link.expires_at).getTime() < Date.now(),
      reportCount: link.share_link_reports?.length || 0,
      reports: link.share_link_reports?.map(r => r.medical_reports) || []
    }));
  },

  /**
   * Revoke an active share link immediately.
   */
  async revokeShareLink(linkId) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { error } = await supabase
      .from('share_links')
      .update({
        revoked_at: new Date().toISOString()
      })
      .eq('id', linkId);

    if (error) throw error;
  }
};

export default shareService;

