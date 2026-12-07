import { getSupabase } from './supabaseClient.js';

export const authService = {
  /**
   * Register a new patient account with Supabase Auth.
   */
  async signUp({ email, password, fullName, metadata = {} }) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          ...metadata,
          full_name: fullName
        }
      }
    });

    if (error) throw error;
    return data;
  },

  /**
   * Sign in with existing patient credentials.
   */
  async signIn({ email, password }) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;
    return data;
  },

  /**
   * Sign out the active patient session.
   */
  async signOut() {
    const supabase = getSupabase();
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
  },

  /**
   * Request a password reset email via Supabase Auth.
   */
  async resetPassword(email) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const redirectTo = typeof window !== 'undefined'
      ? `${window.location.origin}/login`
      : undefined;

    const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo
    });

    if (error) throw error;
    return data;
  },

  /**
   * Update authenticated patient password.
   */
  async updatePassword(newPassword) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase.auth.updateUser({
      password: newPassword
    });

    if (error) throw error;
    return data;
  },

  /**
   * Resend confirmation email for unconfirmed accounts.
   */
  async resendConfirmation(email) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const redirectTo = typeof window !== 'undefined'
      ? `${window.location.origin}/dashboard`
      : undefined;

    const { data, error } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: {
        emailRedirectTo: redirectTo
      }
    });

    if (error) throw error;
    return data;
  },

  /**
   * Retrieve currently active session.
   */
  async getSession() {
    const supabase = getSupabase();
    if (!supabase) return null;
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
      console.warn('Error fetching session:', error.message);
      return null;
    }
    return session;
  },

  /**
   * Subscribe to auth state transitions.
   */
  onAuthStateChange(callback) {
    const supabase = getSupabase();
    if (!supabase) return { data: { subscription: { unsubscribe: () => {} } } };
    return supabase.auth.onAuthStateChange(callback);
  }
};

export default authService;

