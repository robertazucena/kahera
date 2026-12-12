// Sales history, in a real browser against staging: 450 older sales seeded on
// the server, then today / all / a picked day, payment filters, search, an old
// sale refunded from the list, the calendar day list, and a 375px phone in Tagalog.
// Throwaway account + store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/history.e2e.mjs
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
const email = `e2eh-${run}@example.com`, password = `History${run}9x`;
let userId, storeId, browser;
try {
  const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Test Owner' } });
  if (error) throw error;
  userId = u.user.id;
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `History ${run}` } });
  if (se) throw se;
  storeId = st.id;

  console.log('• seeding 450 past sales on the server');
  const device = crypto.randomUUID();
  { const { error: de } = await api.rpc('register_device', { p_store_id: storeId, p_device_id: device, p_name: 'seed' }); if (de) throw de; }
  const push = async (ops) => {
    for (let i = 0; i < ops.length; i += 200) {
      const { data, error: pe } = await api.rpc('sync_push', { p_store_id: storeId, p_device_id: device, p_ops: ops.slice(i, i + 200) });
      if (pe) throw pe;
      const bad = (data?.results || []).filter((r) => r.status !== 'applied' && r.status !== 'duplicate');
      if (bad.length) throw new Error('seed rejected: ' + JSON.stringify(bad[0]));
    }
  };
  const op = (type, payload) => ({ client_op_id: crypto.randomUUID(), type, payload });
  const pidA = crypto.randomUUID(), pidB = crypto.randomUUID();
  await push([
    op('product.create', { id: pidA, name: 'Kape Barako sachet', unit_code: 'pc', price_centavos: 1000 }),
    op('product.create', { id: pidB, name: 'Pandesal pack', unit_code: 'pack', price_centavos: 2500 }),
  ]);
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (t) => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const at = (daysAgo, i) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(8, 0, 0, 0); return d.getTime() + i * 60000; };
  const seed = [];
  // 40 sales on one day 35 days ago (more than the old 30-receipt day list and
  // older than the old 400-sale window), then 410 spread over the last 30 days.
  for (let i = 0; i < 40; i++) seed.push({ ts: at(35, i), q: 1 + (i % 3), gcash: false });
  for (let i = 0; i < 410; i++) seed.push({ ts: at(1 + (i % 30), Math.floor(i / 30)), q: 1, gcash: i % 5 === 0 });
  const total = (x) => x.q * 10 + 25;
  await push(seed.map((x, i) => op('sale.record', {
    client_txn_id: crypto.randomUUID(), id: crypto.randomUUID(), occurred_at: new Date(x.ts).toISOString(),
    items: [
      { product_id: pidA, name: 'Kape Barako sachet', qty: x.q, unit_price_centavos: 1000 },
      { product_id: pidB, name: i === 7 ? 'Pandesal pack (special)' : 'Pandesal pack', qty: 1, unit_price_centavos: 2500 },
    ],
    ...(x.gcash ? { payments: [{ method: 'gcash', amount_centavos: total(x) * 100, reference: `HREF${i}` }] } : { cash_tendered_centavos: total(x) * 100 }),
  })));
  await push([pidA, pidB].map((id) => op('stock.adjust', { client_txn_id: crypto.randomUUID(), product_id: id, qty_delta: 2000, reason: 'adjustment' })));
  const oldDay = dayKey(at(35, 0));
  const peso = (n) => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  browser = await chromium.launch({ executablePath: CHROME });
  const newPage0 = browser.newContext.bind(browser);
  browser.newContext = async (...a) => { const c = await newPage0(...a); c.setDefaultTimeout(45000); return c; };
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
  const kpi = async (p, i) => (await p.locator('.hkpis .kpi b').nth(i).innerText()).trim();
  const rows = (p) => p.locator('#hslist [data-act="viewSale"]').count();

  const A = await phone();
  check(await synced(A.p), 'synced 450 sales');
  await tab(A.p, 'sell');
  await A.p.locator('.tile').first().click();
  await A.p.locator('[data-act="cashSet"]:visible').last().click();
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  await A.p.locator('#modal [data-act="closeModal"]:visible').last().click();

  console.log('\n1. Open sales history from the dashboard');
  await tab(A.p, 'reports');
  await A.p.locator('[data-act="histOpen"]').click();
  check((await A.p.locator('main').innerText()).includes('Sales history'), 'sales history opens');
  check(await kpi(A.p, 0) === '1' && await rows(A.p) === 1, 'today: 1 sale');

  console.log('\n2. All sales, older than the newest 400');
  await A.p.locator('[data-act="histRange"][data-r="all"]').click();
  check(await kpi(A.p, 0) === '451', `all: ${await kpi(A.p, 0)} sales (want 451)`);
  check(await rows(A.p) === 50, 'shows 50 at a time');
  await A.p.locator('[data-act="histMore"]').click();
  check(await rows(A.p) === 100, 'Show more adds 50');
  check(await A.p.locator('#hslist .hday').count() >= 4, 'grouped by day');

  console.log('\n3. Pick a day 35 days ago');
  await A.p.fill('#hs-day', oldDay);
  await A.p.locator('#hs-day').dispatchEvent('change');
  const oldTot = seed.slice(0, 40).reduce((t, x) => t + total(x), 0);
  check(await kpi(A.p, 0) === '40', `that day: ${await kpi(A.p, 0)} sales (want 40)`);
  check(await kpi(A.p, 1) === peso(oldTot), `that day's total is ${peso(oldTot)}`);
  check(await A.p.locator('label.hpick.on').count() === 1, 'the day picker is highlighted');

  console.log('\n4. Filters and search');
  await A.p.locator('[data-act="histRange"][data-r="30"]').click();
  await A.p.locator('[data-act="histPay"][data-p="gcash"]').click();
  check(await kpi(A.p, 0) === '82', `GCash in 30 days: ${await kpi(A.p, 0)} (want 82)`);
  await A.p.fill('#hs-q', 'HREF205');
  check(await kpi(A.p, 0) === '1', 'search by reference number finds 1');
  await A.p.locator('[data-act="histPay"][data-p="all"]').click();
  await A.p.locator('[data-act="histRange"][data-r="all"]').click();
  await A.p.fill('#hs-q', 'special');
  check(await kpi(A.p, 0) === '1', 'search by item name finds 1');
  await A.p.fill('#hs-q', '₱55');
  const n55 = seed.filter((x) => total(x) === 55).length;
  check(await kpi(A.p, 0) === String(n55), `search by amount ₱55 finds ${n55}`);
  await A.p.fill('#hs-q', 'zzz');
  check((await A.p.locator('#hslist').innerText()).includes('No sales match your search.'), 'no match message');
  await A.p.fill('#hs-q', '');

  console.log('\n5. Open an old sale and refund it');
  await A.p.fill('#hs-day', oldDay);
  await A.p.locator('#hs-day').dispatchEvent('change');
  await A.p.locator('#hslist [data-act="viewSale"]').first().click();
  check(await A.p.locator('#modal [data-act="rfOpen"]').count() === 1, 'an old sale can be refunded');
  await A.p.locator('#modal [data-act="rfOpen"]').click();
  await A.p.locator('#modal [data-act="rfSave"]').click();
  check((await A.p.locator('#hslist').innerText()).includes('Refunded'), 'list shows "Refunded"');
  await A.p.locator('[data-act="histPay"][data-p="refunded"]').click();
  check(await kpi(A.p, 0) === '1', '"Refunded" filter finds it');
  check(await synced(A.p), 'refund synced');
  const { data: rf } = await api.from('refunds').select('id').eq('store_id', storeId);
  check(rf?.length === 1, 'refund is on the server');
  await A.p.screenshot({ path: OUT + 'history.png', fullPage: true });

  console.log('\n6. Back to the dashboard; calendar shows every receipt that day');
  await A.p.locator('[data-act="histBack"]').click();
  check(await A.p.locator('#cal').count() === 1, 'back on the dashboard');
  await A.p.evaluate((d) => { const b = document.createElement('button'); b.dataset.act = 'calDay'; b.dataset.k = d; document.querySelector('#cal').appendChild(b); b.click(); }, oldDay);
  check(await A.p.locator('#cal [data-act="viewSale"]').count() === 40, `calendar day lists ${await A.p.locator('#cal [data-act="viewSale"]').count()} receipts (want 40)`);

  console.log('\n7. Phone size, in Tagalog');
  const B = await phone('tl', { width: 375, height: 800 });
  await synced(B.p, 'Naka-sync');
  await B.p.locator('.bottomnav [data-act="tab"][data-t="reports"]').click();
  await B.p.locator('[data-act="histOpen"]').click();
  await B.p.locator('[data-act="histRange"][data-r="all"]').click();
  const txt = await B.p.locator('main').innerText();
  check(txt.includes('Kasaysayan ng benta') && txt.includes('Lahat'), 'in Tagalog');
  const over = await B.p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(over <= 1, `no sideways scroll on a 375px phone (${over}px)`);
  await B.p.screenshot({ path: OUT + 'history-phone.png' });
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
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Sales history browser test passed');
process.exit(failures ? 1 : 0);
