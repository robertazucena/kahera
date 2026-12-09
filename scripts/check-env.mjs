// Validates environment variables for an environment and makes sure no secret
// can reach browser code.
//   npm run check:env -- development|staging|production [path/to/envfile]
// Exits 1 with a list of problems. Reads process.env, overlaid by the env file
// (default .env.<env>.local) when it exists.
import { readFileSync, existsSync } from 'node:fs';

const ENVS = ['development', 'staging', 'production'];
const envName = process.argv[2] ?? process.env.KAHERA_ENV;
const problems = [];

if (!ENVS.includes(envName)) {
  console.error(`Usage: npm run check:env -- <${ENVS.join('|')}> [envfile]`);
  process.exit(1);
}

const file = process.argv[3] ?? `.env.${envName}.local`;
const vars = { ...process.env };
if (existsSync(file)) {
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#')) vars[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const PUBLIC_PREFIX = /^(VITE_|PUBLIC_|NEXT_PUBLIC_)/;

// Supabase keys are either JWTs (legacy anon/service_role) or sb_publishable_/sb_secret_.
function keyRole(value) {
  if (!value) return null;
  if (value.startsWith('sb_secret_')) return 'service_role';
  if (value.startsWith('sb_publishable_')) return 'anon';
  const parts = value.split('.');
  if (parts.length === 3) {
    try {
      return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role ?? 'unknown';
    } catch {
      return 'unknown';
    }
  }
  return 'unknown';
}

const need = (name, test, msg) => {
  const v = vars[name];
  if (!v) problems.push(`${name} is missing`);
  else if (test && !test(v)) problems.push(`${name}: ${msg}`);
};

// 1. Required, per environment.
if (vars.KAHERA_ENV && vars.KAHERA_ENV !== envName) problems.push(`KAHERA_ENV is "${vars.KAHERA_ENV}" but checking "${envName}"`);
need('VITE_SUPABASE_URL', (v) => {
  try {
    const u = new URL(v);
    if (envName === 'development') return true;
    return u.protocol === 'https:' && !/^(localhost|127\.|0\.0\.0\.0)/.test(u.hostname);
  } catch {
    return false;
  }
}, envName === 'development' ? 'must be a URL' : 'must be an https URL of a hosted project, not localhost');
need('VITE_SUPABASE_ANON_KEY', (v) => keyRole(v) === 'anon', 'must be the anon / publishable key');
if (envName !== 'development') {
  need('SUPABASE_PROJECT_REF', (v) => /^[a-z0-9]{20}$/.test(v), 'must be the 20-character project ref');
}

// 2. Nothing secret may be browser-visible.
for (const [name, value] of Object.entries(vars)) {
  if (!PUBLIC_PREFIX.test(name) || !value) continue;
  if (keyRole(value) === 'service_role') problems.push(`${name} holds a SERVICE ROLE key: it would be shipped to every browser`);
  if (/SERVICE|SECRET|PASSWORD|DB_URL|PRIVATE/i.test(name)) problems.push(`${name}: secret-looking variable must not use a public prefix`);
  if (/^postgres(ql)?:\/\//.test(value)) problems.push(`${name} holds a database connection string`);
}

// 3. Server secrets, when present, must look right.
if (vars.SUPABASE_SERVICE_ROLE_KEY && keyRole(vars.SUPABASE_SERVICE_ROLE_KEY) !== 'service_role') {
  problems.push('SUPABASE_SERVICE_ROLE_KEY is not a service-role / secret key');
}
if (vars.SUPABASE_SERVICE_ROLE_KEY && vars.SUPABASE_SERVICE_ROLE_KEY === vars.VITE_SUPABASE_ANON_KEY) {
  problems.push('SUPABASE_SERVICE_ROLE_KEY equals the anon key');
}
if (envName === 'production' && vars.PAYMONGO_SECRET_KEY?.startsWith('sk_test_')) {
  problems.push('PAYMONGO_SECRET_KEY is a TEST key in production');
}
if (envName !== 'production' && vars.PAYMONGO_SECRET_KEY?.startsWith('sk_live_')) {
  problems.push(`PAYMONGO_SECRET_KEY is a LIVE key in ${envName}`);
}

if (problems.length) {
  console.error(`✖ ${envName}: ${problems.length} problem(s)\n  - ${problems.join('\n  - ')}`);
  process.exit(1);
}
console.log(`✔ ${envName}: environment looks good${existsSync(file) ? ` (${file})` : ''}`);
