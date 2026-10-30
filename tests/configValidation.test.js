import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSupabaseConfig, config } from '../src/config/env.js';

test('validateSupabaseConfig rejects null, empty, and undefined values', () => {
  assert.equal(validateSupabaseConfig(null, null), false);
  assert.equal(validateSupabaseConfig('', ''), false);
  assert.equal(validateSupabaseConfig(undefined, undefined), false);
  assert.equal(validateSupabaseConfig('https://example.supabase.co', ''), false);
  assert.equal(validateSupabaseConfig('', 'some-key'), false);
});

test('validateSupabaseConfig rejects placeholder templates and mock URLs', () => {
  assert.equal(
    validateSupabaseConfig('https://your-project-id.supabase.co', 'your-anon-key'),
    false
  );
  assert.equal(
    validateSupabaseConfig('https://YOUR_PROJECT_REF.supabase.co', 'YOUR_SUPABASE_ANON_KEY'),
    false
  );
  assert.equal(
    validateSupabaseConfig('https://placeholder-url.com', 'placeholder-key'),
    false
  );
  assert.equal(
    validateSupabaseConfig('ftp://some-host.supabase.co', 'real-looking-key'),
    false
  );
});

test('validateSupabaseConfig accepts properly structured production URLs and keys', () => {
  const validUrl = 'https://abcdefghijklm.supabase.co';
  const validKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.dummy-signature-string';

  assert.equal(validateSupabaseConfig(validUrl, validKey), true);
});

test('config.isSupabaseConfigured returns boolean matching environment state', () => {
  assert.equal(typeof config.isSupabaseConfigured, 'boolean');
});

