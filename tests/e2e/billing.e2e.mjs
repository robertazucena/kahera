// Plan payment by GCash or BPI (Kahera's QR codes in the pay window), in a real browser against staging: the owner sends a
// reference number, a Kahera admin rejects it with a reason, the owner sees the
// reason and sends again, the admin approves and the plan is extended. Also the
// pay window in Tagalog on a 375px phone.
// Throwaway owner + admin accounts and store, deleted at the end.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/e2e/billing.e2e.mjs
// Optional SUPABASE_DB_URL (session pooler URL) runs the SQL without a Supabase CLI login.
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
const owner = { email: `e2eb-${run}@example.com`, password: `Billing${run}9x` };
const boss = { email: `e2ea-${run}@example.com`, password: `Admin${run}9x` };
// Unique 13-digit GCash-style reference numbers for this run.
const ref1 = String(Date.now()).slice(-13).padStart(13, '7');
// BPI/InstaPay receipts may use letters and digits.
const ref2 = ('BP7' + Date.now().toString(36).toUpperCase()).slice(0, 12);
let storeId, browser;
const users = [];
try {
  for (const u of [owner, boss]) {
    const { data, error } = await admin.auth.admin.createUser({ email: u.email, password: u.password, email_confirm: true, user_metadata: { full_name: u === owner ? 'Test Owner' : 'Test Admin' } });
    if (error) throw error;
    u.id = data.user.id;
    users.push(u.id);
  }
  await sql(`insert into public.platform_admins (user_id) values ('${boss.id}')`);
  const api = createClient(URL_, KEY, { auth: { persistSession: false } });
  const { error: sie } = await api.auth.signInWithPassword(owner);
  if (sie) throw new Error('owner sign-in: ' + sie.message);
  const { data: st, error: se } = await api.rpc('create_store', { p: { name: `Billing ${run}` } });
  if (se) throw se;
  storeId = st.id;
  const sub = async () => (await admin.from('subscriptions').select('plan_id, current_period_end').eq('store_id', storeId).single()).data;
  const trialEnd = Date.parse((await sub()).current_period_end);

  browser = await chromium.launch({ executablePath: CHROME });
  const open = async (who, { lang = 'en', asAdmin = false } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript((l) => { try { localStorage.setItem('suki:lang', l); } catch {} }, lang);
    const p = await ctx.newPage();
    p.on('pageerror', (e) => console.log('    page error:', e.message));
    await p.goto(APP);
    // Signed out, nobody sees the Platform admin link; the admin uses the normal Sign in.
    if (asAdmin) check(await p.locator('[data-v="adminLogin"]').count() === 0, 'Platform admin link hidden while signed out');
    await p.locator('[data-act="go"][data-v="signin"]:visible').first().click();
    await p.fill('#s-email', who.email);
    await p.fill('#s-pass', who.password);
    await p.locator('[data-act="signin"]:visible').first().click();
    await p.waitForSelector(asAdmin ? '.admin-main' : '.shell', { timeout: 30000 });
    if (asAdmin) {
      await p.locator('[data-act="myStores"]').click();
      await p.waitForSelector('[data-act="adminHome"]', { timeout: 15000 });
      await p.locator('[data-act="adminHome"]').click();
      await p.waitForSelector('.admin-main', { timeout: 15000 });
    }
    if (!asAdmin) check(await p.locator('[data-v="adminLogin"]').count() === 0, 'store owner sees no Platform admin link');
    return { ctx, p };
  };
  // Waits for a toast containing the text (an older toast may still be showing).
  const toast = (p, text) => waitFor(async () => ((await p.locator('#toast.show').innerText()).includes(text) ? text : null), 15000, 100);
  const setSec = async (p, k) => { if (await p.locator('.kset-back').count()) await p.locator('.kset-back').click(); await p.locator(`[data-act="setSec"][data-k="${k}"]`).click(); }; // Settings is a menu of pages
  const settings = async (p) => { await p.locator('.side .nav [data-act="tab"][data-t="settings"]').click(); await setSec(p, 'plan'); return p.locator('main').innerText(); };

  const O = await open(owner);

  console.log('\n1. Owner opens Pay with GCash');
  await settings(O.p);
  await O.p.locator('main [data-act="renew"]').click();
  const m1 = await O.p.locator('#modal').innerText();
  check(m1.includes('Pay for your plan') && m1.includes('0960 880 1181') && m1.includes('Robert Jr Azucena'), 'GCash name and number shown');
  check(await O.p.locator('#modal .kbillqr.kqrc-gcash img[src="/billing/gcash-qr.png"]').count() === 1, "Kahera's GCash QR shown in the pay window");
  check(await waitFor(() => O.p.locator('#modal .kbillqr img').evaluate((i) => i.complete && i.naturalWidth > 0), 10000), 'the QR image loads');
  await O.p.locator('#modal [data-act="billQr"]').click();
  check(await O.p.locator('#modal .kqrc-big.kqrc-gcash img').count() === 1, 'tapping the QR opens it full size');
  await O.p.locator('#modal [data-act="billBack"]').click();
  check(await O.p.locator('#pay-ref').count() === 1, 'Back to payment returns to the pay window');
  check(await O.p.locator('#modal [data-act="billWallet"][data-v="maya"]').count() === 0, 'Maya is no longer offered');
  await O.p.locator('#modal [data-act="billWallet"][data-v="bpi"]').click();
  const mm = await O.p.locator('#modal').innerText();
  check(await O.p.locator('#modal .kbillqr.kqrc-bpi img[src="/billing/bpi-qr.png"]').count() === 1 && mm.includes('any bank app') && !mm.includes('BPI number') && mm.includes('BPI receipt'), 'switching to BPI shows the BPI QR and receipt label, no number');
  await O.p.fill('#pay-ref', 'ABCDEFGH');
  await O.p.locator('#paybtn').click();
  check((await O.p.locator('#err').innerText()).includes('BPI receipt'), 'a BPI reference without digits is refused');
  await O.p.locator('#modal [data-act="billWallet"][data-v="gcash"]').click();
  await O.p.fill('#pay-ref', '');
  check(m1.includes('₱249.00'), 'monthly amount ₱249.00');
  await O.p.fill('#pay-ref', '123');
  await O.p.locator('#paybtn').click();
  check((await O.p.locator('#err').innerText()).includes('reference number'), 'a short reference number is refused');

  console.log('\n2. Owner sends a reference number');
  await O.p.fill('#pay-ref', ref1.replace(/(\d{4})(\d{3})(\d+)/, '$1 $2 $3'));
  await O.p.locator('#paybtn').click();
  check(await toast(O.p, 'Payment sent for checking.'), 'toast: sent for checking');
  const s2 = await O.p.locator('main').innerText();
  check(s2.includes('Payment being checked') && s2.includes(ref1), 'Settings shows it is being checked (spaces removed)');
  await O.p.locator('main [data-act="renew"]').click();
  const m2 = await O.p.locator('#modal').innerText();
  check(m2.includes('Payment being checked') && (await O.p.locator('#pay-ref').count()) === 0, 'no second payment while one is pending');
  await O.p.locator('#modal .x').click();

  console.log('\n3. Admin rejects it with a reason');
  const B = await open(boss, { asAdmin: true });
  await waitFor(async () => (await B.p.locator('.admin-main').innerText()).includes(ref1), 20000);
  const a3 = await B.p.locator('.admin-main').innerText();
  check(a3.includes('Payments to check') && a3.includes(ref1) && a3.includes(owner.email), 'payment listed for the admin');
  await B.p.locator(`[data-act="adPay"]`).first().click();
  check((await B.p.locator('#modal').innerText()).includes(ref1), 'check window shows the reference');
  await B.p.locator('#payno').click();
  check((await B.p.locator('#err').innerText()).includes('Say why'), 'rejecting needs a reason');
  await B.p.fill('#rej-note', 'No GCash payment with this reference number');
  await B.p.locator('#payno').click();
  check(await toast(B.p, 'Payment rejected. The owner will see the reason.'), 'toast: rejected');
  check(!(await B.p.locator('.admin-main').innerText()).includes(ref1), 'gone from the list');

  console.log('\n4. Owner sees the reason and sends again');
  await O.p.locator('main [data-act="payCheck"]').click();
  check(await toast(O.p, "wasn't approved"), 'Check again: not approved');
  const s4 = await settings(O.p);
  check(s4.includes("Your last payment wasn't approved") && s4.includes('No GCash payment with this reference number'), 'reason shown in Settings');
  await O.p.locator('main [data-act="renew"]').click();
  check((await O.p.locator('#modal').innerText()).includes('No GCash payment'), 'reason shown in the pay window too');
  await O.p.locator('#modal [data-act="billWallet"][data-v="bpi"]').click();
  await O.p.fill('#pay-ref', ref2.toLowerCase().replace(/(.{4})/g, '$1 '));
  await O.p.locator('#paybtn').click();
  check(await toast(O.p, 'Payment sent for checking.'), 'second payment sent, this time by BPI');

  console.log('\n5. Admin approves');
  await B.p.locator('[data-act="adPayRefresh"]').first().click();
  await waitFor(async () => (await B.p.locator('.admin-main').innerText()).includes(ref2), 20000);
  check(await B.p.locator('.admin-main tr:has-text("' + ref2 + '") .kwal-bpi').count() === 1, 'admin list marks it Paid with BPI');
  await B.p.locator(`[data-act="adPay"]`).first().click();
  check((await B.p.locator('#modal').innerText()).includes("Open Kahera's BPI"), 'check window says to open BPI');
  await B.p.screenshot({ path: OUT + 'billing-admin-bpi.png' });
  await B.p.locator('#payok').click();
  check(await toast(B.p, 'extended to'), 'toast: extended');
  const after = await sub();
  const days = Math.round((Date.parse(after.current_period_end) - trialEnd) / 864e5);
  check(after.plan_id === 'monthly' && days === 30, `plan monthly, extended 30 days from the trial end (${days})`);
  const pays = (await admin.from('payment_transactions').select('status, provider_payment_id, method').eq('store_id', storeId)).data;
  check(pays.some((x) => x.provider_payment_id === ref1 && x.method === 'gcash') && pays.some((x) => x.provider_payment_id === ref2 && x.method === 'bpi'), 'payments recorded as GCash and BPI');
  check(pays.length === 2 && pays.some((x) => x.status === 'failed' && x.provider_payment_id === ref1) && pays.some((x) => x.status === 'paid' && x.provider_payment_id === ref2), 'one rejected, one paid');

  console.log('\n6. Owner sees the plan extended');
  await O.p.locator('main [data-act="payCheck"]').click();
  check(await toast(O.p, 'Payment approved. Your plan is extended.'), 'Check again: approved');
  const s6 = await settings(O.p);
  check(s6.includes('Monthly') && s6.includes('₱249.00') && !s6.includes('being checked') && !s6.includes("wasn't approved"), 'Monthly plan and the payment listed, no old notices');

  console.log('\n7. Tagalog, 375px phone');
  const T = await open(owner, { lang: 'tl' });
  await T.p.setViewportSize({ width: 375, height: 760 });
  await T.p.locator('.bottomnav [data-act="tabMore"]').click();
  await T.p.locator('#modal [data-act="tab"][data-t="settings"]').click();
  await setSec(T.p, 'plan');
  await T.p.locator('main [data-act="renew"]').click();
  const t7 = await T.p.locator('#modal').innerText();
  const tlMiss = ['Bayaran ang plano mo', 'I-scan gamit ang GCash', 'Ipasuri ang bayad'].filter((x) => !t7.includes(x));
  check(!tlMiss.length, 'pay window in Tagalog' + (tlMiss.length ? ` (missing: ${tlMiss.join(', ')}; got: ${t7.replace(/\s+/g, ' ').slice(0, 300)})` : ''));
  const over = await T.p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(over <= 1, `no sideways scroll on a 375px phone (${over}px)`);
  await T.p.screenshot({ path: OUT + 'billing-phone.png' });
  await T.p.locator('#modal [data-act="billWallet"][data-v="bpi"]').click();
  await T.p.locator('#modal .kbillqr img').scrollIntoViewIfNeeded();
  await T.p.screenshot({ path: OUT + 'billing-phone-bpi.png' });
  await B.p.screenshot({ path: OUT + 'billing-admin.png', fullPage: true });
} catch (e) {
  failures++;
  console.log('  ✖', e.message.split('\n')[0]);
  for (const [i, pg] of (browser?.contexts() || []).flatMap((c) => c.pages()).entries()) {
    await pg.screenshot({ path: OUT + `failure-${i + 1}.png` }).then(() => console.log(`    screenshot: tests/e2e/.out/failure-${i + 1}.png`), () => {});
  }
} finally {
  await browser?.close();
  server?.kill();
  console.log('\n8. Clean up');
  try {
    if (storeId) {
      // Payment rows are append-only (guard triggers): pause user triggers per table while deleting.
      // A failed step rolls back with its block, so no trigger is ever left off.
      await sql(`do $$ declare t text; sid uuid := '${storeId}'; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, sid); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = sid; alter table public.stores enable trigger user; end $$`);
    }
    if (boss.id) await sql(`delete from public.platform_admins where user_id = '${boss.id}'`);
    for (const id of users) { const { error } = await admin.auth.admin.deleteUser(id); if (error) throw error; }
    console.log('  ✔ test store and accounts deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Billing browser test passed');
process.exit(failures ? 1 : 0);
