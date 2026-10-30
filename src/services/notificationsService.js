import { getSupabase } from './supabaseClient';

export const notificationsService = {
  /**
   * Fetch patient notifications ordered by creation time descending.
   */
  async getNotifications(userId) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Create an in-app notification with optional idempotency key.
   */
  async createNotification(userId, notifData) {
    const supabase = getSupabase();
    if (!supabase) return null;

    const payload = {
      user_id: userId,
      title: notifData.title,
      description: notifData.description,
      category: notifData.category || 'General',
      icon: notifData.icon || 'bell',
      read: false,
      idempotency_key: notifData.idempotency_key || null
    };

    const { data, error } = await supabase
      .from('notifications')
      .insert(payload)
      .select()
      .single();

    // If duplicate idempotency key violation, ignore quietly
    if (error && error.code === '23505') {
      return null;
    }
    if (error) throw error;
    return data;
  },

  /**
   * Mark a single notification as read.
   */
  async markAsRead(notificationId) {
    const supabase = getSupabase();
    if (!supabase) return;

    const { error } = await supabase
      .from('notifications')
      .update({
        read: true,
        read_at: new Date().toISOString()
      })
      .eq('id', notificationId);

    if (error) throw error;
  },

  /**
   * Mark all unread notifications as read for a patient.
   */
  async markAllRead(userId) {
    const supabase = getSupabase();
    if (!supabase) return;

    const { error } = await supabase
      .from('notifications')
      .update({
        read: true,
        read_at: new Date().toISOString()
      })
      .eq('user_id', userId)
      .eq('read', false);

    if (error) throw error;
  }
};

export default notificationsService;

