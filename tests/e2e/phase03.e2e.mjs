// Phase 03 in a real browser against staging, using the production build
// (service worker on): sign in, add products, sell, go offline, reload with no
// signal, keep selling, reconnect, and watch a second phone update by itself.
// Throwaway account + store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/phase03.e2e.mjs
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
const email = `e2e3-${run}@example.com`, password = `Phase3${run}9x`;
let userId, storeId, browser;
try {
  const { data: u, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: 'Test Owner' } });
  if (error) throw error;
  userId = u.user.id;
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  await api.auth.signInWithPassword({ email, password });
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `E2E ${run}` } });
  if (se) throw se;
  storeId = st.id;
  const count = async (t) => (await api.from(t).select('id', { count: 'exact', head: true }).eq('store_id', storeId)).count;
  const stockOf = async (name) => {
    const { data: p } = await api.from('products').select('id').eq('store_id', storeId).eq('name', name).single();
    return Number((await api.from('inventory_balances').select('on_hand').eq('product_id', p.id).single()).data.on_hand);
  };

  browser = await chromium.launch({ executablePath: CHROME });
  const newPage0 = browser.newContext.bind(browser);
  browser.newContext = async (...a) => { const c = await newPage0(...a); c.setDefaultTimeout(45000); return c; };
  const phone = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await ctx.addInitScript(() => { try { localStorage.getItem('suki:lang') || localStorage.setItem('suki:lang', 'en'); } catch {} });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('    page error:', e.message));
    p.on('console', (m) => ['warning', 'error'].includes(m.type()) && !/Failed to load resource/.test(m.text()) && console.log('    console:', m.text().slice(0, 300)));
    await p.goto(APP);
    await p.locator('[data-act="go"][data-v="signin"]:visible').first().click();
    await p.fill('#s-email', email);
    await p.fill('#s-pass', password);
    await p.locator('[data-act="signin"]:visible').first().click();
    await p.waitForSelector('.shell', { timeout: 30000 });
    return { ctx, p };
  };
  const pill = (p) => p.locator('#ksync').innerText().catch(() => '');
  const synced = (p) => waitFor(async () => (await pill(p)) === 'Synced', 30000);
  const sellFirst = async (p, name) => {
    await p.locator(`.tile[aria-label^="Add ${name},"]`).first().click();
    await p.locator('[data-act="checkout"]:visible').first().click();
    await p.locator('#modal [data-act="closeModal"]:visible').last().click();
  };

  console.log('\n1. Sign in and stock the store');
  const A = await phone();
  check(await synced(A.p), 'store opens and shows "Synced"');
  await A.p.locator('[data-act="sample"]:visible').first().click();
  const nProducts = await A.p.locator('.tile').count();
  check(nProducts > 10, `${nProducts} common items added on screen at once`);
  check(await synced(A.p), `synced (pill: ${await pill(A.p)})`);
  check((await count('products')) === nProducts, `server has ${nProducts} products`);
  const first = (await A.p.locator('.tile .tname').first().innerText()).trim();
  const s0 = await stockOf(first);

  console.log('\n2. Sell online');
  await sellFirst(A.p, first);
  check(await synced(A.p), 'synced');
  check((await count('sales')) === 1, 'server has the sale');
  check((await stockOf(first)) === s0 - 1, `server stock of ${first}: ${s0} → ${s0 - 1}`);

  console.log('\n3. No signal: reload and keep selling');
  await A.p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await A.ctx.setOffline(true);
  await A.p.reload();
  const opened = await waitFor(() => A.p.locator('.shell').count(), 20000);
  check(!!opened, 'app opens with no internet (service worker)');
  check((await pill(A.p)).startsWith('Offline') || (await pill(A.p)).startsWith('Saved'), `pill says "${await pill(A.p)}"`);
  await sellFirst(A.p, first);
  await sellFirst(A.p, first);
  check((await pill(A.p)) === 'Saved on this phone · 2 to sync', `pill: "${await pill(A.p)}"`);
  const tileText = await A.p.locator(`.tile[aria-label^="Add ${first},"] .tstock`).innerText();
  check(tileText.includes(`${s0 - 3} left`), `stock on screen already ${s0 - 3} (${tileText.trim()})`);
  await A.p.screenshot({ path: OUT + 'phase03-offline.png' });
  check((await count('sales')) === 1, 'nothing reached the server while offline');

  console.log('\n4. Signal back');
  await A.ctx.setOffline(false);
  check(await synced(A.p), 'synced by itself');
  check((await count('sales')) === 3, 'server has all 3 sales');
  check((await stockOf(first)) === s0 - 3, `server stock ${s0 - 3}`);

  console.log('\n5. Second phone');
  const B = await phone();
  check(await synced(B.p), 'second phone synced');
  const bText = await B.p.locator(`.tile[aria-label^="Add ${first},"] .tstock`).innerText();
  check(bText.includes(`${s0 - 3} left`), `second phone shows ${s0 - 3} left`);
  await sellFirst(A.p, first);
  const live = await waitFor(async () => (await B.p.locator(`.tile[aria-label^="Add ${first},"] .tstock`).innerText()).includes(`${s0 - 4} left`), 15000);
  check(!!live, 'second phone updates within seconds without reloading');
  await B.p.screenshot({ path: OUT + 'phase03-phone-b.png' });

  console.log('\n6. Products saved before accounts are copied in');
  const C = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await C.addInitScript(() => {
    if (localStorage.getItem('suki:platform')) return;
    localStorage.setItem('suki:lang', 'en');
    const id = 'oldstore1';
    localStorage.setItem('suki:platform', JSON.stringify({ stores: [{ id, code: 'OLD1', name: 'Tindahan ni Lola', owner: 'Lola', phone: '9170000000', pin: '4321', plan: 'monthly', status: 'active', createdAt: Date.now() - 9e9, expires: Date.now() + 9e9, payments: [] }], adminPin: null, createdAt: Date.now(), prunedOne: true, seededSamples: true }));
    localStorage.setItem('suki:s_' + id, JSON.stringify({ products: [
      { id: 'a1', name: 'Kopiko Brown', cat: 'Kape', unit: 'pc', price: 8, cost: 6.5, stock: 40, low: 10 },
      { id: 'a2', name: 'Kakanin ni Lola', cat: 'Meryenda', unit: 'pack', price: 35, cost: 25, stock: 17, low: 5 },
      { id: 'a3', name: 'Toyo 200ml', cat: 'Sawsawan', unit: 'bottle', price: 18, cost: 14, stock: 12, low: 4 },
    ], sales: [], restocks: [], daily: {} }));
  });
  const cp = await C.newPage();
  await cp.goto(APP);
  await cp.locator('[data-act="go"][data-v="signin"]:visible').first().click();
  await cp.fill('#s-email', email);
  await cp.fill('#s-pass', password);
  await cp.locator('[data-act="signin"]:visible').first().click();
  const offer = await waitFor(() => cp.locator('[data-act="kImport"]').count(), 20000);
  check(!!offer, 'sign-in shows the offer to copy "Tindahan ni Lola"');
  await cp.screenshot({ path: OUT + 'phase03-import-offer.png' });
  const before = await count('products');
  await cp.locator('[data-act="kImport"]').first().click();
  await cp.waitForSelector('.shell', { timeout: 20000 });
  check(await synced(cp), 'synced after copying');
  check((await count('products')) === before + 2, `2 new products on the server (Toyo 200ml was already there): ${before} → ${await count('products')}`);
  check((await stockOf('Kakanin ni Lola')) === 17, 'opening stock carried over (17 packs)');
  await C.close();

  console.log('\n7. Sign out clears this phone');
  await B.p.locator('[data-act="signout"]:visible').first().click();
  await B.p.waitForSelector('[data-act="go"][data-v="signin"]', { timeout: 15000 });
  const left = await B.p.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('kahera');
    r.onsuccess = () => { const tx = r.result.transaction(['rows', 'outbox'], 'readonly'); const c = tx.objectStore('rows').count(); c.onsuccess = () => res(c.result); };
    r.onerror = () => res(-1);
  }));
  check(left === 0, `no store data left on the signed-out phone (${left} rows)`);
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
  console.log('\n8. Clean up');
  try {
    if (storeId) await sql(`do $$ declare t text; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, '${storeId}'); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = '${storeId}'; alter table public.stores enable trigger user; end $$`);
    if (userId) { const { error } = await admin.auth.admin.deleteUser(userId); if (error) throw error; }
    console.log('  ✔ test store and account deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Phase 03 browser test passed');
process.exit(failures ? 1 : 0);
