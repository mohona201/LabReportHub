import { createClient } from '@supabase/supabase-js';
import config from '../config/env.js';

let supabase = null;

if (config.isSupabaseConfigured) {
  try {
    supabase = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'labreporthub_auth_session'
      }
    });
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    supabase = null;
  }
}

/**
 * Returns the active Supabase client instance or null if unconfigured.
 */
export function getSupabase() {
  return supabase;
}

/**
 * Check whether Supabase is actively configured and initialized.
 */
export function isConnected() {
  return Boolean(supabase);
}

export default supabase;

