import { getServiceRoleClient } from '../_lib/supabaseServer.js';
import { timingSafeCompare } from '../_lib/authHelpers.js';

export const NOTICE_OFFSET_DAYS = {
  'Same day': 0,
  '1 day': 1,
  '3 days': 3,
  '1 week': 7,
  '1 month': 30
};

export function getLocalDateInTimezone(date, timezone = 'UTC') {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone || 'UTC',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(date);
  } catch {
    return date.toISOString().split('T')[0];
  }
}

export function addDaysIso(isoDate, days) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().split('T')[0];
}

export function isReminderDueForEvaluation(reminder, now = new Date(), timezone = 'UTC') {
  const localToday = getLocalDateInTimezone(now, timezone);
  const offsetDays = NOTICE_OFFSET_DAYS[reminder?.advance_notice] ?? 0;
  const triggerUntilDate = addDaysIso(localToday, offsetDays);
  return {
    due: Boolean(reminder?.due_date && reminder.due_date <= triggerUntilDate),
    localToday,
    triggerUntilDate
  };
}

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
    const now = new Date();

    // 2. Fetch upcoming reminders not yet notified, plus user timezones for accurate notice matching
    const { data: upcomingReminders, error: queryError } = await supabase
      .from('reminders')
      .select('*')
      .eq('status', 'upcoming')
      .is('notified_at', null);

    if (queryError) throw queryError;

    const userIds = Array.from(new Set((upcomingReminders || []).map(r => r.user_id).filter(Boolean)));
    const tzMap = new Map();
    if (userIds.length > 0) {
      const { data: profs } = await supabase.from('profiles').select('id, timezone').in('id', userIds);
      (profs || []).forEach(p => tzMap.set(p.id, p.timezone || 'UTC'));
    }

    let processedCount = 0;

    for (const reminder of (upcomingReminders || [])) {
      const userTz = tzMap.get(reminder.user_id) || 'UTC';
      const { due, localToday } = isReminderDueForEvaluation(reminder, now, userTz);
      if (!due) {
        continue;
      }

      const idempotencyKey = `cron_rem_${reminder.id}_${localToday}`;

      // Insert in-app notification idempotently
      await supabase.from('notifications').insert({
        user_id: reminder.user_id,
        title: `Reminder Due: ${reminder.title}`,
        description: reminder.description || `Your scheduled ${reminder.type} reminder is due on ${reminder.due_date}.`,
        category: reminder.category || 'Reminder Due',
        icon: 'bell',
        read: false,
        idempotency_key: idempotencyKey
      });

      // Mark reminder as notified
      await supabase
        .from('reminders')
        .update({
          notified_at: now.toISOString(),
          updated_at: now.toISOString()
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

