// GCash / BPI at the counter, in a real browser against staging: upload the
// store's QR, sell with GCash + reference no., see it on the dashboard and on a
// second phone, in English and Tagalog. Throwaway account + store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/gcash.e2e.mjs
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
const email = `e2eg-${run}@example.com`, password = `Gcash${run}9x`;
let userId, storeId, browser;
try {
  const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Test Owner' } });
  if (error) throw error;
  userId = u.user.id;
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `GCash ${run}` } });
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

  console.log('\n1. Upload the GCash QR in Settings');
  const A = await phone();
  const setSec = async (p, k) => { if (await p.locator('.kset-back').count()) await p.locator('.kset-back').click(); await p.locator(`[data-act="setSec"][data-k="${k}"]`).click(); }; // Settings is a menu of pages
  await A.p.locator('[data-act="sample"]:visible').first().click();
  await synced(A.p);
  await A.p.locator('.side .nav [data-act="tab"][data-t="settings"]').click();
  await setSec(A.p, 'pay');
  check(await A.p.locator('text=GCash and BPI').count() > 0, 'Settings has a "GCash and BPI" section');
  await A.p.locator('input[data-qr="gcash"]').setInputFiles({ name: 'gcash.png', mimeType: 'image/png', buffer: await qrPng(A.p) });
  const up = await waitFor(() => A.p.locator('.kqr img[alt="GCash QR"]').count(), 20000);
  check(!!up, 'GCash QR shows in Settings');
  const { data: files } = await api.storage.from('store-photos').list(storeId, { search: 'qr-' });
  check((files || []).some((f) => f.name.startsWith('qr-gcash-')), 'QR uploaded to the store\'s storage folder');
  const [bg, bm] = [await A.p.locator('.kqrc-gcash').boundingBox(), await A.p.locator('.kqrc-bpi').boundingBox()];
  check(bg && bm && Math.abs(bg.y - bm.y) < 2 && bm.x > bg.x, 'GCash and BPI cards sit side by side');
  await A.p.locator('.panel:has(.kqrs)').screenshot({ path: OUT + 'qr-settings.png' });
  await A.p.locator('[data-act="qrView"][data-m="gcash"]').click();
  check(await A.p.locator('#modal .kqrc-gcash img[alt="GCash QR"]').count() === 1, 'tapping the GCash QR opens it full size');
  await A.p.locator('#modal .kqrc-gcash img').waitFor({ state: 'visible' }); await A.p.waitForTimeout(400);
  await A.p.screenshot({ path: OUT + 'qr-enlarged.png' });
  await A.p.locator('#modal .btn.primary[data-act="closeModal"]').click();
  await A.p.setViewportSize({ width: 390, height: 844 });
  const [pg, pm] = [await A.p.locator('.kqrc-gcash').boundingBox(), await A.p.locator('.kqrc-bpi').boundingBox()];
  check(pg && pm && Math.abs(pg.y - pm.y) < 2, 'still side by side on a phone-sized screen');
  await A.p.locator('.panel:has(.kqrs)').screenshot({ path: OUT + 'qr-settings-phone.png' });
  await A.p.setViewportSize({ width: 1280, height: 900 });

  console.log('\n2. Sell with GCash');
  await A.p.locator('.side .nav [data-act="tab"][data-t="sell"]').click();
  const first = (await A.p.locator('.tile .tname').first().innerText()).trim();
  await A.p.locator(`.tile[aria-label^="Add ${first},"]`).first().click();
  await A.p.locator('[data-act="payM"][data-v="gcash"]:visible').first().click();
  check(await A.p.locator('#cash').count() === 0, 'cash box and sukli are hidden for GCash');
  await A.p.locator('[data-act="showQr"]:visible').first().click();
  check(await A.p.locator('#modal img[alt="GCash QR"]').count() === 1, '"Show GCash QR" opens the QR for the customer');
  await A.p.screenshot({ path: OUT + 'gcash-qr.png' });
  await A.p.locator('#modal [data-act="closeModal"]:visible').last().click();
  await A.p.fill('#pay-ref', '1012 345 678');
  await A.p.screenshot({ path: OUT + 'gcash-cart.png' });
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  check((await A.p.locator('#modal').innerText()).includes('Paid with GCash'), 'done screen says "Paid with GCash"');
  await A.p.locator('#modal [data-act="closeModal"]:visible').last().click();
  check(await synced(A.p), 'synced');
  const { data: pays } = await api.from('sale_payments').select('method, amount_centavos, tendered_centavos, reference').eq('store_id', storeId);
  check(pays && pays.length === 1 && pays[0].method === 'gcash' && pays[0].reference === '1012 345 678', `server payment: ${JSON.stringify(pays)}`);
  const { data: sale } = await api.from('sales').select('change_centavos').eq('store_id', storeId).single();
  check(Number(sale.change_centavos) === 0, 'no sukli on a GCash sale');

  console.log('\n3. A cash sale still works');
  await A.p.locator(`.tile[aria-label^="Add ${first},"]`).first().click();
  check(await A.p.locator('[data-act="payM"][data-v="cash"].on:visible').count() === 1, 'next sale starts on Cash');
  await A.p.locator('[data-act="cashSet"]:visible').last().click();
  await A.p.locator('[data-act="checkout"]:visible').first().click();
  check((await A.p.locator('#modal').innerText()).includes('Sukli'), 'cash sale shows sukli');
  await A.p.locator('#modal [data-act="closeModal"]:visible').last().click();
  await synced(A.p);

  console.log('\n4. Dashboard');
  await A.p.locator('.side .nav [data-act="tab"][data-t="reports"]').click();
  const split = await A.p.locator('.kpaysplit').innerText().catch(() => '');
  check(/Cash/.test(split) && /GCash/.test(split), `"${split.trim()}"`);
  check((await A.p.locator('.feed').innerText()).includes('GCash'), 'recent sales marks the GCash sale');
  await A.p.screenshot({ path: OUT + 'gcash-dashboard.png' });

  console.log('\n5. Second phone, in Tagalog');
  const B = await phone('tl');
  await synced(B.p, 'Naka-sync');
  await B.p.locator('.tile').first().click();
  await B.p.locator('[data-act="payM"][data-v="gcash"]:visible').first().click();
  const qrB = await waitFor(() => B.p.locator('[data-act="showQr"]:visible').count(), 15000);
  check(!!qrB, 'second phone downloaded the QR');
  const foot = await B.p.locator('#cartf').innerText();
  check(foot.includes('Ipakita ang GCash QR') && foot.includes('Bayad sa GCash'), 'cart footer is in Tagalog');
  await B.p.screenshot({ path: OUT + 'gcash-tl.png' });

  console.log('\n6. Remove the QR');
  await A.p.locator('.side .nav [data-act="tab"][data-t="settings"]').click();
  await setSec(A.p, 'pay');
  await A.p.locator('[data-act="qrRemove"][data-m="gcash"]').click();
  await waitFor(async () => (await A.p.locator('.kqr img[alt="GCash QR"]').count()) === 0, 10000);
  const { data: left } = await api.storage.from('store-photos').list(storeId, { search: 'qr-' });
  check(!(left || []).length, 'QR file deleted from storage');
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
      const { data: objs } = await admin.storage.from('store-photos').list(storeId);
      (objs || []).length && (await admin.storage.from('store-photos').remove(objs.map((o) => `${storeId}/${o.name}`)));
      await sql(`do $$ declare t text; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, '${storeId}'); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = '${storeId}'; alter table public.stores enable trigger user; end $$`);
    }
    if (userId) { const { error } = await admin.auth.admin.deleteUser(userId); if (error) throw error; }
    console.log('  ✔ test store and account deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ GCash/BPI browser test passed');
process.exit(failures ? 1 : 0);
