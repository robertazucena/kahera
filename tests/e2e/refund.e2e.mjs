// Refunds and returns, in a real browser against staging: part of a cash sale
// (back in stock, out of the drawer), a whole GCash sale refunded offline before
// it ever synced (not restocked), and an utang sale taken off the utang.
// Throwaway account + store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/refund.e2e.mjs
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
const email = `e2er-${run}@example.com`, password = `Refund${run}9x`;
let userId, storeId, browser;
try {
  const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Test Owner' } });
  if (error) throw error;
  userId = u.user.id;
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `Refund ${run}` } });
  if (se) throw se;
  storeId = st.id;

  browser = await chromium.launch({ executablePath: CHROME });
  const newPage0 = browser.newContext.bind(browser);
  browser.newContext = async (...a) => { const c = await newPage0(...a); c.setDefaultTimeout(45000); return c; };
  const phone = async (lang = 'en', viewport = { width: 1280, height: 900 }) => {
    const ctx = await browser.newContext({ viewport, ...(viewport.width < 500 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
    await ctx.addInitScript((l) => { try { localStorage.getItem('suki:lang') || localStorage.setItem('suki:lang', l); } catch {} }, lang);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('    page error:', e.message));
    await p.goto(APP);
    await p.locator('[data-act="go"][data-v="signin"]:visible').first().click();
    await p.fill('#s-email', email);
    await p.fill('#s-pass', password);
    await p.locator('[data-act="signin"]:visible').first().click();
    await p.waitForSelector('.shell', { timeout: 30000 });
    return { ctx, p };
  };
  const synced = (p, word = 'Synced') => waitFor(async () => (await p.locator('#ksync').innerText().catch(() => '')) === word, 30000);
  // A small QR-like test image.
  const qrPng = async (p) => Buffer.from((await p.evaluate(() => {
    const c = document.createElement('canvas'); c.width = c.height = 300; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 300); g.fillStyle = '#000';
    for (let y = 0; y < 15; y++) for (let x = 0; x < 15; x++) if ((x * 7 + y * 13) % 3 === 0) g.fillRect(x * 20, y * 20, 20, 20);
    return c.toDataURL('image/png').split(',')[1];
  })), 'base64');

  const tab = (p, t) => p.locator(`.side .nav [data-act="tab"][data-t="${t}"]`).click();
  const close = (p) => p.locator('#modal [data-act="closeModal"]:visible').last().click();
  const pill = (p) => p.locator('#kdrawer').first().innerText().catch(() => '');
  const peso = (n) => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const onHand = async (pid) => Number((await api.from('inventory_balances').select('on_hand').eq('product_id', pid).single()).data.on_hand);
  const latestSale = async (p) => { await tab(p, 'reports'); await p.locator('.feed [data-act="viewSale"]').first().click(); };

  const A = await phone();
  await A.p.locator('[data-act="sample"]:visible').first().click();
  await synced(A.p);
  await A.p.locator('#kdrawer [data-act="drawer"]').click();
  await A.p.fill('#dr-float', '500');
  await A.p.locator('#modal [data-act="drOpen"]').click();
  const first = (await A.p.locator('.tile .tname').first().innerText()).trim();
  const tile = A.p.locator(`.tile[aria-label^="Add ${first},"]`).first();
  const { data: prod } = await api.from('products').select('id, price_centavos').eq('store_id', storeId).eq('name', first).single();
  const P = Number(prod.price_centavos) / 100;
  await synced(A.p);
  const S0 = await onHand(prod.id);

  console.log('\n1. Return 1 of 3 from a cash sale');
  for (let i = 0; i < 3; i++) await tile.click();
  await A.p.locator('[data-act="cashSet"]:visible').last().click();
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  await close(A.p);
  await latestSale(A.p);
  await A.p.locator('#modal [data-act="rfOpen"]').click();
  const minus = A.p.locator('#modal [data-act="rfQ"][data-d="-1"]').first();
  await minus.click(); await minus.click();
  check((await A.p.locator('#modal [data-act="rfSave"]').innerText()).includes(peso(P)), `refund button says ${peso(P)}`);
  await A.p.screenshot({ path: OUT + 'refund-modal.png' });
  await A.p.locator('#modal [data-act="rfSave"]').click();
  check((await A.p.locator('.feed').innerText()).includes('Part refunded'), 'recent sales shows "Part refunded"');
  check((await pill(A.p)).includes(peso(500 + 2 * P)), `drawer: ${peso(500 + 2 * P)}`);
  check(await synced(A.p), 'synced');
  const { data: r1 } = await api.from('refunds').select('amount_centavos, method, restock, reason').eq('store_id', storeId);
  check(r1?.length === 1 && Number(r1[0].amount_centavos) === P * 100 && r1[0].method === 'cash' && r1[0].restock, `server refund: ${JSON.stringify(r1)}`);
  const { data: s1 } = await api.from('sales').select('status').eq('store_id', storeId);
  check(s1?.[0]?.status === 'partially_refunded', 'sale is "partially refunded" on the server');
  check(await onHand(prod.id) === S0 - 2, 'one went back in stock');
  const { data: mv } = await api.from('cash_movements').select('kind, amount_centavos').eq('store_id', storeId).eq('kind', 'refund');
  check(mv?.length === 1 && Number(mv[0].amount_centavos) === -P * 100, 'refund taken out of the drawer');
  await latestSale(A.p);
  check((await A.p.locator('#modal').innerText()).includes('1 returned'), 'sale details show "1 returned"');
  await close(A.p);

  console.log('\n2. Offline: GCash sale refunded in full before it syncs, not restocked');
  await A.ctx.setOffline(true);
  await tab(A.p, 'sell');
  await tile.click(); await tile.click();
  await A.p.locator('[data-act="payM"][data-v="gcash"]:visible').first().click();
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  await close(A.p);
  await latestSale(A.p);
  await A.p.locator('#modal [data-act="rfOpen"]').click();
  check(await A.p.locator('#modal [data-act="rfM"][data-v="gcash"].on').count() === 1, 'money goes back the way it was paid (GCash)');
  await A.p.locator('#rf-restock').uncheck();
  await A.p.selectOption('#rf-reason', 'Expired or damaged');
  await A.p.locator('#modal [data-act="rfSave"]').click();
  check((await A.p.locator('.feed').innerText()).includes('Refunded'), 'shows "Refunded"');
  await A.ctx.setOffline(false);
  await A.p.evaluate(() => window.dispatchEvent(new Event('online')));
  check(await synced(A.p), 'synced after coming back online');
  const { data: r2 } = await api.from('refunds').select('amount_centavos, method, restock, reason').eq('store_id', storeId).eq('method', 'gcash');
  check(r2?.length === 1 && Number(r2[0].amount_centavos) === 2 * P * 100 && !r2[0].restock && r2[0].reason === 'Expired or damaged', `server refund: ${JSON.stringify(r2)}`);
  check(await onHand(prod.id) === S0 - 4, 'not put back in stock');

  console.log('\n3. Utang sale, taken off the utang');
  await tab(A.p, 'sell');
  await tile.click();
  await A.p.locator('[data-act="payM"][data-v="utang"]:visible').first().click();
  await A.p.locator('#ut-q:visible').first().fill('Mang Jose');
  await A.p.locator('[data-act="utNew"]:visible').first().click();
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  await close(A.p);
  await latestSale(A.p);
  check((await A.p.locator('#modal').innerText()).includes('Mang Jose'), 'sale details name the customer');
  await A.p.locator('#modal [data-act="rfOpen"]').click();
  check(await A.p.locator('#modal [data-act="rfM"][data-v="credit"].on').count() === 1, 'defaults to "Take off utang"');
  await A.p.locator('#modal [data-act="rfSave"]').click();
  check(await synced(A.p), 'synced');
  const { data: ac } = await api.from('credit_accounts').select('balance_centavos').eq('store_id', storeId).single();
  check(Number(ac.balance_centavos) === 0, 'utang back to ₱0 on the server');
  await tab(A.p, 'utang');
  await A.p.locator('#culist [data-act="custOpen"]').first().click();
  check((await A.p.locator('#modal').innerText()).includes('Returned items'), 'customer history shows "Returned items"');
  await close(A.p);

  console.log('\n4. Dashboard and drawer add up');
  await tab(A.p, 'reports');
  const dash = await A.p.locator('main').innerText();
  check(dash.includes(peso(2 * P)), `today's sales are ${peso(2 * P)} after refunds`);
  const { data: mv2 } = await api.from('cash_movements').select('amount_centavos').eq('store_id', storeId);
  const exp = 500 + mv2.reduce((t, m) => t + Number(m.amount_centavos), 0) / 100;
  check((await pill(A.p)).includes(peso(exp)) && Math.abs(exp - (500 + 2 * P)) < 0.001, `drawer matches the server: ${peso(exp)}`);

  console.log('\n5. Second phone, in Tagalog');
  const B = await phone('tl');
  await synced(B.p, 'Naka-sync');
  await tab(B.p, 'reports');
  check((await B.p.locator('.feed').innerText()).includes('Na-refund'), 'feed in Tagalog');
  await B.p.locator('.feed [data-act="viewSale"]').nth(2).click();
  check((await B.p.locator('#modal').innerText()).includes('1 ibinalik'), 'first sale shows "1 ibinalik" on the second phone');
  await B.p.screenshot({ path: OUT + 'refund-tl.png' });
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
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Refund browser test passed');
process.exit(failures ? 1 : 0);
