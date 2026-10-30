import { getSupabase } from './supabaseClient';
import { SRS_LEAD_TIME_OPTIONS } from '../utils/dateUtils';

export const remindersService = {
  /**
   * Fetch all reminders for the authenticated user, ordered by due_date ascending.
   */
  async getReminders(userId) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase
      .from('reminders')
      .select('*')
      .eq('user_id', userId)
      .order('due_date', { ascending: true });

    if (error) throw error;
    return data || [];
  },

  /**
   * Create a new reminder.
   */
  async createReminder(userId, reminderData) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    if (!SRS_LEAD_TIME_OPTIONS.includes(reminderData.advance_notice)) {
      throw new Error(`Invalid advance notice interval. Must be one of: ${SRS_LEAD_TIME_OPTIONS.join(', ')}`);
    }

    const payload = {
      user_id: userId,
      type: reminderData.type || 'test',
      title: reminderData.title,
      category: reminderData.category || (reminderData.type === 'vaccine' ? 'Vaccine Reminder' : 'Test Reminder'),
      description: reminderData.description || null,
      due_date: reminderData.due_date,
      reminder_time: reminderData.reminder_time || '09:00 AM',
      advance_notice: reminderData.advance_notice,
      linked_report_id: reminderData.linked_report_id || null,
      linked_vaccine_id: reminderData.linked_vaccine_id || null,
      status: reminderData.status || 'upcoming'
    };

    const { data, error } = await supabase
      .from('reminders')
      .insert(payload)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Update a reminder's details or status.
   */
  async updateReminder(reminderId, updates) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase
      .from('reminders')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', reminderId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Delete a scheduled reminder.
   */
  async deleteReminder(reminderId) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { error } = await supabase
      .from('reminders')
      .delete()
      .eq('id', reminderId);

    if (error) throw error;
  }
};

export default remindersService;

