#!/usr/bin/env node
/**
 * Idempotent Initial Administrator Bootstrap Script
 *
 * Uses Supabase Auth Admin API + Service Role to provision or link an administrator
 * account with must_change_password = true so first login enforces a strong password change.
 *
 * Email resolution priority:
 *   1. --email CLI flag
 *   2. INITIAL_ADMIN_EMAIL environment variable
 *   3. Project owner git config user.email
 *
 * Password resolution (required via CLI/env; never hardcoded):
 *   --password <tempPassword> OR INITIAL_ADMIN_PASSWORD env var
 */

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function parseArgs(argv) {
  const args = { forceReset: false };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--force-reset') {
      args.forceReset = true;
    } else if (token.startsWith('--') && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      args[token.slice(2)] = argv[++i];
    }
  }
  return args;
}

function resolveOwnerEmail(cliEmail) {
  if (cliEmail && cliEmail.trim()) return cliEmail.trim().toLowerCase();
  if (process.env.INITIAL_ADMIN_EMAIL && process.env.INITIAL_ADMIN_EMAIL.trim()) {
    return process.env.INITIAL_ADMIN_EMAIL.trim().toLowerCase();
  }
  try {
    const gitEmail = execSync('git config user.email', { encoding: 'utf8' }).trim().toLowerCase();
    if (gitEmail && gitEmail.includes('@')) return gitEmail;
  } catch {
    // ignore git lookup error
  }
  return null;
}

function resolveOwnerName(cliName, email) {
  if (cliName && cliName.trim()) return cliName.trim();
  if (process.env.INITIAL_ADMIN_NAME && process.env.INITIAL_ADMIN_NAME.trim()) {
    return process.env.INITIAL_ADMIN_NAME.trim();
  }
  try {
    const gitName = execSync('git config user.name', { encoding: 'utf8' }).trim();
    if (gitName) return `${gitName} (Admin)`;
  } catch {
    // ignore
  }
  return `${email.split('@')[0]} Admin`;
}

async function findAuthUserByEmail(supabase, targetEmail) {
  let page = 1;
  while (page <= 20) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = (data?.users || []).find(u => u.email?.toLowerCase() === targetEmail);
    if (match) return match;
    if (!data?.users || data.users.length < 200) break;
    page++;
  }
  return null;
}

async function main() {
  loadEnvFile(path.resolve(process.cwd(), '.env.local'));
  loadEnvFile(path.resolve(process.cwd(), '.env'));

  const args = parseArgs(process.argv.slice(2));
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
    process.exit(1);
  }

  const email = resolveOwnerEmail(args.email);
  if (!email) {
    console.error('Missing INITIAL_ADMIN_EMAIL environment variable (and no git user.email configured).');
    process.exit(1);
  }

  const tempPassword = args.password || process.env.INITIAL_ADMIN_PASSWORD || '';
  const fullName = resolveOwnerName(args.name, email);

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  const existingAuthUser = await findAuthUserByEmail(supabase, email);
  let userId = existingAuthUser?.id || null;
  let actionTaken = 'updated';

  if (existingAuthUser) {
    const { data: existingProfile, error: profErr } = await supabase
      .from('profiles')
      .select('id, role, account_status, must_change_password, password_changed_at')
      .eq('id', existingAuthUser.id)
      .maybeSingle();

    if (profErr) throw profErr;

    if (
      existingProfile &&
      existingProfile.role === 'admin' &&
      existingProfile.account_status === 'active' &&
      existingProfile.must_change_password === false &&
      existingProfile.password_changed_at &&
      !args.forceReset
    ) {
      console.log(`Initial admin "${email}" (ID: ${existingAuthUser.id}) is already active and hardened (password already rotated). No changes made.`);
      return;
    }

    if (!tempPassword) {
      console.error('Provide --password or INITIAL_ADMIN_PASSWORD when setting initial temporary password.');
      process.exit(1);
    }

    const { error: updAuthErr } = await supabase.auth.admin.updateUserById(existingAuthUser.id, {
      password: tempPassword,
      email_confirm: true,
      ban_duration: 'none',
      user_metadata: {
        ...(existingAuthUser.user_metadata || {}),
        full_name: existingAuthUser.user_metadata?.full_name || fullName
      },
      app_metadata: {
        ...(existingAuthUser.app_metadata || {}),
        must_change_password: true,
        admin_bootstrapped_at: new Date().toISOString()
      }
    });

    if (updAuthErr) {
      console.error('Supabase Auth rejected temporary password update:', updAuthErr.message);
      process.exit(1);
    }
    actionTaken = existingProfile ? 'promoted_and_temp_password_set' : 'linked_existing_auth_as_admin';
  } else {
    if (!tempPassword) {
      console.error('Provide --password or INITIAL_ADMIN_PASSWORD when creating initial admin account.');
      process.exit(1);
    }

    const { data: created, error: createErr } = await supabase.auth.admin.createUser({
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: fullName,
        username: email.split('@')[0]
      },
      app_metadata: {
        must_change_password: true,
        admin_bootstrapped_at: new Date().toISOString()
      }
    });

    if (createErr) {
      console.error('Supabase Auth rejected admin creation:', createErr.message);
      process.exit(1);
    }
    userId = created.user.id;
    actionTaken = 'created_initial_admin';
  }

  const now = new Date().toISOString();
  const { data: profile, error: upsertErr } = await supabase
    .from('profiles')
    .upsert(
      {
        id: userId,
        full_name: fullName,
        username: email.split('@')[0],
        role: 'admin',
        account_status: 'active',
        suspended_at: null,
        suspended_reason: null,
        deactivated_at: null,
        deactivation_reason: null,
        must_change_password: true,
        password_changed_at: null,
        updated_at: now
      },
      { onConflict: 'id' }
    )
    .select('id, role, account_status, must_change_password')
    .single();

  if (upsertErr) throw upsertErr;

  await supabase.from('audit_logs').insert({
    actor_id: userId,
    actor_role: 'system',
    action: 'initial_admin_bootstrapped',
    entity_type: 'profile',
    entity_id: userId,
    metadata: {
      email,
      mode: actionTaken,
      mustChangePassword: true
    }
  });

  console.log(
    JSON.stringify(
      {
        status: 'ok',
        mode: actionTaken,
        email,
        userId: profile.id,
        role: profile.role,
        accountStatus: profile.account_status,
        mustChangePassword: profile.must_change_password
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('Admin bootstrap failed:', err.message || err);
  process.exit(1);
});
