import { getServiceRoleClient } from '../_lib/supabaseServer.js';
import { timingSafeCompare } from '../_lib/authHelpers.js';

export default async function handler(req, res) {
  // Only accept GET or POST
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // 1. Verify CRON_SECRET using constant-time comparison
  const authHeader = req.headers.authorization || '';
  const expectedSecret = process.env.CRON_SECRET;

  if (!expectedSecret || !timingSafeCompare(authHeader, `Bearer ${expectedSecret}`)) {
    return res.status(401).json({ error: 'Unauthorized: Invalid cron secret.' });
  }

  try {
    const supabase = getServiceRoleClient();
    const today = new Date().toISOString().split('T')[0];

    // 2. Fetch upcoming reminders due today or earlier that haven't been notified yet
    const { data: dueReminders, error: queryError } = await supabase
      .from('reminders')
      .select('*')
      .eq('status', 'upcoming')
      .lte('due_date', today)
      .is('notified_at', null);

    if (queryError) throw queryError;

    let processedCount = 0;

    for (const reminder of (dueReminders || [])) {
      const idempotencyKey = `cron_rem_${reminder.id}_${today}`;

      // Insert in-app notification idempotently
      await supabase.from('notifications').insert({
        user_id: reminder.user_id,
        title: `Reminder Due: ${reminder.title}`,
        description: reminder.description || `Your scheduled ${reminder.type} reminder is due today.`,
        category: reminder.category || 'Reminder Due',
        icon: 'bell',
        read: false,
        idempotency_key: idempotencyKey
      });

      // Mark reminder as notified
      await supabase
        .from('reminders')
        .update({
          notified_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq('id', reminder.id);

      processedCount++;
    }

    return res.status(200).json({
      success: true,
      processed: processedCount,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Cron reminder processing error:', error);
    return res.status(500).json({ error: 'Internal error processing reminders.' });
  }
}

