// Cash drawer, in a real browser against staging: open with starting cash,
// cash / GCash sales, an expense and a restock from the drawer, cash taken out,
// close with a shortage, a second phone in Tagalog, and a whole drawer day done
// offline (opened, sold, closed) that syncs afterwards.
// Throwaway account + store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/drawer.e2e.mjs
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
const email = `e2ed-${run}@example.com`, password = `Drawer${run}9x`;
let userId, storeId, browser;
try {
  const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Test Owner' } });
  if (error) throw error;
  userId = u.user.id;
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `Drawer ${run}` } });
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
  const sessions = async () => (await api.from('cash_sessions').select('status, opening_float_centavos, expected_cash_centavos, counted_cash_centavos, difference_centavos, client_txn_id').eq('store_id', storeId).order('opened_at')).data;

  console.log('\n1. Open the drawer');
  const A = await phone();
  await A.p.locator('[data-act="sample"]:visible').first().click();
  await synced(A.p);
  check((await pill(A.p)).includes('Open drawer'), 'top bar says "Open drawer"');
  await A.p.locator('#kdrawer [data-act="drawer"]').click();
  await A.p.fill('#dr-float', '500');
  await A.p.locator('#modal [data-act="drOpen"]').click();
  check((await pill(A.p)).includes(peso(500)), `drawer shows ${peso(500)}`);
  check(await synced(A.p), 'synced');
  check((await sessions())?.[0]?.status === 'open' && Number((await sessions())[0].opening_float_centavos) === 50000, 'drawer open on the server with ₱500');

  console.log('\n2. Sales');
  const first = (await A.p.locator('.tile .tname').first().innerText()).trim();
  const tile = A.p.locator(`.tile[aria-label^="Add ${first},"]`).first();
  await tile.click();
  const P = Number((await A.p.locator('#cartf .tot b').innerText()).replace(/[^\d.]/g, ''));
  await A.p.locator('[data-act="cashSet"]:visible').last().click();
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  await close(A.p);
  let E = 500 + P;
  check((await pill(A.p)).includes(peso(E)), `cash sale adds ${peso(P)} → ${peso(E)}`);
  await tile.click();
  await A.p.locator('[data-act="payM"][data-v="gcash"]:visible').first().click();
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  await close(A.p);
  check((await pill(A.p)).includes(peso(E)), 'GCash sale does not change the drawer');

  console.log('\n3. Expense and restock from the drawer, cash taken out');
  await tab(A.p, 'expenses');
  await A.p.locator('[data-act="expAdd"]').click();
  await A.p.fill('#ex-amt', '50');
  await A.p.locator('#modal [data-act="expSave"]').click();
  E -= 50;
  await tab(A.p, 'restock');
  check(await A.p.locator('#rs-from').count() === 1, 'restock asks "Paid from" while the drawer is open');
  const pid = await A.p.locator('#rs-pick option').nth(1).getAttribute('value');
  await A.p.selectOption('#rs-pick', pid);
  await A.p.fill('[data-rs="0"][data-f="qty"]', '2');
  await A.p.fill('[data-rs="0"][data-f="cost"]', '10');
  await A.p.locator('[data-act="saveRestock"]').click();
  E -= 20;
  await A.p.locator('#kdrawer [data-act="drawer"]').click();
  await A.p.locator('#modal [data-act="drMove"][data-k="pay_out"]').click();
  await A.p.fill('#dm-amt', '100');
  await A.p.fill('#dm-note', 'Deposited to the bank');
  await A.p.locator('#modal [data-act="drMoveSave"]').click();
  E -= 100;
  const summary = await A.p.locator('#modal').innerText();
  check(summary.includes('Cash sales') && summary.includes('Expenses from the drawer') && summary.includes('Restocks from the drawer') && summary.includes('Cash taken out'), 'drawer breakdown lists every kind');
  check((await A.p.locator('#drexp').innerText()).includes(peso(E)), `expected in the drawer: ${peso(E)}`);
  await A.p.screenshot({ path: OUT + 'drawer-open.png' });
  await close(A.p);
  check(await synced(A.p), 'synced');
  const { data: mv } = await api.from('cash_movements').select('kind, amount_centavos').eq('store_id', storeId);
  const serverExp = 500 + mv.reduce((t, m) => t + Number(m.amount_centavos), 0) / 100;
  check(Math.abs(serverExp - E) < 0.001, `server agrees: ${peso(serverExp)} (${mv.map((m) => m.kind).sort().join(', ')})`);

  console.log('\n4. Second phone, in Tagalog');
  const B = await phone('tl');
  await synced(B.p, 'Naka-sync');
  const pb = await pill(B.p);
  check(pb.includes('Kaha') && pb.includes(peso(E)), `second phone: "${pb.trim()}"`);

  console.log('\n4b. Small phone');
  const C = await phone('tl');
  await synced(C.p, 'Naka-sync');
  await C.p.setViewportSize({ width: 375, height: 760 });
  for (const t of ['sell', 'utang']) {
    await C.p.locator(`.bottomnav [data-t="${t}"]`).click();
    const ov = await C.p.evaluate(() => {
      const r = document.querySelector('.mh-r').getBoundingClientRect(), h = document.querySelector('.mhead h2').getBoundingClientRect();
      const out = [...document.querySelectorAll('.mh-r > *')].some((e) => e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1);
      return { overlap: !(r.bottom <= h.top || r.top >= h.bottom || r.right <= h.left || r.left >= h.right), out };
    });
    check(!ov.overlap && !ov.out, `${t}: top bar fits and doesn't cover the title (${JSON.stringify(ov)})`);
    await C.p.screenshot({ path: OUT + `drawer-mobile-${t}.png` });
  }
  const rows = await C.p.evaluate(() => new Set([...document.querySelectorAll('.bottomnav button')].map((b) => Math.round(b.getBoundingClientRect().top))).size);
  check(rows === 1, 'bottom bar is one row');
  await C.p.locator('.bottomnav [data-act="tabMore"]').click();
  await C.p.locator('#modal [data-act="tab"][data-t="expenses"]').click();
  check(!(await C.p.locator('#modal.open').count()) && (await C.p.locator('.bottomnav [data-act="tabMore"]').innerText()).includes('Gastos'), '"More" opens Expenses and the bar shows it');
  await C.p.screenshot({ path: OUT + 'drawer-mobile-more.png' });

  console.log('\n5. Close with a shortage');
  await A.p.locator('#kdrawer [data-act="drawer"]').click();
  await A.p.locator('#modal [data-act="drCloseView"]').click();
  await A.p.fill('#dr-count', String(E - 5));
  check((await A.p.locator('#drdiff').innerText()).includes('Short by ₱5.00'), 'shows "Short by ₱5.00" while typing');
  await A.p.locator('#modal [data-act="drClose"]').click();
  check((await A.p.locator('#modal').innerText()).includes('Short by ₱5.00'), 'closing screen shows the shortage');
  await A.p.screenshot({ path: OUT + 'drawer-closed.png' });
  await close(A.p);
  check(await synced(A.p), 'synced');
  const s1 = (await sessions())[0];
  check(s1.status === 'closed' && Number(s1.difference_centavos) === -500 && Number(s1.expected_cash_centavos) === Math.round(E * 100), `server: expected ${s1.expected_cash_centavos}, difference ${s1.difference_centavos}`);
  check((await pill(A.p)).includes('Open drawer'), 'top bar back to "Open drawer"');

  console.log('\n6. A whole drawer day offline');
  await A.ctx.setOffline(true);
  await A.p.locator('#kdrawer [data-act="drawer"]').click();
  check((await A.p.inputValue('#dr-float')) === (E - 5).toFixed(2), 'starting cash suggested from last count');
  await A.p.fill('#dr-float', '300');
  await A.p.locator('#modal [data-act="drOpen"]').click();
  await tab(A.p, 'sell');
  await tile.click();
  await A.p.locator('[data-act="cashSet"]:visible').last().click();
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  await close(A.p);
  check((await pill(A.p)).includes(peso(300 + P)), `offline: drawer shows ${peso(300 + P)}`);
  await A.p.locator('#kdrawer [data-act="drawer"]').click();
  await A.p.locator('#modal [data-act="drCloseView"]').click();
  await A.p.fill('#dr-count', String(300 + P));
  check((await A.p.locator('#drdiff').innerText()).includes('Exact'), 'shows "Exact"');
  await A.p.locator('#modal [data-act="drClose"]').click();
  await close(A.p);
  await A.ctx.setOffline(false);
  await A.p.evaluate(() => window.dispatchEvent(new Event('online')));
  check(await synced(A.p), 'synced after coming back online');
  const all = await sessions();
  const s2 = all[1];
  check(all.length === 2 && s2.status === 'closed' && Number(s2.expected_cash_centavos) === Math.round((300 + P) * 100) && Number(s2.difference_centavos) === 0, `server: offline drawer closed, expected ${s2?.expected_cash_centavos}, difference ${s2?.difference_centavos}`);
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
  console.log('\n7. Clean up');
  try {
    if (storeId) {
      await sql(`do $$ declare t text; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, '${storeId}'); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = '${storeId}'; alter table public.stores enable trigger user; end $$`);
    }
    if (userId) { const { error } = await admin.auth.admin.deleteUser(userId); if (error) throw error; }
    console.log('  ✔ test store and account deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Cash drawer browser test passed');
process.exit(failures ? 1 : 0);
