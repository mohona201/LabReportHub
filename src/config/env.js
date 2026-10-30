/**
 * Centralized Environment Configuration
 * Safely accesses Vite client environment variables and validates readiness.
 * Never stores or accesses server secrets in this module.
 */

export function validateSupabaseConfig(url, key) {
  const safeUrl = (url || '').trim();
  const safeKey = (key || '').trim();
  return Boolean(
    safeUrl &&
    safeKey &&
    !safeUrl.includes('placeholder') &&
    !safeKey.includes('placeholder') &&
    !safeUrl.includes('YOUR_PROJECT_REF') &&
    !safeKey.includes('YOUR_SUPABASE') &&
    !safeUrl.includes('your-project-id') &&
    safeUrl.startsWith('http')
  );
}

const envSource = (typeof import.meta !== 'undefined' && import.meta.env)
  ? import.meta.env
  : (typeof process !== 'undefined' && process.env ? process.env : {});

const rawSupabaseUrl = envSource.VITE_SUPABASE_URL?.trim();
const rawSupabaseKey = (
  envSource.VITE_SUPABASE_PUBLISHABLE_KEY ||
  envSource.VITE_SUPABASE_ANON_KEY
)?.trim();

export const config = {
  supabaseUrl: rawSupabaseUrl || '',
  supabaseKey: rawSupabaseKey || '',
  isSupabaseConfigured: validateSupabaseConfig(rawSupabaseUrl, rawSupabaseKey),
  appUrl: (envSource.VITE_APP_URL || (typeof window !== 'undefined' ? window.location?.origin : '') || '').replace(/\/$/, '')
};

export default config;
