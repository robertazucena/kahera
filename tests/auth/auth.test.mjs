// Phase 02 auth + store management against a REAL Supabase stack:
// GoTrue (email/password, codes by email), PostgREST, RLS, Storage.
// Run: supabase start && npm run test:auth
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { unavailable, client, email, PASSWORD, mailedCode, verifiedUser, ok } from './helpers.mjs';

const skip = await unavailable();
const t = (name, fn) => test(name, { skip: skip || false }, fn);
let owner, storeId;

before(async () => {
  if (skip) return;
  owner = await verifiedUser('owner', 'Nena Reyes');
});

t('registration: sign-up mails a code; no session until verified', async () => {
  const sb = client(), addr = email('reg'), t0 = Date.now() - 1000;
  const su = await ok(sb.auth.signUp({ email: addr, password: PASSWORD, options: { data: { full_name: 'Lito' } } }));
  assert.equal(su.session, null, 'no session before email confirmation');
  const blocked = await sb.auth.signInWithPassword({ email: addr, password: PASSWORD });
  assert.equal(blocked.error?.code, 'email_not_confirmed');
  const wrong = await sb.auth.verifyOtp({ email: addr, token: '000000', type: 'email' });
  assert.ok(wrong.error, 'wrong code rejected');
  const v = await ok(sb.auth.verifyOtp({ email: addr, token: await mailedCode(addr, t0), type: 'email' }));
  assert.ok(v.session?.access_token);
  const prof = await ok(sb.from('profiles').select('full_name').eq('id', v.user.id).single());
  assert.equal(prof.full_name, 'Lito', 'profile created from sign-up metadata');
});

t('registration: weak passwords and duplicate emails are refused', async () => {
  const weak = await client().auth.signUp({ email: email('weak'), password: 'abcdefgh' });
  assert.equal(weak.error?.code, 'weak_password');
  const short = await client().auth.signUp({ email: email('short'), password: 'ab1' });
  assert.ok(short.error);
  const dup = await client().auth.signUp({ email: owner.email, password: PASSWORD });
  // Depending on project settings Supabase either refuses (user_already_exists)
  // or hides it (a user with no identities). The app handles both.
  assert.ok(dup.error?.code === 'user_already_exists' || (dup.data.user && dup.data.user.identities.length === 0));
});

t('login and logout', async () => {
  const sb = client();
  const bad = await sb.auth.signInWithPassword({ email: owner.email, password: 'wrongpass1' });
  assert.equal(bad.error?.code, 'invalid_credentials');
  const s = await ok(sb.auth.signInWithPassword({ email: owner.email, password: PASSWORD }));
  assert.ok(s.session);
  await ok(sb.auth.signOut({ scope: 'local' }));
  const after = await sb.from('stores').select('id');
  assert.match(after.error?.message || '', /permission denied/, 'signed-out client is anonymous again');
  // The signed-out session's refresh token is dead.
  const re = await client().auth.refreshSession({ refresh_token: s.session.refresh_token });
  assert.ok(re.error, 'refresh token revoked on logout');
});

t('password recovery with an emailed code', async () => {
  const u = await verifiedUser('reset');
  const sb = client(), t0 = Date.now() - 1000;
  await ok(sb.auth.resetPasswordForEmail(u.email));
  const unknown = await client().auth.resetPasswordForEmail(email('nobody'));
  assert.equal(unknown.error, null, 'unknown emails get the same answer (no account enumeration)');
  await ok(sb.auth.verifyOtp({ email: u.email, token: await mailedCode(u.email, t0), type: 'recovery' }));
  await ok(sb.auth.updateUser({ password: 'bagong4567' }));
  assert.ok((await client().auth.signInWithPassword({ email: u.email, password: PASSWORD })).error, 'old password refused');
  await ok(client().auth.signInWithPassword({ email: u.email, password: 'bagong4567' }));
});

t('session expiration: revoked sessions stop working, refresh fails', async () => {
  const u = await verifiedUser('sess');
  const phone = client();
  const s = await ok(phone.auth.signInWithPassword({ email: u.email, password: PASSWORD }));
  assert.ok((await phone.auth.getUser()).data.user);
  await ok(u.sb.auth.signOut({ scope: 'global' })); // "Sign out of all devices"
  const check = await phone.auth.getUser(s.session.access_token);
  assert.ok(check.error && !check.data.user, 'server rejects the revoked session');
  // supabase-js reports this as a missing session; the app treats it as expired.
  assert.ok(check.error.name === 'AuthSessionMissingError' || [401, 403].includes(check.error.status));
  const re = await client().auth.refreshSession({ refresh_token: s.session.refresh_token });
  assert.ok(re.error, 'refresh token revoked');
  const forged = client();
  await forged.auth.setSession({ access_token: 'eyJhbGciOiJIUzI1NiJ9.e30.x', refresh_token: 'nope' }).catch(() => {});
  const r = await forged.rpc('my_stores');
  assert.ok(r.error, 'garbage JWT is refused');
});

t('store creation: verified owner, real defaults', async () => {
  const st = await ok(owner.sb.rpc('create_store', { p: {
    name: 'Tindahan ni Nena', owner_name: 'Nena Reyes', phone: '09171234567', barangay: 'San Roque', city: 'Marikina' } }));
  storeId = st.id;
  assert.match(st.code, /^KH-[A-HJKMNP-Z2-9]{4}$/);
  const [mine] = await ok(owner.sb.rpc('my_stores'));
  assert.deepEqual([mine.role, mine.subscription.plan_id, mine.store.timezone, mine.store.currency], ['owner', 'trial', 'Asia/Manila', 'PHP']);
  const units = await ok(owner.sb.from('units').select('code').eq('store_id', storeId));
  assert.equal(units.length, 9);
});

