import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://qqbmenzwhbdzliuzdbqk.supabase.co';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_tpbfeVaWItE2WvoeNiYBgg_a3nJut6C';

export const supabase = createClient(supabaseUrl, supabaseKey);

export default supabase;

