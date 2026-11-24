import { getSupabase } from './supabaseClient';

export async function apiRequest(path, { method = 'GET', body = null, requireAuth = true, extraHeaders = {} } = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...extraHeaders
  };

  if (requireAuth) {
    const supabase = getSupabase();
    if (!supabase) {
      throw new Error('Supabase client is not configured.');
    }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      throw new Error('Your session has expired. Please sign in again.');
    }
    headers.Authorization = `Bearer ${session.access_token}`;
  }

  const res = await fetch(path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  const text = await res.text();
  let data = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }

  return data;
}

export default apiRequest;
