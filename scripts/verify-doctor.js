#!/usr/bin/env node
/**
 * Operator CLI Procedure for Doctor Verification & Admin Role Assignment
 * Usage:
 *   node scripts/verify-doctor.js --list
 *   node scripts/verify-doctor.js --approve DR-XXXXXXXX
 *   node scripts/verify-doctor.js --reject DR-XXXXXXXX --reason "License could not be verified"
 *   node scripts/verify-doctor.js --suspend DR-XXXXXXXX --reason "Temporary compliance review"
 *   node scripts/verify-doctor.js --make-admin admin@example.com
 *
 * Requires SUPABASE_URL (or VITE_SUPABASE_URL) and SUPABASE_SERVICE_ROLE_KEY in environment / .env.local.
 */

import fs from 'node:fs';
import path from 'node:path';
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

loadEnvFile(path.resolve(process.cwd(), '.env.local'));
loadEnvFile(path.resolve(process.cwd(), '.env'));

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token.startsWith('--')) {
      const key = token.slice(2);
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        args[key] = true;
      } else {
        args[key] = next;
        i++;
      }
    }
  }
  return args;
}

async function resolveEntity(identifier) {
  const clean = String(identifier || '').trim();
  const isUuid = /^[0-9a-f-]{36}$/i.test(clean);
  if (clean.toUpperCase().startsWith('DC-')) {
    const { data, error } = await supabase
      .from('diagnostic_centers')
      .select('*')
      .eq('center_code', clean.toUpperCase())
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error(`Diagnostic center not found for code "${clean}".`);
    return { kind: 'diagnostic_center', record: data };
  }

  const docQuery = supabase.from('doctor_profiles').select('*');
  const { data: doc, error: docErr } = isUuid
    ? await docQuery.eq('user_id', clean).maybeSingle()
    : await docQuery.eq('doctor_code', clean.toUpperCase()).maybeSingle();
  if (docErr) throw docErr;
  if (doc) return { kind: 'doctor', record: doc };

  if (isUuid) {
    const { data: dc, error: dcErr } = await supabase
      .from('diagnostic_centers')
      .select('*')
      .eq('user_id', clean)
      .maybeSingle();
    if (dcErr) throw dcErr;
    if (dc) return { kind: 'diagnostic_center', record: dc };
  }

  throw new Error(`Doctor or diagnostic center not found for identifier "${clean}".`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.list) {
    const { data, error } = await supabase
      .from('doctor_profiles')
      .select('user_id, doctor_code, full_name, professional_title, specialization, license_number, country_of_practice, verification_status, created_at, verified_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    console.log('--- Doctors ---');
    console.table(data || []);

    const { data: dcs, error: dcErr } = await supabase
      .from('diagnostic_centers')
      .select('user_id, center_code, center_name, registration_number, city, country, verification_status, created_at, verified_at')
      .order('created_at', { ascending: false });
    if (!dcErr) {
      console.log('--- Diagnostic Centers ---');
      console.table(dcs || []);
    }
    return;
  }

  if (args['make-admin']) {
    const target = String(args['make-admin']).trim().toLowerCase();
    const { data: userList, error: listErr } = await supabase.auth.admin.listUsers({ perPage: 1000 });
    if (listErr) throw listErr;
    const match = (userList.users || []).find(
      u => u.id === target || (u.email || '').toLowerCase() === target
    );
    if (!match) throw new Error(`Auth user not found for "${target}".`);

    const { error: updErr } = await supabase
      .from('profiles')
      .update({ role: 'admin', updated_at: new Date().toISOString() })
      .eq('id', match.id);
    if (updErr) throw updErr;

    await supabase.from('audit_logs').insert({
      actor_role: 'operator_cli',
      action: 'admin_role_granted',
      entity_type: 'profile',
      entity_id: match.id,
      metadata: { targetUserId: match.id }
    });

    console.log(`Granted admin role to user ${match.id} (${match.email}).`);
    return;
  }

  const action = args.approve ? 'approve' : args.reject ? 'reject' : args.suspend ? 'suspend' : null;
  const identifier = args.approve || args.reject || args.suspend;

  if (!action || typeof identifier !== 'string') {
    console.log('Usage: node scripts/verify-doctor.js [--list | --approve <CODE|UUID> | --reject <CODE|UUID> --reason "..." | --suspend <CODE|UUID> --reason "..." | --make-admin <EMAIL|UUID>]');
    process.exit(1);
  }

  const resolved = await resolveEntity(identifier);
  const entityKind = resolved.kind;
  const targetRecord = resolved.record;
  const reason = typeof args.reason === 'string' ? args.reason.trim() : null;
  if ((action === 'reject' || action === 'suspend') && !reason) {
    throw new Error(`--reason is required when ${action}ing an account.`);
  }

  const now = new Date().toISOString();
  const updates = {
    verification_status: action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'suspended',
    verification_notes: reason,
    updated_at: now
  };
  if (action === 'approve') {
    updates.verified_at = now;
    updates.rejected_at = null;
    updates.suspended_at = null;
  } else if (action === 'reject') {
    updates.rejected_at = now;
  } else {
    updates.suspended_at = now;
  }

  if (entityKind === 'diagnostic_center') {
    const { data: updated, error: updErr } = await supabase
      .from('diagnostic_centers')
      .update(updates)
      .eq('user_id', targetRecord.user_id)
      .select()
      .single();
    if (updErr) throw updErr;

    await supabase.from('audit_logs').insert({
      actor_role: 'operator_cli',
      action: `diagnostic_center_${updated.verification_status}`,
      entity_type: 'diagnostic_center',
      entity_id: updated.id,
      metadata: {
        centerUserId: targetRecord.user_id,
        previousStatus: targetRecord.verification_status,
        newStatus: updated.verification_status,
        notes: reason
      }
    });

    await supabase.from('notifications').insert({
      user_id: targetRecord.user_id,
      title: action === 'approve' ? 'Diagnostic Center Verification Approved' : `Diagnostic Center Verification Updated: ${updated.verification_status}`,
      description: action === 'approve'
        ? `Your diagnostic center (${updated.center_name}, ${updated.center_code}) is now approved.`
        : `Verification status changed to ${updated.verification_status}. Reason: ${reason}`,
      category: 'Diagnostic Center Verification',
      icon: 'shield',
      action_url: '/diagnostic-center/dashboard',
      read: false
    });

    console.log(`Updated ${updated.center_name} (${updated.center_code}) -> ${updated.verification_status}`);
    return;
  }

  const { data: updated, error: updErr } = await supabase
    .from('doctor_profiles')
    .update(updates)
    .eq('user_id', targetRecord.user_id)
    .select()
    .single();
  if (updErr) throw updErr;

  await supabase.from('audit_logs').insert({
    actor_role: 'operator_cli',
    action: `doctor_${updated.verification_status}`,
    entity_type: 'doctor_profile',
    entity_id: updated.id,
    doctor_id: targetRecord.user_id,
    metadata: { previousStatus: targetRecord.verification_status, newStatus: updated.verification_status, notes: reason }
  });

  await supabase.from('notifications').insert({
    user_id: targetRecord.user_id,
    title: action === 'approve' ? 'Doctor Verification Approved' : `Doctor Verification Updated: ${updated.verification_status}`,
    description: action === 'approve'
      ? `Your doctor credentials (${updated.doctor_code}) are now approved.`
      : `Verification status changed to ${updated.verification_status}. Reason: ${reason}`,
    category: 'Doctor Verification',
    icon: 'shield',
    action_url: '/doctor/dashboard',
    read: false
  });

  console.log(`Updated ${updated.full_name} (${updated.doctor_code}) -> ${updated.verification_status}`);
}

main().catch((err) => {
  console.error('Verification command failed:', err.message);
  process.exit(1);
});
