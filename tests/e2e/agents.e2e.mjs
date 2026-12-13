// Agents and referrals, in a real browser against staging:
//   admin adds an agent → a new owner opens the agent's link and registers (code
//   filled in) → pays → admin sees ₱100 owed and marks it paid → the owner's
//   Settings shows their referral code, and a store that joined with it.
// Throwaway accounts, stores and agent, all deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/agents.e2e.mjs
import { readFileSync, mkdirSync } from 'node:fs';
import { spawn, execSync } from 'node:child_process';
import { chromium } from 'playwright-core';
import { createClient } from '@supabase/supabase-js';

const root = new URL('../../', import.meta.url).pathname;
const env = Object.fromEntries(
  readFileSync(root + '.env.staging.local', 'utf8').split('\n').filter((l) => l.includes('='))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const URL_ = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY, REF = env.SUPABASE_PROJECT_REF;
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!SECRET || !process.env.SUPABASE_DB_PASSWORD) { console.error('need SUPABASE_SECRET_KEY and SUPABASE_DB_PASSWORD'); process.exit(2); }
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const APP = process.env.APP_URL || 'http://localhost:5174/';
const OUT = root + 'tests/e2e/.out/';
mkdirSync(OUT, { recursive: true });

let failures = 0;
const check = (ok, msg) => { console.log(ok ? '  ✔' : '  ✖', msg); if (!ok) failures++; };
const svc = createClient(URL_, SECRET, { auth: { persistSession: false } });
const sql = (q) => new Promise((resolve, reject) => {
  const p = spawn('supabase', ['db', 'query', process.env.SUPABASE_DB_URL ? '--remote=' + process.env.SUPABASE_DB_URL : '--remote', ...(process.env.SUPABASE_DB_URL ? [] : [REF]), '--yes', q], { env: process.env });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (c) => (c === 0 && !out.includes('"_tag":"Error"') ? resolve(out) : reject(new Error(out.slice(-600)))));
});
const waitFor = async (fn, ms = 20000, step = 250) => {
  const end = Date.now() + ms;
  for (;;) { const v = await fn().catch(() => null); if (v) return v; if (Date.now() > end) return null; await new Promise((r) => setTimeout(r, step)); }
};

console.log('• building the staging app');
if (!process.env.APP_URL) execSync('npx vite build --mode staging', { cwd: root, stdio: 'ignore' });
const server = process.env.APP_URL ? null : spawn('npx', ['vite', 'preview', '--mode', 'staging', '--port', '5174', '--strictPort'], { cwd: root, stdio: 'ignore' });
await waitFor(() => fetch(APP).then((r) => r.ok), 20000);

