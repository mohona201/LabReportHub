import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const projectRef = process.env.SUPABASE_PROJECT_REF || 'qqbmenzwhbdzliuzdbqk';
const pat = process.env.SUPABASE_ACCESS_TOKEN || process.env.SUPABASE_PAT;

if (!pat) {
  console.error('Please set SUPABASE_ACCESS_TOKEN or SUPABASE_PAT environment variable.');
  process.exit(1);
}

const migrationPath = path.resolve(__dirname, '../supabase/migrations/20261030000000_create_labreporthub_schema.sql');
const sql = fs.readFileSync(migrationPath, 'utf8');

console.log(`Applying migration to Supabase project ${projectRef}...`);
console.log(`Migration size: ${sql.length} characters`);

async function run() {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${pat}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query: sql })
  });

  const responseText = await res.text();
  console.log(`HTTP Status: ${res.status}`);

  if (!res.ok) {
    console.error('Migration failed:', responseText);
    process.exit(1);
  }

  console.log('Migration response:', responseText);
  console.log('Verifying created tables...');

  const verifyRes = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${pat}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      query: `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;`
    })
  });

  const tables = await verifyRes.json();
  console.log('Public tables successfully created:', tables);
}

run().catch(err => {
  console.error('Execution error:', err);
  process.exit(1);
});

