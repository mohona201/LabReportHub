import { createClient } from '@supabase/supabase-js';
import config from '../config/env.js';

let supabase = null;

const SESSION_MODE_KEY = 'labreporthub_session_mode';

const customAuthStorage = typeof window !== 'undefined' ? {
  getItem: (key) => {
    try {
      return window.sessionStorage.getItem(key) ?? window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      const mode = window.localStorage.getItem(SESSION_MODE_KEY);
      if (mode === 'session') {
        window.sessionStorage.setItem(key, value);
        window.localStorage.removeItem(key);
      } else {
        window.localStorage.setItem(key, value);
        window.sessionStorage.removeItem(key);
      }
    } catch {
      // Ignore storage quota / private mode issues
    }
  },
  removeItem: (key) => {
    try {
      window.sessionStorage.removeItem(key);
      window.localStorage.removeItem(key);
    } catch {
      // Ignore storage removal errors
    }
  }
} : undefined;

if (config.isSupabaseConfigured) {
  try {
    supabase = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'labreporthub_auth_session',
        storage: customAuthStorage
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

