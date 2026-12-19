// Agents apply on the site themselves, in a real browser against LOCAL Supabase:
//   agent guide → Become an agent → account → emailed code → GCash + town → code and link;
//   a store owner registers with that link; the agent sees the store;
//   the agent can't use their own code; signing in works for existing accounts.
//
//   supabase start && npm run dev        (then)        node tests/e2e/agent-apply.e2e.mjs
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const APP = process.env.APP_URL || 'http://localhost:5173/';
const MAIL = process.env.MAIL_URL || 'http://127.0.0.1:54324/';
if (!/localhost|127\.0\.0\.1/.test(APP)) { console.error('local only: this test creates accounts'); process.exit(2); }
const OUT = new URL('./.out/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (ok, msg) => { console.log(ok ? '  ✔' : '  ✖', msg); if (!ok) failures++; };
const run = Date.now().toString(36);
const PW = `Agent${run}9x`;

async function mailCode(email) {
  for (let i = 0; i < 40; i++) {
    const r = await fetch(`${MAIL}api/v1/search?query=${encodeURIComponent('to:' + email)}`).then((x) => x.json());
    if (r.messages?.length) {
      const m = await fetch(`${MAIL}api/v1/message/${r.messages[0].ID}`).then((x) => x.json());
      const c = (m.Text || m.HTML).match(/\b\d{6}\b/);
      if (c) return c[0];
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('no email for ' + email);
}

const browser = await chromium.launch({ channel: 'chrome' });
const open = async (url, { lang = 'en', width = 390, height = 844 } = {}) => {
  const ctx = await browser.newContext({ viewport: { width, height } });
  ctx.setDefaultTimeout(20000);
  await ctx.addInitScript((l) => { try { localStorage.getItem('suki:lang') || localStorage.setItem('suki:lang', l); } catch {} }, lang);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => check(false, 'page error: ' + e.message));
  await p.goto(url);
  return p;
};
const shot = async (p, n) => (await p.waitForTimeout(3500), p).screenshot({ path: `${OUT}apply-${n}.png`, fullPage: true });
async function account(p, email, name) {
  await p.fill('#r-name', name);
  await p.fill('#r-email', email);
  await p.fill('#r-pass', PW);
  await p.fill('#r-pass2', PW);
  await p.locator('.actions [data-act="regNext"]').click();
  await p.waitForSelector('#r-code');
  await p.fill('#r-code', await mailCode(email));
  await p.locator('.actions [data-act="regVerify"]').click();
}

try {
  console.log('1. From the agent guide to an agent code (Tagalog, phone)');
  const agentMail = `agent-${run}@example.com`;
  const A = await open(APP + 'agent-guide.html', { lang: 'tl' });
  await A.waitForSelector('a[href="/#agent"]');
  await shot(A, '1-guide-tl');
  await A.locator('.hero a[href="/#agent"]').click();
  await A.waitForSelector('#r-email');
  await shot(A, '2-account-tl');
  await account(A, agentMail, 'Ana Reyes');
  await A.waitForSelector('#aa-pay');
  check((await A.inputValue('#aa-name')) === 'Ana Reyes', 'name carried over');
  await shot(A, '3-details-tl');
  await A.fill('#aa-pay', '12345');
  await A.locator('[data-act="agentApply"]').click();
  check((await A.locator('#err').innerText()).length > 5, 'a wrong GCash number is explained');
  await A.fill('#aa-pay', '0917 222 3333');
  await A.fill('#aa-city', 'Marikina');
  await A.locator('[data-act="agentApply"]').click();
  await A.waitForSelector('.codebox .code');
  const code = (await A.locator('.codebox .code').innerText()).trim();
  check(/^AG-[A-Z2-9]{4}$/.test(code), `agent code at once: ${code}`);
  check((await A.inputValue('#ref-link')).includes(`?ref=${code}`), 'sign-up link has the code');
  await shot(A, '4-done-tl');
  await A.locator('.actions [data-act="myStores"]').click();
  await A.waitForSelector('[data-act="agDetails"]');
  check(!(await A.locator('[data-act="agentStart"]').count()), 'agents are not asked to apply again');

  console.log('2. A store registers with the link; the agent sees it');
  const O = await open(`${APP}?ref=${code}&src=agent`);
  await O.locator('[data-act="startReg"][data-plan="trial"]').first().click();
  await account(O, `owner-${run}@example.com`, 'Owner Cruz');
  await O.waitForSelector('#f-ref');
  check((await O.inputValue('#f-ref')) === code, 'code filled in for the owner');
  const store = `Apply Store ${run}`;
  await O.fill('#f-name', store); await O.fill('#f-owner', 'Owner Cruz'); await O.fill('#f-phone', '9171234567'); await O.fill('#f-city', 'Marikina');
  await O.locator('[data-act="regCreate"]').click();
  await O.waitForSelector('.codebox');
  await A.reload();
  await A.locator('[data-act="agDetails"]').click();
  await A.waitForSelector(`#modal :text("${store}")`);
  check(true, 'the store is on the agent page');

  console.log('3. The homepage links to it, and the agent can sign back in');
  const A2 = await open(`${APP}?ref=${code}&src=agent`, { width: 1280, height: 900 });
  check(await A2.locator('footer a[href="/agent-guide.html"]').isVisible(), 'homepage footer links to the agent page');
  await A2.locator('[data-act="go"][data-v="signin"]:visible').first().click();
  await A2.fill('#s-email', agentMail); await A2.fill('#s-pass', PW);
  await A2.locator('[data-act="signin"]').click();
  await A2.waitForSelector('[data-act="agDetails"]');
  check(true, 'agent signs back in');

  console.log('4. Someone with a Kahera account applies by signing in; own code refused (English, computer)');
  const E = await open(APP + '#agent', { width: 1280, height: 900 });
  await E.locator('[data-act="agentSignIn"]').click();
  await E.fill('#s-email', `owner-${run}@example.com`); await E.fill('#s-pass', PW);
  await E.locator('[data-act="signin"]').click();
  await E.waitForSelector('#aa-pay');
  await shot(E, '5-details-en');
  await E.fill('#aa-pay', '917 444 5555'); await E.fill('#aa-city', 'Pasig');
  await E.locator('[data-act="agentApply"]').click();
  await E.waitForSelector('.codebox .code');
  const own = (await E.locator('.codebox .code').innerText()).trim();
  await shot(E, '6-done-en');
  await E.locator('.actions [data-act="myStores"]').click();
  await E.locator('[data-act="startReg"]').click();
  await E.locator('.actions [data-act="regNext"]').click();
  await E.fill('#f-name', 'Own'); await E.fill('#f-owner', 'Owner Cruz'); await E.fill('#f-phone', '9171234567'); await E.fill('#f-city', 'Pasig'); await E.fill('#f-ref', own);
  await E.locator('[data-act="regCreate"]').click();
  await E.waitForFunction(() => document.querySelector('#err')?.textContent.includes('own agent code'));
  check(true, 'own code refused with a clear message');
} catch (e) {
  check(false, e.message);
} finally {
  await browser.close();
}
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);
