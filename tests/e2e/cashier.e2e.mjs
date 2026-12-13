// Cashiers never see or store costs, in a real browser against staging: the
// phone's stored copy has no cost fields, the Products screen is read-only
// without costs, selling still works (the server still records costs), and a
// promotion to manager (and back) re-downloads the store with or without costs.
// Throwaway owner, cashier and store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/cashier.e2e.mjs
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
const email = `e2ec-${run}@example.com`, password = `Owner${run}9x`;
const cEmail = `e2ec-cashier-${run}@example.com`, cPassword = `Cashier${run}9x`;
let userId, cashierId, storeId, browser;
try {
  const mk = async (em, pw, name) => {
    const { data, error } = await admin.auth.admin.createUser({ email: em, password: pw, email_confirm: true, user_metadata: { full_name: name } });
    if (error) throw error;
    return data.user.id;
  };
  userId = await mk(email, password, 'Test Owner');
  cashierId = await mk(cEmail, cPassword, 'Test Cashier');
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `Cashier ${run}` } });
  if (se) throw se;
  storeId = st.id;
  const capi = createClient(URL_, KEY, { auth: { persistSession: false } });
  await capi.auth.signInWithPassword({ email: cEmail, password: cPassword });
  const { data: inv, error: ie } = await api.rpc('invite_store_member', { p_store_id: storeId, p_email: cEmail, p_role: 'cashier' });
  if (ie) throw ie;
  { const { error: re } = await capi.rpc('respond_to_invitation', { p_invitation_id: inv.id, p_accept: true }); if (re) throw re; }

  console.log('• owner adds a product with a cost, and sells one');
  const device = crypto.randomUUID();
  { const { error: de } = await api.rpc('register_device', { p_store_id: storeId, p_device_id: device, p_name: 'seed' }); if (de) throw de; }
  const pid = crypto.randomUUID();
  const ops = [
    { type: 'product.create', payload: { id: pid, name: 'Kape 3in1', unit_code: 'pc', price_centavos: 1200, cost_centavos: 900 } },
    { type: 'stock.adjust', payload: { client_txn_id: crypto.randomUUID(), product_id: pid, qty_delta: 50, reason: 'adjustment' } },
    { type: 'sale.record', payload: { client_txn_id: crypto.randomUUID(), id: crypto.randomUUID(), items: [{ product_id: pid, name: 'Kape 3in1', qty: 2, unit_price_centavos: 1200 }], cash_tendered_centavos: 2400 } },
    { type: 'purchase.record', payload: { client_txn_id: crypto.randomUUID(), supplier_name: 'Puregold', paid_from: 'owner_pocket', items: [{ product_id: pid, qty: 10, unit_cost_centavos: 900 }] } },
  ].map((o) => ({ client_op_id: crypto.randomUUID(), ...o }));
  { const { data, error: pe } = await api.rpc('sync_push', { p_store_id: storeId, p_device_id: device, p_ops: ops }); if (pe) throw pe;
    const bad = data.results.filter((r) => r.status !== 'applied'); if (bad.length) throw new Error('seed: ' + JSON.stringify(bad[0])); }

  browser = await chromium.launch({ executablePath: CHROME });
  const newPage0 = browser.newContext.bind(browser);
  browser.newContext = async (...a) => { const c = await newPage0(...a); c.setDefaultTimeout(45000); return c; };
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.getItem('suki:lang') || localStorage.setItem('suki:lang', 'en'); } catch {} });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('    page error:', e.message));
  await p.goto(APP);
  await p.locator('[data-act="go"][data-v="signin"]:visible').first().click();
  await p.fill('#s-email', cEmail);
  await p.fill('#s-pass', cPassword);
  await p.locator('[data-act="signin"]:visible').first().click();
  await p.waitForSelector('.shell', { timeout: 30000 });
  const synced = () => waitFor(async () => (await p.locator('#ksync').innerText().catch(() => '')) === 'Synced', 60000);
  const stored = () => p.evaluate(() => new Promise((res) => {
    const rq = indexedDB.open('kahera');
    rq.onsuccess = () => { const all = rq.result.transaction('rows').objectStore('rows').getAll(); all.onsuccess = () => res(all.result.map((x) => ({ t: x.tbl, r: x.r }))); };
  }));
  const costIn = (rows) => rows.filter((x) => ['cost_centavos', 'unit_cost_centavos', 'cost_total_centavos'].some((k) => k in x.r) || (x.t === 'purchases' && 'total_centavos' in x.r)).map((x) => x.t);
  const tabs = async () => p.locator('.side .nav [data-act="tab"]').evaluateAll((els) => els.map((e) => e.dataset.t));

  console.log('\n1. Cashier');
  check(await synced(), 'synced');
  check(JSON.stringify(await tabs()) === JSON.stringify(['sell', 'products', 'utang', 'settings', 'help']), `tabs: ${await tabs()}`);
  const rows1 = await stored();
  check(rows1.some((x) => x.t === 'products') && rows1.some((x) => x.t === 'sale_items'), 'products and sales are on the phone');
  check(costIn(rows1).length === 0, `no costs stored on the phone (${[...new Set(costIn(rows1))]})`);
  await p.locator('.side .nav [data-act="tab"][data-t="products"]').click();
  const prod = await p.locator('main').innerText();
  check(prod.includes('Kape 3in1') && prod.includes('58 pc'), 'products list with stock');
  check(!/\bCost\b/.test(prod) && !prod.includes('Stock value at cost') && !prod.includes('₱9.00'), 'no Cost column, no stock value at cost');
  check(await p.locator('[data-act="addProduct"], [data-act="editProduct"], [data-act="quickRestock"], [data-act="sample"]').count() === 0, 'no add / edit / restock buttons');
  await p.screenshot({ path: OUT + 'cashier-products.png' });
  await p.locator('.side .nav [data-act="tab"][data-t="sell"]').click();
  await p.locator('.tile').first().click();
  await p.locator('[data-act="cashSet"]:visible').last().click();
  await p.locator('[data-act="checkout"]:visible').first().click();
  await p.locator('#modal [data-act="closeModal"]:visible').last().click();
  check(await synced(), 'cashier can still sell; synced');
  const { data: srv } = await api.from('sales').select('cost_total_centavos').eq('store_id', storeId);
  check(srv?.length === 2 && srv.map((x) => Number(x.cost_total_centavos)).sort().join() === '1800,900', `server still records the cost of the cashier's sale (${srv?.map((x) => x.cost_total_centavos)})`);

  console.log('\n2. Promoted to manager: costs come back');
  await sql(`update public.store_members set role = 'manager' where store_id = '${storeId}' and user_id = '${cashierId}'`);
  await p.reload();
  await p.waitForSelector('.shell', { timeout: 30000 });
  check(await synced(), 'synced');
  check(costIn(await stored()).includes('products'), 'costs downloaded again');
  await p.locator('.side .nav [data-act="tab"][data-t="products"]').click();
  const prod2 = await p.locator('main').innerText();
  check(prod2.includes('₱9.00') && prod2.includes('Stock value at cost'), 'manager sees the cost');

  console.log('\n3. Back to cashier: costs removed again');
  await sql(`update public.store_members set role = 'cashier' where store_id = '${storeId}' and user_id = '${cashierId}'`);
  await p.reload();
  await p.waitForSelector('.shell', { timeout: 30000 });
  check(await synced(), 'synced');
  check(costIn(await stored()).length === 0, 'no costs left on the phone');
  await p.locator('.side .nav [data-act="tab"][data-t="products"]').click();
  const prod3 = await p.locator('main').innerText();
  check(await p.locator('.kpis .kpi').count() === 3 && !prod3.includes('₱9.00') && await p.locator('[data-act="editProduct"]').count() === 0, 'cashier products view again');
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
    for (const id of [userId, cashierId].filter(Boolean)) { const { error } = await admin.auth.admin.deleteUser(id); if (error) throw error; }
    console.log('  ✔ test store and account deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Cashier costs browser test passed');
process.exit(failures ? 1 : 0);