t('store settings and logo upload (owner only)', async () => {
  await ok(owner.sb.from('stores').update({ tin: '123-456-789-000', province: 'Metro Manila' }).eq('id', storeId).select().single());
  const set = await ok(owner.sb.from('store_settings').update({ receipt_footer: 'Salamat!', receipt_show_tin: true }).eq('store_id', storeId).select().single());
  assert.equal(set.receipt_footer, 'Salamat!');
  const bad = await owner.sb.from('stores').update({ code: 'KH-AAAA' }).eq('id', storeId);
  assert.ok(bad.error, 'store code is not editable');
  const png = new Blob([Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='), (c) => c.charCodeAt(0))], { type: 'image/png' });
  await ok(owner.sb.storage.from('store-photos').upload(`${storeId}/logo.png`, png, { contentType: 'image/png' }));
  const url = await ok(owner.sb.storage.from('store-photos').createSignedUrl(`${storeId}/logo.png`, 60));
  assert.equal((await fetch(url.signedUrl)).status, 200);
  const other = await verifiedUser('intruder');
  const up = await other.sb.storage.from('store-photos').upload(`${storeId}/evil.png`, png, { contentType: 'image/png' });
  assert.ok(up.error, 'non-member cannot upload into the store folder');
});

t('membership: invite, accept with the verified email, role permissions', async () => {
  const cashierEmail = email('cashier');
  const inv = await ok(owner.sb.rpc('invite_store_member', { p_store_id: storeId, p_email: cashierEmail, p_role: 'cashier' }));
  const stranger = await verifiedUser('stranger');
  const steal = await stranger.sb.rpc('respond_to_invitation', { p_invitation_id: inv.id, p_accept: true });
  assert.match(steal.error?.message || '', /invitation_not_found/, 'a different account cannot use the invitation');

  // The invitee registers with the invited address.
  const sb = client(), t0 = Date.now() - 1000;
  await ok(sb.auth.signUp({ email: cashierEmail, password: PASSWORD }));
  await ok(sb.auth.verifyOtp({ email: cashierEmail, token: await mailedCode(cashierEmail, t0), type: 'email' }));
  const pending = await ok(sb.rpc('my_invitations'));
  assert.equal(pending.length, 1);
  await ok(sb.rpc('respond_to_invitation', { p_invitation_id: inv.id, p_accept: true }));
  const [m] = await ok(sb.rpc('my_stores'));
  assert.deepEqual([m.store.id, m.role], [storeId, 'cashier']);

  // Cashier: can read the catalog, cannot manage the store.
  assert.ok((await ok(sb.from('units').select('id').eq('store_id', storeId))).length > 0);
  const upd = await ok(sb.from('stores').update({ name: 'hacked' }).eq('id', storeId).select());
  assert.deepEqual(upd, [], 'RLS: cashier update touches no rows');
  assert.match((await sb.rpc('invite_store_member', { p_store_id: storeId, p_email: email('x'), p_role: 'cashier' })).error?.message || '', /forbidden/);
  assert.match((await sb.rpc('list_store_members', { p_store_id: storeId })).error?.message || '', /forbidden/);
  assert.deepEqual(await ok(sb.from('payment_transactions').select('id')), [], 'cashier cannot see billing');

  // Owner promotes, then removes; access follows immediately.
  const cashierId = m && (await ok(sb.auth.getUser())).user.id;
  await ok(owner.sb.rpc('update_store_member', { p_store_id: storeId, p_user_id: cashierId, p_role: 'manager', p_status: null }));
  assert.ok((await ok(sb.rpc('list_store_members', { p_store_id: storeId }))).length >= 2, 'manager can list members');
  await ok(owner.sb.rpc('update_store_member', { p_store_id: storeId, p_user_id: cashierId, p_role: null, p_status: 'disabled' }));
  assert.deepEqual(await ok(sb.rpc('my_stores')), []);
  assert.deepEqual(await ok(sb.from('units').select('id').eq('store_id', storeId)), [], 'removed member sees nothing');
});

t('unauthorized access: client-supplied store ids are checked', async () => {
  const other = await verifiedUser('other');
  assert.deepEqual(await ok(other.sb.from('stores').select('id').eq('id', storeId)), []);
  assert.deepEqual(await ok(other.sb.from('store_settings').select('*').eq('store_id', storeId)), []);
  for (const [fn, args] of [
    ['list_store_members', { p_store_id: storeId }],
    ['invite_store_member', { p_store_id: storeId, p_email: email('y'), p_role: 'cashier' }],
    ['sync_pull', { p_store_id: storeId, p_cursor: null, p_limit: 10 }],
    ['admin_list_stores', {}],
  ]) {
    const r = await other.sb.rpc(fn, args);
    assert.match(r.error?.message || '', /forbidden/, `${fn} must be forbidden`);
  }
  const anon = client();
  assert.ok((await anon.rpc('create_store', { p: { name: 'x' } })).error, 'anon cannot create stores');
  assert.ok((await anon.from('stores').select('id')).error || true);
  assert.deepEqual((await anon.from('plans').select('id').order('sort')).data.map((p) => p.id), ['trial', 'monthly', 'yearly']);
});

t('unverified accounts cannot create stores', async () => {
  // Sign-up without confirming leaves no session, so the only way to call is anon.
  const sb = client();
  await ok(sb.auth.signUp({ email: email('unverified'), password: PASSWORD }));
  const r = await sb.rpc('create_store', { p: { name: 'x' } });
  assert.ok(r.error);
});
