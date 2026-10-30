import { createClient } from '@supabase/supabase-js';
import { getSupabase } from '../services/supabaseClient';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://qqbmenzwhbdzliuzdbqk.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_tpbfeVaWItE2WvoeNiYBgg_a3nJut6C';

export const supabase = getSupabase() || createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'labreporthub_auth_session'
  }
});

export default supabase;

