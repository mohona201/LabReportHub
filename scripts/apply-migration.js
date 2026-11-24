import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRODUCTION_PROJECT_REF = 'qqbmenzwhbdzliuzdbqk';

function parseArgs(argv) {
  const args = { file: null, allowProduction: false, recordVersion: true };
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === '--allow-production') {
      args.allowProduction = true;
    } else if (token === '--no-record') {
      args.recordVersion = false;
    } else if (token === '--file' && argv[i + 1]) {
      args.file = argv[++i];
    }
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const projectRef = (process.env.SUPABASE_PROJECT_REF || '').trim();
const pat = process.env.SUPABASE_ACCESS_TOKEN || process.env.SUPABASE_PAT;

if (!projectRef) {
  console.error('Error: SUPABASE_PROJECT_REF environment variable is required (no implicit production default).');
  process.exit(1);
}

if (projectRef === PRODUCTION_PROJECT_REF && !args.allowProduction) {
  console.error(
    `ABORTED: Target ref "${projectRef}" is the protected production project. Pass --allow-production explicitly only after staging verification is approved.`
  );
  process.exit(1);
}

if (!pat) {
  console.error('Error: Set SUPABASE_ACCESS_TOKEN or SUPABASE_PAT environment variable.');
  process.exit(1);
}

const migrationsDir = path.resolve(__dirname, '../supabase/migrations');
const targetFile = args.file
  ? path.resolve(process.cwd(), args.file)
  : path.join(migrationsDir, '20261030000000_create_labreporthub_schema.sql');

if (!fs.existsSync(targetFile)) {
  console.error(`Error: Migration file not found: ${targetFile}`);
  process.exit(1);
}

const sql = fs.readFileSync(targetFile, 'utf8');
const fileBase = path.basename(targetFile);
const versionMatch = fileBase.match(/^(\d{14})_(.+)\.sql$/);

console.log(`Applying migration "${fileBase}" to Supabase project "${projectRef}" (${sql.length} chars)...`);

async function executeManagementQuery(query) {
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${pat}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query })
  });

  const responseText = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${responseText}`);
  }
  return responseText ? JSON.parse(responseText) : [];
}

async function run() {
  await executeManagementQuery(sql);

  if (args.recordVersion && versionMatch) {
    const [, version, name] = versionMatch;
    const escapedName = name.replace(/'/g, "''");
    await executeManagementQuery(
      `INSERT INTO supabase_migrations.schema_migrations (version, name) VALUES ('${version}', '${escapedName}') ON CONFLICT (version) DO NOTHING;`
    );
    console.log(`Recorded migration version ${version} (${name}) in supabase_migrations.schema_migrations.`);
  }

  const tables = await executeManagementQuery(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name;`
  );
  console.log('Verified public tables:', tables.map(t => t.table_name));
}

run().catch((err) => {
  console.error('Migration execution failed:', err.message);
  process.exit(1);
});
