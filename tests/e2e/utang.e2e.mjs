// Utang, customers and expenses, in a real browser against staging: sell on
// utang to a new customer, record a payment (also offline), set a limit, log and
// remove an expense, and see it all on a second phone in Tagalog.
// Throwaway account + store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/utang.e2e.mjs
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
const email = `e2eu-${run}@example.com`, password = `Utang${run}9x`;
let userId, storeId, browser;
try {
  const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Test Owner' } });
  if (error) throw error;
  userId = u.user.id;
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `Utang ${run}` } });
  if (se) throw se;
  storeId = st.id;

  browser = await chromium.launch({ executablePath: CHROME });
  const newPage0 = browser.newContext.bind(browser);
  browser.newContext = async (...a) => { const c = await newPage0(...a); c.setDefaultTimeout(45000); return c; };
  const phone = async (lang = 'en') => {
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
  const acct = async () => (await api.from('credit_accounts').select('balance_centavos, credit_limit_centavos').eq('store_id', storeId).maybeSingle()).data;

  console.log('\n1. Sell on utang to a new customer');
  const A = await phone();
  await A.p.locator('[data-act="sample"]:visible').first().click();
  await synced(A.p);
  const first = (await A.p.locator('.tile .tname').first().innerText()).trim();
  await A.p.locator(`.tile[aria-label^="Add ${first},"]`).first().click();
  await A.p.locator(`.tile[aria-label^="Add ${first},"]`).first().click();
  await A.p.locator('[data-act="payM"][data-v="utang"]:visible').first().click();
  check(await A.p.locator('[data-act="checkout"]:visible').first().isDisabled(), 'checkout waits until a customer is picked');
  await A.p.locator('#ut-q:visible').first().fill('Aling Nena');
  await A.p.locator('[data-act="utNew"]:visible').first().click();
  check((await A.p.locator('#cartf').innerText()).includes('Aling Nena'), 'new customer picked in the cart');
  await A.p.screenshot({ path: OUT + 'utang-cart.png' });
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  check((await A.p.locator('#modal').innerText()).includes('Added to utang'), 'done screen says "Added to utang"');
  await close(A.p);
  check(await synced(A.p), 'synced');
  const { data: cust } = await api.from('customers').select('id, name').eq('store_id', storeId);
  check(cust?.length === 1 && cust[0].name === 'Aling Nena', 'customer saved on the server');
  const { data: pays } = await api.from('sale_payments').select('method, amount_centavos').eq('store_id', storeId);
  const owed = Number(pays?.[0]?.amount_centavos);
  check(pays?.length === 1 && pays[0].method === 'credit' && owed > 0, `server payment: ${JSON.stringify(pays)}`);
  check(Number((await acct())?.balance_centavos) === owed, `utang balance on the server is ${owed / 100}`);

  console.log('\n2. Utang tab: record a GCash payment');
  await tab(A.p, 'utang');
  const row = A.p.locator('#culist [data-act="custOpen"]').first();
  check((await row.innerText()).includes('Aling Nena'), 'customer is listed with utang');
  await A.p.screenshot({ path: OUT + 'utang-list.png' });
  await row.click();
  await A.p.locator('#modal [data-act="custPay"]').click();
  await A.p.fill('#cp-amt', (owed / 200).toFixed(2));
  await A.p.locator('#modal [data-act="cpM"][data-v="gcash"]').click();
  check((await A.p.inputValue('#cp-amt')) === (owed / 200).toFixed(2), 'amount kept when switching to GCash');
  await A.p.fill('#cp-ref', '5551234');
  await A.p.locator('#modal [data-act="custPaySave"]').click();
  check((await A.p.locator('#modal').innerText()).includes('GCash'), 'history shows the GCash payment');
  await A.p.screenshot({ path: OUT + 'utang-customer.png' });
  check(await synced(A.p), 'synced');
  const { data: cps } = await api.from('credit_payments').select('amount_centavos, method, reference').eq('store_id', storeId);
  check(cps?.length === 1 && cps[0].method === 'gcash' && cps[0].reference === '5551234', `server credit payment: ${JSON.stringify(cps)}`);
  const half = owed - Math.round(owed / 2);
  check(Number((await acct())?.balance_centavos) === half, `balance now ${half / 100}`);

  console.log('\n3. Utang limit');
  await A.p.locator('#modal [data-act="custEdit"]').click();
  await A.p.fill('#cu-limit', (half / 100).toFixed(2));
  const limBox = await A.p.locator('#cu-limit').count();
  await A.p.locator('#modal [data-act="custSave"]').click();
  await waitFor(async () => Number((await acct())?.credit_limit_centavos) === half, 10000);
  if (Number((await acct())?.credit_limit_centavos) !== half)
    console.log('    debug: limit box was there:', limBox, '| screen after save:', JSON.stringify((await A.p.locator('#modal').innerText()).slice(0, 160)), '| toast:', JSON.stringify(await A.p.locator('.toast, #toast').allInnerTexts().catch(() => [])), '| server:', JSON.stringify(await acct()));
  check(Number((await acct())?.credit_limit_centavos) === half, `limit saved on the server${(await A.p.locator('#cuerr').count()) ? ` (form says: "${await A.p.locator('#cuerr').innerText()}")` : ''}`);
  await close(A.p);
  await tab(A.p, 'sell');
  await A.p.locator(`.tile[aria-label^="Add ${first},"]`).first().click();
  await A.p.locator('[data-act="payM"][data-v="utang"]:visible').first().click();
  await A.p.locator('#ut-q:visible').first().fill('nena');
  await A.p.locator('#utlist [data-act="utPick"]:visible').first().click();
  check((await A.p.locator('#cartf').innerText()).includes('limit'), 'cart warns about the limit');
  check(await A.p.locator('[data-act="checkout"]:visible').first().isDisabled(), 'over-limit utang is blocked');
  await A.p.locator('[data-act="payM"][data-v="cash"]:visible').first().click();
  await A.p.locator('[data-act="cashSet"]:visible').last().click();
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  await close(A.p);

  console.log('\n4. Payment while offline');
  await tab(A.p, 'utang');
  await A.ctx.setOffline(true);
  await A.p.locator('#culist [data-act="custOpen"]').first().click();
  await A.p.locator('#modal [data-act="custPay"]').click();
  await A.p.locator('#modal [data-act="custPaySave"]').click();
  check((await A.p.locator('#modal').innerText()).includes('Utang'), 'payment recorded offline');
  check((await A.p.locator('#culist').innerText()).includes('Paid up'), 'customer shows "Paid up" right away');
  await close(A.p);
  await A.ctx.setOffline(false);
  await A.p.evaluate(() => window.dispatchEvent(new Event('online')));
  check(await synced(A.p), 'synced after coming back online');
  check(Number((await acct())?.balance_centavos) === 0, 'server balance is 0');

  console.log('\n5. Expenses');
  await tab(A.p, 'expenses');
  await A.p.locator('[data-act="expAdd"]').click();
  await A.p.fill('#ex-amt', '450');
  await A.p.selectOption('#ex-cat', 'Electricity');
  await A.p.locator('#modal [data-act="expSave"]').click();
  check((await A.p.locator('.kpis').innerText()).includes('450'), 'expense counted this month');
  check(await synced(A.p), 'synced');
  const { data: ex } = await api.from('expenses').select('amount_centavos, paid_from, voided_at, expense_categories(name)').eq('store_id', storeId);
  check(ex?.length === 1 && Number(ex[0].amount_centavos) === 45000 && ex[0].expense_categories?.name === 'Electricity', `server expense: ${JSON.stringify(ex)}`);
  const { count: ncats } = await api.from('expense_categories').select('id', { count: 'exact', head: true }).eq('store_id', storeId);
  check(ncats === 7, 'used the existing "Electricity" category (no duplicate)');
  await A.p.screenshot({ path: OUT + 'expenses.png' });

  console.log('\n6. Second phone, in Tagalog');
  const B = await phone('tl');
  await synced(B.p, 'Naka-sync');
  await tab(B.p, 'utang');
  const tl = await B.p.locator('main').innerText();
  check(tl.includes('Kabuuang utang') && tl.includes('Aling Nena') && tl.includes('Bayad na'), 'Utang tab in Tagalog with the customer');
  await B.p.locator('#culist [data-act="custOpen"]').first().click();
  const hist = await B.p.locator('#modal').innerText();
  check((hist.match(/Nagbayad/g) || []).length === 2, 'second phone sees both payments');
  await B.p.screenshot({ path: OUT + 'utang-tl.png' });
  await close(B.p);
  await tab(B.p, 'expenses');
  check((await B.p.locator('main').innerText()).includes('Kuryente'), 'expense shows as "Kuryente"');

  console.log('\n7. Remove the expense');
  await tab(A.p, 'expenses');
  const del = A.p.locator('[data-act="expDel"]').first();
  await del.click();
  await del.click();
  check(await synced(A.p), 'synced');
  const { data: ex2 } = await api.from('expenses').select('voided_at').eq('store_id', storeId);
  check(!!ex2?.[0]?.voided_at, 'expense voided on the server');
} catch (e) {
  failures++;
  console.log('  ✖', e.message.split('\n').slice(0, 14).join('\n     '));
  // Show what was on screen when it failed (most flakes are a click that timed out).
  for (const [i, pg] of (browser?.contexts() || []).flatMap((c) => c.pages()).entries()) {
    await pg.screenshot({ path: OUT + `failure-${i + 1}.png` }).then(() => console.log(`    screenshot: tests/e2e/.out/failure-${i + 1}.png`), () => {});
  }
} finally {
  await browser?.close();
  server?.kill();
  console.log('\n8. Clean up');
  try {
    if (storeId) {
      await sql(`do $$ declare t text; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, '${storeId}'); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = '${storeId}'; alter table public.stores enable trigger user; end $$`);
    }
    if (userId) { const { error } = await admin.auth.admin.deleteUser(userId); if (error) throw error; }
    console.log('  ✔ test store and account deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Utang and expenses browser test passed');
process.exit(failures ? 1 : 0);
