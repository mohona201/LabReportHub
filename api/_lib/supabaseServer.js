import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey =
  process.env.SUPABASE_ANON_KEY ||
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  process.env.VITE_SUPABASE_ANON_KEY;

let serverClient = null;

/**
 * Returns a privileged Supabase client for Vercel serverless operations.
 * Throws a descriptive error if environment variables are missing.
 */
export function getServiceRoleClient() {
  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error('Server environment missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
  }

  if (!serverClient) {
    serverClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  }

  return serverClient;
}

/**
 * Returns a stateless public-key Supabase client for server-mediated Auth signup flows
 * so Supabase confirmation email dispatch works cleanly.
 */
export function getPublicAuthClient() {
  if (!supabaseUrl || !anonKey) {
    throw new Error('Server environment missing SUPABASE_URL or SUPABASE_ANON_KEY.');
  }

  return createClient(supabaseUrl, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}

export default getServiceRoleClient;