const run = Date.now().toString(36);
const users = [], stores = [];
let agentId, browser;
async function makeUser(tag) {
  const email = `e2ea-${tag}-${run}@example.com`, password = `Agent${run}9x`;
  const { data, error } = await svc.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Test ${tag}` } });
  if (error) throw error;
  users.push(data.user.id);
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  return { id: data.user.id, email, password, api };
}
const rpc = async (api, fn, args) => { const { data, error } = await api.rpc(fn, args); if (error) throw new Error(`${fn}: ${error.message}`); return data; };

try {
  const admin = await makeUser('admin');
  await sql(`insert into public.platform_admins (user_id) values ('${admin.id}')`);
  const owner = await makeUser('owner');

  browser = await chromium.launch({ executablePath: CHROME });
  const page = async (url = APP) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    ctx.setDefaultTimeout(45000);
    await ctx.addInitScript(() => { try { localStorage.getItem('suki:lang') || localStorage.setItem('suki:lang', 'en'); } catch {} });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('    page error:', e.message));
    await p.goto(url);
    return p;
  };
  const signIn = async (p, u) => {
    await p.locator('[data-act="go"][data-v="signin"]:visible').first().click();
    await p.fill('#s-email', u.email);
    await p.fill('#s-pass', u.password);
    await p.locator('[data-act="signin"]:visible').first().click();
  };

  console.log('\n1. Admin adds an agent');
  const A = await page();
  await signIn(A, admin);
  await A.waitForSelector('text=Sales agents');
  await A.locator('[data-act="adAgent"][data-id=""]').click();
  await A.fill('#ag-name', 'Juan Test Agent');
  await A.fill('#ag-phone', '0917 555 1234');
  await A.fill('#ag-pay', '0917 555 1234');
  await A.locator('#agsave').click();
  const code = await waitFor(async () => (await A.locator('#modal .sub b.mono').innerText()).trim(), 15000);
  check(/^AG-[A-Z2-9]{4}$/.test(code || ''), `agent code ${code}`);
  const link = await A.locator('#ag-link').inputValue();
  check(link === `https://kahera.co/?ref=${code}&src=agent`, `sign-up link ${link}`);
  agentId = (await rpc(admin.api, 'admin_agents')).find((a) => a.code === code)?.id;
  await A.screenshot({ path: OUT + 'agent-added.png' });
  await A.keyboard.press('Escape');
  await A.locator('.scrim').first().waitFor({ state: 'hidden', timeout: 5000 }).catch(() => {});
  if (await A.locator('.scrim:visible').count()) await A.locator('.scrim:visible').first().click({ position: { x: 5, y: 5 } });

  console.log('\n2. A new owner opens the agent\'s link and registers');
  const O = await page(`${APP}?ref=${code}&src=agent`);
  await signIn(O, owner);
  await O.waitForSelector('text=Your stores');
  await O.locator('[data-act="startReg"]:visible').first().click();
  for (let i = 0; i < 3 && !(await O.locator('#f-name').count()); i++) await O.locator('[data-act="regNext"]:visible').first().click();
  check(await O.locator('#f-ref').inputValue() === code, 'the code is already filled in from the link');
  await O.fill('#f-name', `Agent Store ${run}`);
  await O.fill('#f-owner', 'Test Owner');
  await O.fill('#f-phone', '9171234567');
  await O.fill('#f-city', 'Marikina');
  await O.screenshot({ path: OUT + 'agent-register.png' });
  await O.locator('[data-act="regCreate"]:visible').first().click();
  await O.waitForSelector('text=Your store is ready');
  const [mine] = await rpc(owner.api, 'my_stores');
  stores.push(mine.store.id);
  check(!!mine, `store created: ${mine.store.code}`);

  console.log('\n3. A wrong code is refused');
  const owner2 = await makeUser('owner2');
  const { error: bad } = await owner2.api.rpc('create_store', { p: { name: 'X', ref_code: 'AG-2222' } });
  check(bad && /bad_ref_code/.test(bad.message), 'create_store refuses AG-2222');

  console.log('\n4. The store pays; the admin approves');
  const tx = await rpc(owner.api, 'submit_manual_payment', { p_store_id: mine.store.id, p_plan_id: 'monthly', p_reference: '7' + String(Date.now()).slice(-12), p_method: 'gcash' });
  await rpc(admin.api, 'admin_review_manual_payment', { p_payment_id: tx.id, p_approve: true, p_note: null });
  await A.locator('[data-act="adPayRefresh"]').first().click();
  const row = A.locator('tr', { hasText: code });
  await waitFor(async () => (await row.innerText()).includes('100'), 15000);
  check((await row.innerText()).includes('₱100'), `agent row: ${(await row.innerText()).replace(/\s+/g, ' ')}`);
  await A.screenshot({ path: OUT + 'agent-owed.png', fullPage: true });

  console.log('\n5. Admin pays the agent');
  await row.locator('[data-act="adAgentPay"]').click();
  await A.fill('#agp-ref', '9001234567890');
  await A.locator('#agpaid').click();
  await waitFor(async () => (await A.locator('tr', { hasText: code }).locator('[data-act="adAgentPay"]').count()) === 0, 15000);
  const after = (await rpc(admin.api, 'admin_agents')).find((a) => a.code === code);
  check(Number(after.owed_centavos) === 0 && Number(after.earned_centavos) === 10000, `owed ${after.owed_centavos}, earned ${after.earned_centavos}`);

  console.log('\n6. Owner referral card');
  const { data: s2, error: e2 } = await owner2.api.rpc('create_store', { p: { name: `Friend ${run}`, ref_code: mine.store.code } });
  if (e2) throw e2;
  stores.push(s2.id);
  await O.goto(APP);
  await O.locator('.shell').or(O.getByText('Your stores')).first().waitFor({ timeout: 30000 });
  if (!(await O.locator('.shell').count())) await O.locator(`text=Agent Store ${run}`).first().click();
  await O.waitForSelector('.shell', { timeout: 30000 });
  await O.locator('.side .nav [data-act="tab"][data-t="settings"]').click();
  await O.locator('[data-act="setSec"][data-k="share"]').click();
  const card = O.locator('#ref-body');
  await waitFor(async () => (await card.innerText()).includes('joined'), 15000);
  const txt = (await card.innerText()).replace(/\s+/g, ' ');
  check(txt.includes(mine.store.code) && /joined with your code 1/.test(txt), `card: ${txt.slice(0, 160)}`);
  check((await O.locator('#ref-link').inputValue()) === `https://kahera.co/?ref=${mine.store.code}`, 'share link');
  await O.locator('.panel:has(#ref-body)').screenshot({ path: OUT + 'referral-card.png' });
} catch (e) {
  failures++;
  console.log('  ✖', e.message.replace(/^(WARN|Target|Confirmed).*\n/gm, '').slice(0, 500));
  for (const [i, pg] of (browser?.contexts() || []).flatMap((c) => c.pages()).entries()) {
    await pg.screenshot({ path: OUT + `failure-${i + 1}.png` }).then(() => console.log(`    screenshot: tests/e2e/.out/failure-${i + 1}.png`), () => {});
  }
} finally {
  await browser?.close();
  server?.kill();
  console.log('\n7. Clean up');
  try {
    const ids = stores.map((s) => `'${s}'`).join(',') || 'null';
    await sql(`delete from private.agent_commissions where store_id in (${ids})`);
    await sql(`delete from private.store_referrals where store_id in (${ids})`);
    if (agentId) {
      await sql(`delete from private.agent_commissions where agent_id = '${agentId}'`);
      await sql(`delete from private.agent_payouts where agent_id = '${agentId}'`);
      await sql(`delete from private.agents where id = '${agentId}'`);
    }
    for (const id of stores) {
      await sql(`do $$ declare t text; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, '${id}'); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = '${id}'; alter table public.stores enable trigger user; end $$`);
    }
    await sql(`delete from public.platform_admins where user_id in (${users.map((u) => `'${u}'`).join(',') || 'null'})`);
    for (const u of users) { const { error } = await svc.auth.admin.deleteUser(u); if (error) throw error; }
    console.log('  ✔ test accounts, stores and agent deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Agents and referrals browser test passed');
process.exit(failures ? 1 : 0);
