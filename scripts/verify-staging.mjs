// Read-only checks of the staging connection BEFORE `supabase link` / `db push`.
//   npm run verify:staging
// Never writes anything, never prints a key, never links or migrates.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const FILE = '.env.staging.local';
const EXPECT_NAME = 'kahera-staging-sg';
const EXPECT_REGION = 'ap-southeast-1'; // Singapore
let bad = 0;
const ok = (m) => console.log('  ✔ ' + m);
const fail = (m) => (bad++, console.log('  ✖ ' + m));
const info = (m) => console.log('  • ' + m);

function read(file) {
  const v = {};
  if (!existsSync(file)) return null;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !line.trim().startsWith('#')) v[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return v;
}

console.log(`\n1. ${FILE}`);
const env = read(FILE);
if (!env) {
  fail(`${FILE} not found. Create it from .env.example (see docs/environment.md).`);
  process.exit(1);
}
try {
  execFileSync(process.execPath, ['scripts/check-env.mjs', 'staging', FILE], { stdio: 'pipe' });
  ok('npm run check:env -- staging passes (no secret in a VITE_ variable)');
} catch (e) {
  fail('check:env failed:\n' + String(e.stderr || e.stdout).trim().replace(/^/gm, '      '));
}
const extra = Object.keys(env).filter((k) => !['KAHERA_ENV', 'VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY', 'SUPABASE_PROJECT_REF'].includes(k) && env[k]);
extra.length ? info(`also set (not needed yet): ${extra.join(', ')}`) : ok('only the 4 staging variables are set');

console.log('\n2. Project reference');
const url = env.VITE_SUPABASE_URL || '';
const ref = env.SUPABASE_PROJECT_REF || '';
let host = '';
try { host = new URL(url).hostname; } catch {}
const urlRef = (host.match(/^([a-z0-9]{20})\.supabase\.co$/) || [])[1];
urlRef ? ok(`URL is a hosted project: ${host}`) : fail(`VITE_SUPABASE_URL should look like https://<20-char-ref>.supabase.co (got "${host || url}")`);
urlRef && ref === urlRef ? ok(`SUPABASE_PROJECT_REF matches the URL (${ref})`) : fail(`SUPABASE_PROJECT_REF (${ref || 'empty'}) does not match the URL ref (${urlRef || '?'})`);
const dev = read('.env.development.local');
dev && dev.VITE_SUPABASE_URL === url ? fail('staging URL equals the development URL') : ok('development still points elsewhere: ' + ((dev && dev.VITE_SUPABASE_URL) || '(no dev file)'));
const linked = existsSync('supabase/.temp/project-ref') ? readFileSync('supabase/.temp/project-ref', 'utf8').trim() : '';
linked ? (linked === ref ? info(`CLI already linked to ${linked}`) : fail(`CLI is linked to a DIFFERENT project: ${linked}`)) : ok('CLI not linked yet (nothing can be pushed by accident)');

console.log('\n3. Supabase account (CLI)');
try {
  const list = JSON.parse(execFileSync('supabase', ['projects', 'list', '-o', 'json'], { stdio: ['ignore', 'pipe', 'pipe'] }).toString());
  const p = list.find((x) => (x.id || x.ref) === ref);
  if (!p) fail(`project ${ref} is not in your Supabase account's project list`);
  else {
    p.name === EXPECT_NAME ? ok(`name: ${p.name}`) : fail(`name is "${p.name}", expected "${EXPECT_NAME}"`);
    p.region === EXPECT_REGION ? ok(`region: ${p.region} (Singapore)`) : fail(`region is "${p.region}", expected ${EXPECT_REGION}`);
    info(`status: ${p.status || '?'}${p.database && p.database.version ? ', Postgres ' + p.database.version : ''}`);
    /prod/i.test(p.name) && fail('project name contains "prod": refusing to treat it as staging');
  }
} catch (e) {
  info('could not list projects: run `! supabase login` first, then re-run this check' + (/not logged|access token/i.test(String(e.stderr)) ? '' : ` (${String(e.stderr || e.message).trim().split('\n')[0]})`));
}

console.log('\n4. Reachability with the publishable key (read-only)');
if (urlRef && env.VITE_SUPABASE_ANON_KEY) {
  const h = { apikey: env.VITE_SUPABASE_ANON_KEY };
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: h });
    if (r.ok) {
      const s = await r.json();
      ok('key accepted by this project (auth settings readable)');
      s.external?.email ? ok('email sign-in enabled') : fail('email sign-in is disabled (Authentication → Providers → Email)');
      s.mailer_autoconfirm ? fail('"Confirm email" is OFF: turn it on (docs/auth.md, hosted step 1)') : ok('"Confirm email" is on');
      s.disable_signup ? fail('sign-ups are disabled') : ok('sign-ups allowed');
    } else fail(`auth/v1/settings answered ${r.status}: key and URL are from different projects, or the key is wrong`);
    const p = await fetch(`${url}/rest/v1/plans?select=id`, { headers: h });
    const body = await p.text();
    if (p.status === 200) info('table `plans` already exists: migrations may have been applied before');
    else if (/PGRST205|does not exist|Could not find the table/.test(body)) ok('database has no Kahera tables yet (clean target for the first push)');
    else info(`REST answered ${p.status}: ${body.slice(0, 120)}`);
  } catch (e) {
    fail('could not reach the project: ' + e.message);
  }
}

console.log(bad ? `\n✖ ${bad} problem(s). Fix them before linking.\n` : '\n✔ Staging configuration verified. Nothing was linked, pushed or changed.\n');
process.exit(bad ? 1 : 0);
