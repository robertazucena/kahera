// Helpers for auth integration tests against a REAL local Supabase stack
// (`supabase start`). Emails are read from the local Mailpit inbox.
import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

function env() {
  const out = { ...process.env };
  const f = new URL('../../.env.development.local', import.meta.url);
  if (existsSync(f))
    for (const line of readFileSync(f, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in out)) out[m[1]] = m[2];
    }
  return out;
}
const E = env();
export const URL_ = E.VITE_SUPABASE_URL || 'http://127.0.0.1:54321';
export const KEY = E.VITE_SUPABASE_ANON_KEY;
export const MAIL = E.MAILPIT_URL || 'http://127.0.0.1:54324';

/** Skip reason when the local stack is not running (tests are then skipped, not failed). */
export async function unavailable() {
  if (!KEY) return 'VITE_SUPABASE_ANON_KEY missing (.env.development.local)';
  if (!/127\.0\.0\.1|localhost/.test(URL_)) return 'auth tests only run against local Supabase';
  try {
    const r = await fetch(`${URL_}/auth/v1/health`, { headers: { apikey: KEY } });
    if (!r.ok) return `auth health ${r.status}`;
    await fetch(`${MAIL}/api/v1/messages?limit=1`);
  } catch {
    return 'local Supabase is not running (supabase start)';
  }
  return null;
}

export const client = () => createClient(URL_, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const run = Date.now().toString(36);
let n = 0;
export const email = (tag) => `${tag}-${run}-${++n}@example.com`;
export const PASSWORD = 'tindahan123';

/** Latest 6-digit code mailed to `to` after time `after`. */
export async function mailedCode(to, after) {
  for (let i = 0; i < 60; i++) {
    const r = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent('to:' + to)}`)).json();
    const msg = (r.messages || []).filter((m) => Date.parse(m.Created) >= after).sort((a, b) => Date.parse(b.Created) - Date.parse(a.Created))[0];
    if (msg) {
      const full = await (await fetch(`${MAIL}/api/v1/message/${msg.ID}`)).json();
      const m = (full.Text || full.HTML || '').match(/\b(\d{6})\b/);
      if (m) return m[1];
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`no code mailed to ${to}`);
}

/** Registers and verifies a user; returns a signed-in client. */
export async function verifiedUser(tag, fullName = 'Test User') {
  const sb = client(), addr = email(tag), t0 = Date.now() - 1000;
  const su = await sb.auth.signUp({ email: addr, password: PASSWORD, options: { data: { full_name: fullName } } });
  if (su.error) throw su.error;
  const v = await sb.auth.verifyOtp({ email: addr, token: await mailedCode(addr, t0), type: 'email' });
  if (v.error) throw v.error;
  return { sb, email: addr, user: v.data.user };
}

export async function ok(promise) {
  const { data, error } = await promise;
  if (error) throw new Error(`${error.code || ''} ${error.message}`);
  return data;
}
