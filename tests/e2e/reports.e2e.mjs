// Reports and the end-of-day summary, in a real browser against staging: a
// week of seeded sales (one product with no cost, one never sold), today's
// utang, expense, refund and closed drawer; product rankings, "Not selling",
// a picked day, the summary's numbers, Share and Copy, and a 375px phone in Tagalog.
// Throwaway account + store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/reports.e2e.mjs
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
const email = `e2ep-${run}@example.com`, password = `Reports${run}9x`;
let userId, storeId, browser;
try {
  const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Test Owner' } });
  if (error) throw error;
  userId = u.user.id;
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `Reports ${run}` } });
  if (se) throw se;
  storeId = st.id;

  console.log('• seeding a week of sales, utang, an expense, a refund and a closed drawer');
  const device = crypto.randomUUID();
  { const { error: de } = await api.rpc('register_device', { p_store_id: storeId, p_device_id: device, p_name: 'seed' }); if (de) throw de; }
  const push = async (ops) => {
    for (let i = 0; i < ops.length; i += 200) {
      const { data, error: pe } = await api.rpc('sync_push', { p_store_id: storeId, p_device_id: device, p_ops: ops.slice(i, i + 200) });
      if (pe) throw pe;
      const bad = (data?.results || []).filter((r) => r.status !== 'applied');
      if (bad.length) throw new Error('seed rejected: ' + JSON.stringify(bad[0]));
    }
  };
  const op = (type, payload) => ({ client_op_id: crypto.randomUUID(), type, payload });
  const txn = () => crypto.randomUUID();
  const iso = (t) => new Date(t).toISOString();
  const P = { A: crypto.randomUUID(), B: crypto.randomUUID(), C: crypto.randomUUID(), D: crypto.randomUUID() };
  const item = (k, qty) => ({ A: { product_id: P.A, name: 'Kape 3in1', qty, unit_price_centavos: 1200 }, B: { product_id: P.B, name: 'Sardinas', qty, unit_price_centavos: 2500 }, C: { product_id: P.C, name: 'Yelo', qty, unit_price_centavos: 500 } })[k];
  const daysAgo = (d) => { const x = new Date(); x.setDate(x.getDate() - d); x.setHours(9, 0, 0, 0); return x.getTime(); };
  // "Today" events sit up to an hour before now; just after midnight that would be
  // yesterday, so squeeze them into the minutes since midnight instead.
  const mid = new Date().setHours(0, 0, 0, 0);
  const ago = (m) => Math.max(Date.now() - m * 60000, mid + (60 - m) * 1000);
  const now = Date.now(), cust = crypto.randomUUID(), cat = crypto.randomUUID(), sale1 = crypto.randomUUID(), openTxn = txn();
  await push([
    op('product.create', { id: P.A, name: 'Kape 3in1', unit_code: 'pc', price_centavos: 1200, cost_centavos: 900 }),
    op('product.create', { id: P.B, name: 'Sardinas', unit_code: 'can', price_centavos: 2500, cost_centavos: 2000 }),
    op('product.create', { id: P.C, name: 'Yelo', unit_code: 'pc', price_centavos: 500 }),
    op('product.create', { id: P.D, name: 'Suka 1L', unit_code: 'bottle', price_centavos: 4000, cost_centavos: 3000 }),
    ...['A', 'B', 'C'].map((k) => op('stock.adjust', { client_txn_id: txn(), product_id: P[k], qty_delta: 500, reason: 'adjustment' })),
    op('stock.adjust', { client_txn_id: txn(), product_id: P.D, qty_delta: 12, reason: 'adjustment' }),
    op('customer.upsert', { id: cust, name: 'Aling Rosa' }),
    op('expense_category.upsert', { id: cat, name: 'Ice', sort: 100 }),
    // 4 earlier days: 2 Kape + 1 Sardinas, cash (₱49, profit ₱11 each day)
    ...[2, 3, 4, 5].map((d) => op('sale.record', { client_txn_id: txn(), id: crypto.randomUUID(), occurred_at: iso(daysAgo(d)), items: [item('A', 2), item('B', 1)], cash_tendered_centavos: 4900 })),
    // today
    op('cash_session.open', { client_txn_id: openTxn, opening_float_centavos: 50000, occurred_at: iso(ago(60)) }),
    op('sale.record', { client_txn_id: txn(), id: sale1, occurred_at: iso(ago(50)), items: [item('A', 3), item('C', 2)], cash_tendered_centavos: 5000 }),
    op('sale.record', { client_txn_id: txn(), id: crypto.randomUUID(), occurred_at: iso(ago(45)), items: [item('B', 1)], payments: [{ method: 'gcash', amount_centavos: 2500, reference: 'G123' }] }),
    op('sale.record', { client_txn_id: txn(), id: crypto.randomUUID(), occurred_at: iso(ago(40)), items: [item('B', 2)], customer_id: cust, payments: [{ method: 'credit', amount_centavos: 5000 }] }),
    op('credit_payment.record', { client_txn_id: txn(), customer_id: cust, amount_centavos: 3000, method: 'cash', occurred_at: iso(ago(30)) }),
    op('expense.record', { client_txn_id: txn(), category_id: cat, amount_centavos: 2000, paid_from: 'cash_drawer', occurred_at: iso(ago(25)) }),
    op('refund.record', { client_txn_id: txn(), sale_id: sale1, reason: 'Other', method: 'cash', restock: true, items: [{ line_no: 2, qty: 1 }], occurred_at: iso(ago(20)) }),
    op('cash_session.close', { session_txn_id: openTxn, counted_cash_centavos: 55000, occurred_at: iso(ago(10)) }),
  ]);
  const peso = (n) => '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  browser = await chromium.launch({ executablePath: CHROME });
  const newPage0 = browser.newContext.bind(browser);
  browser.newContext = async (...a) => { const c = await newPage0(...a); c.setDefaultTimeout(45000); return c; };
  const phone = async (lang = 'en', viewport = { width: 1280, height: 900 }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: APP });
    await ctx.addInitScript((l) => {
      try { localStorage.getItem('suki:lang') || localStorage.setItem('suki:lang', l); } catch {}
      window.__shared = null;
      Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.__shared = d.text; } });
    }, lang);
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
  const kpi = async (p, i) => (await p.locator('.rkpis .kpi b').nth(i).innerText()).trim();
  const names = async (p) => (await p.locator('.rlist .rt b').allInnerTexts()).map((x) => x.trim());

  const A = await phone();
  check(await synced(A.p), 'synced');
  await tab(A.p, 'reports');

  console.log('\n1. Reports, last 7 days');
  await A.p.locator('[data-act="repOpen"]').click();
  check((await A.p.locator('main').innerText()).includes('Reports'), 'reports open');
  check(await kpi(A.p, 0) === peso(312), `sales ${await kpi(A.p, 0)} (want ${peso(312)})`);
  check(await kpi(A.p, 1) === peso(68), `est. profit ${await kpi(A.p, 1)} (want ${peso(68)})`);
  check(await kpi(A.p, 2) === peso(20), `expenses ${await kpi(A.p, 2)}`);
  check(await kpi(A.p, 3) === peso(48), `left after expenses ${await kpi(A.p, 3)} (want ${peso(48)})`);
  check(JSON.stringify(await names(A.p)) === JSON.stringify(['Sardinas', 'Kape 3in1', 'Yelo']), `by sales: ${await names(A.p)}`);
  await A.p.locator('[data-act="repSort"][data-s="sold"]').click();
  check(JSON.stringify(await names(A.p)) === JSON.stringify(['Kape 3in1', 'Sardinas', 'Yelo']), `by sold: ${await names(A.p)}`);
  const rows = await A.p.locator('.rlist').innerText();
  check(rows.includes('11 sold') && rows.includes('7 sold') && rows.includes('1 sold'), 'quantities net of returns (Yelo 2 sold, 1 returned)');
  await A.p.locator('[data-act="repSort"][data-s="profit"]').click();
  check(JSON.stringify(await names(A.p)) === JSON.stringify(['Sardinas', 'Kape 3in1', 'Yelo']), `by profit: ${await names(A.p)}`);
  check((await A.p.locator('.rlist').innerText()).includes('No cost set'), 'Yelo marked "No cost set"');
  check((await A.p.locator('main').innerText()).includes('1 product has no cost set'), 'hint about missing cost');
  const slow = await A.p.locator('main').innerText();
  check(slow.includes('Suka 1L') && slow.includes('Never sold') && slow.includes(peso(360)), 'Suka 1L under "Not selling", ₱360 tied up');
  await A.p.screenshot({ path: OUT + 'reports.png', fullPage: true });

  console.log('\n2. A single day');
  const d3 = (() => { const x = new Date(daysAgo(3)); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; })();
  await A.p.fill('#rp-day', d3);
  await A.p.locator('#rp-day').dispatchEvent('change');
  check(await kpi(A.p, 0) === peso(49) && await kpi(A.p, 1) === peso(11), `3 days ago: ${await kpi(A.p, 0)} sales, ${await kpi(A.p, 1)} profit`);
  await A.p.locator('[data-act="repRange"][data-r="today"]').click();
  check(await kpi(A.p, 0) === peso(116), `today: ${await kpi(A.p, 0)} (want ${peso(116)})`);

  console.log('\n3. End-of-day summary');
  await A.p.locator('[data-act="eodOpen"]').first().click();
  const eod = await A.p.locator('#modal').innerText();
  for (const [what, want] of [['sales', peso(121)], ['refunds', '−' + peso(5)], ['net', peso(116)], ['profit', peso(24)], ['left', peso(4)], ['cash', peso(46)], ['GCash', peso(25)], ['utang sold', peso(50)], ['paid back', peso(30)], ['expected', peso(551)], ['counted', peso(550)], ['short', 'Short by ' + peso(1)]])
    check(eod.includes(want), `summary shows ${what}: ${want}`);
  check(eod.indexOf('Sardinas') < eod.indexOf('Kape 3in1'), 'best sellers in order');
  await A.p.screenshot({ path: OUT + 'eod.png' });
  await A.p.locator('#modal [data-act="eodShare"]').click();
  const shared = await waitFor(() => A.p.evaluate(() => window.__shared), 5000);
  check(!!shared && shared.includes('Net sales: ' + peso(116)) && shared.includes('Utang paid back: ' + peso(30)) && shared.includes('1. Sardinas x3: ' + peso(75)), 'Share sends the summary as text');
  await A.p.evaluate(() => { Object.defineProperty(navigator, 'share', { configurable: true, value: undefined }); });
  await A.p.locator('#modal [data-act="eodCopy"]').click();
  check(await waitFor(async () => (await A.p.locator('body').innerText()).includes('Summary copied')), 'Copy puts it on the clipboard');
  check((await A.p.evaluate(() => navigator.clipboard.readText())).includes('Short by ' + peso(1)), 'clipboard has the summary');

  console.log('\n4. Phone size, in Tagalog');
  const B = await phone('tl', { width: 375, height: 800 });
  await synced(B.p, 'Naka-sync');
  await B.p.locator('.bottomnav [data-act="tab"][data-t="reports"]').click();
  await B.p.locator('[data-act="repOpen"]').click();
  const txt = await B.p.locator('main').innerText();
  check(txt.includes('Hindi nabebenta') && txt.includes('Walang puhunan'), 'in Tagalog');
  const over = await B.p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(over <= 1, `no sideways scroll on a 375px phone (${over}px)`);
  await B.p.screenshot({ path: OUT + 'reports-phone.png', fullPage: true });
  await B.p.locator('[data-act="eodOpen"]').first().click();
  await B.p.locator('#modal [data-act="eodShare"]').click();
  const sharedTl = await waitFor(() => B.p.evaluate(() => window.__shared), 5000);
  check(!!sharedTl && sharedTl.includes('Buod ng araw') && sharedTl.includes('Netong benta'), 'shared summary is in Tagalog');
  await B.p.screenshot({ path: OUT + 'eod-phone.png' });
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
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Reports browser test passed');
process.exit(failures ? 1 : 0);
