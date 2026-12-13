// End-to-end Phase 02 journey in a real browser against local Supabase:
// register -> verify by emailed code -> create store -> settings -> invite ->
// staff joins -> roles -> logout/login -> password reset -> session expiry ->
// unauthorized access -> demo + Tagalog.
//
// Needs: `supabase start`, `npm run dev` (port 5173) and Google Chrome.
//   npm run test:e2e            (CHROME_PATH=... to use another Chromium)
// Screenshots go to tests/e2e/.out/ (ignored).
import { mkdirSync } from 'node:fs';

import { chromium } from 'playwright-core';
import { createClient } from '@supabase/supabase-js';
import { URL_ as SB_URL, KEY as SB_KEY, MAIL, unavailable } from '../auth/helpers.mjs';

const APP = process.env.APP_URL || 'http://localhost:5173/';
const OUT = new URL('./.out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const why = await unavailable();
if (why) { console.log('SKIPPED:', why); process.exit(0); }
try { await fetch(APP); } catch { console.log('SKIPPED: app not running at ' + APP + ' (npm run dev)'); process.exit(0); }
const run = Date.now().toString(36);
const ownerEmail = `owner-${run}@example.com`, cashierEmail = `cashier-${run}@example.com`;
const PW = 'tindahan123', PW2 = 'bagong456';
const log = (...a) => console.log('•', ...a);
let failures = 0;
const check = (ok, msg) => { console.log(ok ? '  ✔' : '  ✖', msg); if (!ok) failures++; };

async function code(to, after) {
  for (let i = 0; i < 40; i++) {
    const r = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent('to:' + to)}`)).json();
    const msg = (r.messages || []).find((m) => Date.parse(m.Created) >= after);
    if (msg) {
      const full = await (await fetch(`${MAIL}/api/v1/message/${msg.ID}`)).json();
      const m = (full.Text || full.HTML).match(/\b(\d{6})\b/);
      if (m) return m[1];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('no email for ' + to);
}

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true });
async function ctx() {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await c.addInitScript(() => localStorage.getItem('suki:lang') || localStorage.setItem('suki:lang', 'en'));
  const p = await c.newPage();
  p.on('pageerror', (e) => { console.log('  PAGE ERROR', e.message); failures++; });
  p.on('console', (m) => m.type() === 'error' && !/404|Failed to load resource/.test(m.text()) && console.log('  console:', m.text()));
  return p;
}
const shot = (p, n) => p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true });
const act = (p, a) => p.locator(`[data-act="${a}"]:visible`).first().click();
const text = (p) => p.locator('#app').innerText();

// ---- 1. Owner registers, verifies with the emailed code, creates a store
const o = await ctx();
await o.goto(APP);
log('owner registration');
await act(o, 'startReg');
await act(o, 'regNext');
await o.fill('#r-name', 'Nena Reyes');
await o.fill('#r-email', ownerEmail);
await o.fill('#r-pass', 'short');
await o.fill('#r-pass2', 'short');
await act(o, 'regNext');
check((await o.locator('#err').innerText()).includes('8 characters'), 'weak password rejected in the form');
await o.fill('#r-pass', PW);
await o.fill('#r-pass2', PW);
let t0 = Date.now() - 1000;
await act(o, 'regNext');
await o.waitForSelector('#r-code');
await shot(o, '01-verify');
await o.fill('#r-code', '000000');
await act(o, 'regVerify');
await o.waitForFunction(() => document.querySelector('#err')?.textContent.length > 0);
check(/wrong or has expired/.test(await o.locator('#err').innerText()), 'wrong code rejected');
await o.fill('#r-code', await code(ownerEmail, t0));
await act(o, 'regVerify');
await o.waitForSelector('#f-name');
check((await o.inputValue('#f-owner')) === 'Nena Reyes', 'owner name prefilled from account');
await o.fill('#f-name', 'Tindahan ni Nena');
await o.fill('#f-phone', '9171234567');
await o.fill('#f-brgy', 'San Roque');
await o.fill('#f-city', 'Marikina');
await act(o, 'regCreate');
await o.waitForSelector('.codebox');
const storeCode = await o.locator('.codebox .code').innerText();
check(/^KH-[A-Z2-9]{4}$/.test(storeCode), `store created with code ${storeCode}`);
await shot(o, '02-done');
await act(o, 'openStore');
await o.waitForSelector('.shell');
check((await text(o)).includes('Tindahan ni Nena'), 'store opens');

// ---- 2. Settings: details, receipt settings, invite a cashier
log('owner settings');
const setSec = async (p, k) => { if (await p.locator('.kset-back').count()) await p.locator('.kset-back').click(); await p.locator(`[data-act="setSec"][data-k="${k}"]`).click(); }; // Settings is a menu of pages
await o.locator('.side .nav [data-act="tab"][data-t="settings"]').click();
await setSec(o, 'store');
await o.waitForSelector('#e-tin');
await o.fill('#e-tin', '123-45');
await act(o, 'saveDetails');
check((await o.locator('#deterr').innerText()).includes('TIN'), 'bad TIN rejected in the form');
await o.fill('#e-tin', '123-456-789-000');
await o.fill('#e-address', '12 Rizal St.');
await o.fill('#e-province', 'Metro Manila');
await o.fill('#e-postal', '1800');
await act(o, 'saveDetails');
await o.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('saved'));
await setSec(o, 'receipts');
await o.fill('#e-rfoot', 'Salamat po!');
await o.locator('[data-k="receipt_show_tin"]').click();
await act(o, 'saveStoreSettings');
await o.waitForFunction(() => document.querySelector('#toast')?.textContent === 'Settings saved.');
await setSec(o, 'people');
await o.waitForSelector('#inv-email');
await o.fill('#inv-email', cashierEmail);
await act(o, 'invite');
await o.waitForFunction((e) => document.querySelector('#team-body')?.innerText.includes(e), cashierEmail);
check(true, 'invitation listed as waiting to join');
await shot(o, '03-settings-owner');

// Data really is in Postgres, through RLS, as this user.
const sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
await sb.auth.signInWithPassword({ email: ownerEmail, password: PW });
const { data: st } = await sb.from('stores').select('code, tin, province, store_settings(receipt_footer, receipt_show_tin)').eq('code', storeCode).single();
check(st && st.tin === '123-456-789-000' && st.store_settings.receipt_footer === 'Salamat po!' && st.store_settings.receipt_show_tin === true,
  'details and receipt settings saved in the database');

// ---- 3. Cashier registers with the invited email and joins
log('cashier joins');
const k = await ctx();
await k.goto(APP);
await act(k, 'startReg');
await act(k, 'regNext');
await k.fill('#r-name', 'Maria Santos');
await k.fill('#r-email', cashierEmail);
await k.fill('#r-pass', PW);
await k.fill('#r-pass2', PW);
t0 = Date.now() - 1000;
await act(k, 'regNext');
await k.waitForSelector('#r-code');
await k.fill('#r-code', await code(cashierEmail, t0));
await act(k, 'regVerify');
await k.waitForSelector('[data-act="invAccept"]');
check((await text(k)).includes('Tindahan ni Nena'), 'invitation shown to the invited email');
await shot(k, '04-invitation');
await act(k, 'invAccept');
await k.waitForSelector('.shell');
const tabs = await k.locator('.side .nav [data-act="tab"]').evaluateAll((b) => b.map((x) => x.dataset.t));
check(JSON.stringify(tabs) === '["sell","products","utang","settings","help"]', `cashier tabs: ${tabs}`);
await k.locator('.side .nav [data-act="tab"][data-t="settings"]').click();
check((await k.locator('[data-act="setSec"][data-k="receipts"]').count()) === 0, 'cashier has no receipt settings');
await setSec(k, 'people');
await k.waitForSelector('#team-body');
await setSec(k, 'store');
check(await k.locator('#e-name').isDisabled(), 'cashier cannot edit store details');
await shot(k, '05-settings-cashier');
// Server-side: the cashier's token cannot change the store, even bypassing the UI.
const sk = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
await sk.auth.signInWithPassword({ email: cashierEmail, password: PW });
const { data: hacked } = await sk.from('stores').update({ name: 'hacked' }).eq('code', storeCode).select();
check(Array.isArray(hacked) && hacked.length === 0, 'cashier direct API update changes nothing (RLS)');
const inv = await sk.rpc('invite_store_member', { p_store_id: (await sk.from('stores').select('id').eq('code', storeCode).single()).data.id, p_email: 'x@example.com', p_role: 'manager' });
check(inv.error && /forbidden/.test(inv.error.message), 'cashier cannot invite (server says forbidden)');

// Owner sees the cashier as a member and promotes them.
await o.reload();
await o.locator('.side .nav [data-act="tab"][data-t="settings"]').click();
await setSec(o, 'people');
await o.waitForSelector('[data-member]');
await o.selectOption('[data-member]', 'manager');
await o.waitForFunction(() => document.querySelector('#toast')?.textContent === 'Role updated.');
const { data: mem } = await sb.rpc('list_store_members', { p_store_id: (await sb.from('stores').select('id').eq('code', storeCode).single()).data.id });
check(mem.some((x) => x.email === cashierEmail && x.role === 'manager'), 'role change stored');

// ---- 4. Logout, wrong password, login
log('logout / login');
await act(o, 'signout');
await o.waitForSelector('[data-act="startReg"]');
check(!(await o.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('kahera:auth')))), 'session removed from the device');
await o.goto(APP + '#');
await o.locator('[data-act="go"][data-v="signin"]:visible').first().click();
await o.fill('#s-email', ownerEmail);
await o.fill('#s-pass', 'wrongpass1');
await act(o, 'signin');
await o.waitForFunction(() => document.querySelector('#err')?.textContent.length > 0);
check(/don't match/.test(await o.locator('#err').innerText()), 'wrong password rejected');
await o.fill('#s-pass', PW);
await act(o, 'signin');
await o.waitForSelector('.shell');
check(true, 'signed in, single store opens directly');
await o.reload();
await o.waitForSelector('.shell');
check(true, 'session persists across reload');

// ---- 5. Password recovery
log('password recovery');
await act(o, 'signout');
await o.locator('[data-act="go"][data-v="signin"]:visible').first().click();
await o.fill('#s-email', ownerEmail);
await act(o, 'forgot');
check((await o.inputValue('#rp-email')) === ownerEmail, 'email carried to reset screen');
t0 = Date.now() - 1000;
await act(o, 'rpSend');
await o.waitForSelector('#rp-code');
await o.fill('#rp-code', await code(ownerEmail, t0));
await o.fill('#rp-pass', PW2);
await o.fill('#rp-pass2', PW2);
await act(o, 'rpSet');
await o.waitForSelector('.shell');
check(true, 'reset with emailed code signs in');
const old = await createClient(SB_URL, SB_KEY, { auth: { persistSession: false } }).auth.signInWithPassword({ email: ownerEmail, password: PW });
check(old.error, 'old password no longer works');

// ---- 6. Session expiration / revocation
log('session revoked elsewhere');
const other = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
await other.auth.signInWithPassword({ email: ownerEmail, password: PW2 });
await other.auth.signOut({ scope: 'global' });
await o.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
await o.waitForSelector('#s-email', { timeout: 10000 });
check((await text(o)).includes('session has expired'), 'revoked session -> sign-in with notice');
await shot(o, '06-session-expired');

// Expired access token with a dead refresh token: corrupt the stored session and reload.
await o.fill('#s-email', ownerEmail);
await o.fill('#s-pass', PW2);
await act(o, 'signin');
await o.waitForSelector('.shell');
await o.evaluate(() => {
  const k = 'kahera:auth', v = JSON.parse(localStorage.getItem(k));
  v.expires_at = Math.floor(Date.now() / 1000) - 60;
  v.refresh_token = 'revoked-token';
  localStorage.setItem(k, JSON.stringify(v));
});
await o.reload();
await o.waitForSelector('#s-email', { timeout: 10000 });
check((await text(o)).includes('session has expired') || (await o.locator('#s-email').count()) === 1, 'expired session on reload -> sign-in');

// ---- 7. Unauthorized: a stranger cannot open someone else's store by id
log('unauthorized access');
const sx = createClient(SB_URL, SB_KEY, { auth: { persistSession: false } });
const strangerEmail = `stranger-${run}@example.com`;
t0 = Date.now() - 1000;
await sx.auth.signUp({ email: strangerEmail, password: PW });
await sx.auth.verifyOtp({ email: strangerEmail, token: await code(strangerEmail, t0), type: 'email' });
const { data: seen } = await sx.from('stores').select('id').eq('code', storeCode);
check(seen.length === 0, 'stranger cannot see the store');
const sid = (await sb.from('stores').select('id').eq('code', storeCode).single()).data;
const ls = await sx.rpc('list_store_members', { p_store_id: sid ? sid.id : '00000000-0000-0000-0000-000000000000' });
check(ls.error && /forbidden/.test(ls.error.message), 'stranger gets forbidden on member list');

// ---- 8. Demo still works without an account; Tagalog renders
log('demo + Tagalog');
const d = await ctx();
await d.goto(APP + '#demo/settings/tl');
await d.waitForSelector('.shell');
await d.waitForTimeout(400);
check((await text(d)).includes('Demo na tindahan'), 'demo settings in Tagalog');
await shot(d, '07-demo-settings-tl');
const k2 = k;
await k2.evaluate(() => { localStorage.setItem('suki:lang', 'tl'); });
await k2.reload();
await k2.waitForSelector('.shell');
await k2.locator('.side .nav [data-act="tab"][data-t="settings"]').click();
await setSec(k2, 'people');
await k2.waitForSelector('#team-body');
await k2.waitForTimeout(400);
await shot(k2, '08-settings-manager-tl');

await browser.close();
console.log(failures ? `\n${failures} FAILURE(S)` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
