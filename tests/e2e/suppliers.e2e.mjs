// Suppliers, in a real browser against staging: add one (an old restock typed
// with the same name counts), restock from it (linked by id), add one by typing
// a new name, add one offline, rename, block a duplicate name, remove one (its
// restocks stay), spending by supplier in Reports, and a 375px phone in Tagalog.
// Throwaway account + store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/suppliers.e2e.mjs
// (builds with `vite build --mode staging` and serves it on port 5174)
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
// APP_URL=https://<branch>.kahera.pages.dev/ runs against a deployed preview (staging data) instead of a local build.
const APP = process.env.APP_URL || 'http://localhost:5174/';
const OUT = root + 'tests/e2e/.out/';
mkdirSync(OUT, { recursive: true });

let failures = 0;
const check = (ok, msg) => { console.log(ok ? '  ✔' : '  ✖', msg); if (!ok) failures++; };
const admin = createClient(URL_, SECRET, { auth: { persistSession: false } });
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
const email = `e2es-${run}@example.com`, password = `Supply${run}9x`;
let userId, storeId, browser;
try {
  const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Test Owner' } });
  if (error) throw error;
  userId = u.user.id;
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `Suppliers ${run}` } });
  if (se) throw se;
  storeId = st.id;

  console.log('• seeding a product and an old restock typed as "Puregold"');
  const device = crypto.randomUUID();
  { const { error: de } = await api.rpc('register_device', { p_store_id: storeId, p_device_id: device, p_name: 'seed' }); if (de) throw de; }
  const pid = crypto.randomUUID();
  const twoDays = new Date(); twoDays.setDate(twoDays.getDate() - (twoDays.getDate() > 2 ? 2 : 0)); twoDays.setHours(8, 0, 0, 0);
  const ops = [
    { type: 'product.create', payload: { id: pid, name: 'Kape 3in1', unit_code: 'pc', price_centavos: 1200, cost_centavos: 900 } },
    { type: 'purchase.record', payload: { client_txn_id: crypto.randomUUID(), supplier_name: 'puregold ', paid_from: 'owner_pocket', occurred_at: twoDays.toISOString(), items: [{ product_id: pid, qty: 20, unit_cost_centavos: 900 }] } },
  ].map((o) => ({ client_op_id: crypto.randomUUID(), ...o }));
  { const { data, error: pe } = await api.rpc('sync_push', { p_store_id: storeId, p_device_id: device, p_ops: ops }); if (pe) throw pe;
    const bad = data.results.filter((r) => r.status !== 'applied'); if (bad.length) throw new Error('seed: ' + JSON.stringify(bad[0])); }
  const peso = (n) => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  browser = await chromium.launch({ executablePath: CHROME });
  const phone = async (lang = 'en', viewport = { width: 1280, height: 900 }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript((l) => { try { localStorage.getItem('suki:lang') || localStorage.setItem('suki:lang', l); } catch {} }, lang);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('    page error:', e.message));
    await p.goto(APP);
    await p.locator('[data-act="go"][data-v="signin"]:visible').first().click();
    await p.fill('#s-email', email);
    await p.fill('#s-pass', password);
    await p.locator('[data-act="signin"]:visible').first().click();
    await p.waitForSelector('.shell', { timeout: 30000 });
    if (viewport.width < 1280) await p.setViewportSize(viewport);
    return { ctx, p };
  };
  const synced = (p, word = 'Synced') => waitFor(async () => (await p.locator('#ksync').innerText().catch(() => '')) === word, 60000);
  const tab = (p, t) => p.locator(`.side .nav [data-act="tab"][data-t="${t}"]`).click();
  const restock = async (p, qty) => {
    await p.selectOption('#rs-pick', pid);
    await p.fill('[data-rs="0"][data-f="qty"]', String(qty));
    await p.fill('[data-rs="0"][data-f="cost"]', '9');
    await p.locator('[data-act="saveRestock"]').click();
  };
  const sups = async () => (await api.from('suppliers').select('id, name, phone, notes, archived_at').eq('store_id', storeId)).data || [];
  const purchases = async () => (await api.from('purchases').select('supplier_id, supplier_name, total_centavos').eq('store_id', storeId)).data || [];

  const A = await phone();
  check(await synced(A.p), 'synced');
  await tab(A.p, 'restock');

  console.log('\n1. Add a supplier; the old typed restock counts');
  check((await A.p.locator('main').innerText()).includes('Save where you buy your stock'), 'empty suppliers panel explains itself');
  await A.p.locator('[data-act="supAdd"]').click();
  await A.p.fill('#su-name', 'Puregold');
  await A.p.fill('#su-phone', '0917 123 4567');
  await A.p.fill('#su-notes', 'Grocery run every Monday');
  await A.p.locator('#modal [data-act="supSave"]').click();
  const m1 = await A.p.locator('#modal').innerText();
  check(m1.includes('Puregold') && m1.includes('Grocery run every Monday'), 'supplier page opens');
  check(m1.includes(peso(180)) && m1.includes('Kape 3in1'), `old "puregold" restock counted (${peso(180)})`);
  check(await A.p.locator('#modal a[href="tel:09171234567"]').count() === 1 && await A.p.locator('#modal a[href="sms:09171234567"]').count() === 1, 'Call and Text links');
  check(await synced(A.p), 'synced');
  check((await sups()).some((x) => x.name === 'Puregold' && x.phone === '09171234567'), 'supplier on the server');

  console.log('\n2. Restock from here: linked by id');
  await A.p.locator('#modal [data-act="supRestock"]').click();
  check(await A.p.inputValue('#rs-sup') === 'Puregold', 'restock form filled in with Puregold');
  await restock(A.p, 10);
  check(await synced(A.p), 'synced');
  const pg = (await sups()).find((x) => x.name === 'Puregold');
  check((await purchases()).some((x) => x.supplier_id === pg.id && Number(x.total_centavos) === 9000), 'server restock linked to the supplier');
  check((await A.p.locator('#suplist').innerText()).includes(peso(270)), `Puregold: ${peso(270)} this month`);

  console.log('\n3. Typing a new name adds a supplier');
  await A.p.fill('#rs-sup', 'Palengke');
  check((await A.p.locator('#rs-suphint').innerText()).includes('New supplier'), 'hint: new supplier');
  await A.p.fill('#rs-sup', 'pureGOLD');
  check((await A.p.locator('#rs-suphint').innerText()).trim() === '', 'no hint for a known name (any case)');
  await A.p.fill('#rs-sup', 'Palengke');
  await restock(A.p, 5);
  check(await synced(A.p), 'synced');
  check((await sups()).some((x) => x.name === 'Palengke'), 'Palengke added on the server');
  check(await A.p.locator('#datalist-check, datalist#sup-list option').count() === 2, 'restock box suggests both suppliers');

  console.log('\n4. Offline: a new supplier and its restock');
  await A.ctx.setOffline(true);
  await A.p.fill('#rs-sup', 'Mang Ben');
  await restock(A.p, 4);
  check((await A.p.locator('#suplist').innerText()).includes('Mang Ben'), 'shows at once, offline');
  await A.ctx.setOffline(false);
  await A.p.evaluate(() => window.dispatchEvent(new Event('online')));
  check(await synced(A.p), 'synced after coming back online');
  check((await sups()).some((x) => x.name === 'Mang Ben'), 'Mang Ben on the server');
  check((await purchases()).some((x) => x.supplier_name === 'Mang Ben' && Number(x.total_centavos) === 3600), 'its restock on the server');

  console.log('\n5. Edit, duplicate name, remove');
  await A.p.locator('#suplist [data-act="supOpen"]', { hasText: 'Mang Ben' }).click();
  await A.p.locator('#modal [data-act="supEdit"]').click();
  await A.p.fill('#su-name', 'palengke');
  await A.p.locator('#modal [data-act="supSave"]').click();
  check((await A.p.locator('#suerr').innerText()).includes('already have a supplier'), 'duplicate name blocked');
  await A.p.fill('#su-name', 'Mang Ben (delivery)');
  await A.p.fill('#su-phone', '09281112222');
  await A.p.locator('#modal [data-act="supSave"]').click();
  check((await A.p.locator('#modal').innerText()).includes('Mang Ben (delivery)') && (await A.p.locator('#modal').innerText()).includes(peso(36)), 'renamed, restock still linked');
  await A.p.locator('#modal [data-act="closeModal"]:visible').last().click();
  await A.p.locator('#suplist [data-act="supOpen"]', { hasText: 'Palengke' }).click();
  await A.p.locator('#modal [data-act="supDel"]').click();
  await A.p.locator('#modal [data-act="supDel"]').click();
  check(!(await A.p.locator('#suplist').innerText()).includes('Palengke'), 'Palengke removed from the list');
  check(await synced(A.p), 'synced');
  const s5 = await sups();
  check(s5.find((x) => x.name === 'Palengke')?.archived_at && s5.some((x) => x.name === 'Mang Ben (delivery)' && x.phone === '09281112222'), 'server: Palengke archived, Mang Ben renamed');
  check((await purchases()).length === 4, 'all 4 restocks kept');
  await A.p.screenshot({ path: OUT + 'suppliers.png', fullPage: true });

  console.log('\n6. Reports: spending by supplier');
  await tab(A.p, 'reports');
  await A.p.locator('[data-act="repOpen"]').click();
  await A.p.locator('[data-act="repRange"][data-r="30"]').click();
  const rep = await A.p.locator('main').innerText();
  check(rep.includes('Spending by supplier') && rep.includes(peso(351)), `total ${peso(351)}`);
  check(rep.includes('Puregold') && rep.includes(peso(270)) && rep.includes('Palengke') && rep.includes(peso(45)) && rep.includes('Mang Ben (delivery)') && rep.includes(peso(36)), 'each supplier, including a removed one');

  console.log('\n7. Phone size, in Tagalog');
  const B = await phone('tl', { width: 375, height: 800 });
  await synced(B.p, 'Naka-sync');
  await B.p.locator('.bottomnav [data-act="tabMore"]').click();
  await B.p.locator('#modal [data-act="tab"][data-t="restock"]').click();
  const txt = await B.p.locator('main').innerText();
  check(txt.includes('Mga supplier') && txt.includes('Puregold'), 'in Tagalog');
  const over = await B.p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(over <= 1, `no sideways scroll on a 375px phone (${over}px)`);
  await B.p.screenshot({ path: OUT + 'suppliers-phone.png', fullPage: true });
  await B.p.locator('#suplist [data-act="supOpen"]').first().click();
  await B.p.screenshot({ path: OUT + 'supplier-phone.png' });
} catch (e) {
  failures++;
  console.log('  ✖', e.message.split('\n')[0]);
  // Show what was on screen when it failed (most flakes are a click that timed out).
  for (const [i, pg] of (browser?.contexts() || []).flatMap((c) => c.pages()).entries()) {
    await pg.screenshot({ path: OUT + `failure-${i + 1}.png` }).then(() => console.log(`    screenshot: tests/e2e/.out/failure-${i + 1}.png`), () => {});
  }
} finally {
  await browser?.close();
  server?.kill();
  console.log('\n6. Clean up');
  try {
    if (storeId) {
      await sql(`do $$ declare t text; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, '${storeId}'); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = '${storeId}'; alter table public.stores enable trigger user; end $$`);
    }
    if (userId) { const { error } = await admin.auth.admin.deleteUser(userId); if (error) throw error; }
    console.log('  ✔ test store and account deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Suppliers browser test passed');
process.exit(failures ? 1 : 0);
