import crypto from 'crypto';
import { getServiceRoleClient } from '../_lib/supabaseServer.js';

function sha256(text) {
  return crypto.createHash('sha256').update(String(text)).digest('hex');
}

export default async function handler(req, res) {
  // Enforce POST method
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const { token, pin } = req.body || {};

  if (!token || typeof token !== 'string') {
    return res.status(400).json({ error: 'A valid access token is required.' });
  }

  try {
    const supabase = getServiceRoleClient();
    const tokenHash = sha256(token.trim());
    const clientIp = req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown';

    // 1. Rate Limiting Check: count failed attempts in the last 15 minutes
    const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    const { count: failedCount } = await supabase
      .from('share_access_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('token_hash', tokenHash)
      .eq('was_successful', false)
      .gte('attempted_at', fifteenMinutesAgo);

    if ((failedCount || 0) >= 5) {
      return res.status(429).json({
        error: 'Too many failed verification attempts. Access is temporarily locked. Please try again later.'
      });
    }

    // 2. Query share link
    const { data: link, error: linkError } = await supabase
      .from('share_links')
      .select(`
        id,
        user_id,
        token_hash,
        pin_hash,
        recipient_name,
        expires_at,
        revoked_at
      `)
      .eq('token_hash', tokenHash)
      .maybeSingle();

    if (linkError || !link) {
      // Record failed attempt
      await supabase.from('share_access_attempts').insert({
        token_hash: tokenHash,
        ip_address: String(clientIp).slice(0, 45),
        was_successful: false
      });

      return res.status(404).json({ error: 'Invalid or expired share link.' });
    }

    // 3. Check revocation and expiration
    if (link.revoked_at || new Date(link.expires_at).getTime() < Date.now()) {
      return res.status(410).json({ error: 'This medical share link has expired or been revoked by the patient.' });
    }

    // 4. Verify PIN if required
    if (link.pin_hash) {
      if (!pin) {
        return res.status(200).json({
          requiresPin: true,
          recipientName: link.recipient_name || 'Healthcare Provider',
          expiresAt: link.expires_at
        });
      }

      const inputPinHash = sha256(String(pin).trim());
      if (inputPinHash !== link.pin_hash) {
        // Log failed PIN attempt
        await supabase.from('share_access_attempts').insert({
          token_hash: tokenHash,
          ip_address: String(clientIp).slice(0, 45),
          was_successful: false
        });

        return res.status(401).json({
          error: 'Invalid PIN or credentials.',
          requiresPin: true
        });
      }
    }

    // Record successful verification
    await supabase.from('share_access_attempts').insert({
      token_hash: tokenHash,
      ip_address: String(clientIp).slice(0, 45),
      was_successful: true
    });

    // 5. Fetch mapped reports only
    const { data: mappings, error: mapError } = await supabase
      .from('share_link_reports')
      .select(`
        report_id,
        medical_reports (
          id,
          test_name,
          short_name,
          category,
          test_date,
          diagnostic_center,
          doctor,
          notes,
          file_path,
          file_type,
          file_size,
          test_results (*)
        )
      `)
      .eq('share_link_id', link.id);

    if (mapError) throw mapError;

    // 6. Sign URLs for files using service role
    const sanitizedReports = await Promise.all(
      (mappings || []).map(async (m) => {
        const rep = m.medical_reports;
        if (!rep) return null;

        let signedUrl = null;
        let downloadUrl = null;
        if (rep.file_path) {
          const baseName = `${(rep.test_name || 'medical-report').replace(/[^a-zA-Z0-9._-]+/g, '_')}.${String(rep.file_type || '').toLowerCase() === 'pdf' ? 'pdf' : 'png'}`;
          const [{ data: signedData }, { data: downloadData }] = await Promise.all([
            supabase.storage.from('medical-reports').createSignedUrl(rep.file_path, 300),
            supabase.storage.from('medical-reports').createSignedUrl(rep.file_path, 300, { download: baseName })
          ]);
          signedUrl = signedData?.signedUrl || null;
          downloadUrl = downloadData?.signedUrl || signedUrl;
        }

        return {
          id: rep.id,
          testName: rep.test_name,
          shortName: rep.short_name,
          category: rep.category,
          testDate: rep.test_date,
          diagnosticCenter: rep.diagnostic_center,
          doctor: rep.doctor,
          notes: rep.notes,
          fileType: rep.file_type,
          fileSize: rep.file_size,
          fileUrl: signedUrl,
          downloadUrl,
          parameters: rep.test_results?.map(r => ({
            name: r.parameter_name,
            result: r.result_value,
            unit: r.unit,
            reference: r.reference_range,
            status: r.status
          })) || []
        };
      })
    );

    return res.status(200).json({
      valid: true,
      recipientName: link.recipient_name || 'Healthcare Provider',
      expiresAt: link.expires_at,
      reports: sanitizedReports.filter(Boolean)
    });
  } catch (error) {
    console.error('Share verification error:', error);
    return res.status(500).json({ error: 'Internal server error verifying share link.' });
  }
}

