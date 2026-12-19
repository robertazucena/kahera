// Agents and referrals: codes at sign-up, agent commissions on every paid
// payment, and the owner referral free month.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, setupStore, rejects } from './harness.mjs';

let db, admin, agent, other;
const DAY = 864e5;

before(async () => {
  db = await createDb();
  admin = await db.createUser();
  await db.makePlatformAdmin(admin);
  agent = await db.rpc(admin, 'admin_save_agent', { name: 'Juan Dela Cruz', phone: '0917 123 4567', payout_number: '09171234567' });
  other = await db.rpc(admin, 'admin_save_agent', { name: 'Maria Santos' });
});

const end = async (storeId) =>
  Date.parse((await db.sql(`select current_period_end e from public.subscriptions where store_id = $1`, [storeId]))[0].e);

async function newStore(fields = {}) {
  const owner = await db.createUser();
  const store = await db.rpc(owner, 'create_store', { name: 'Tindahan', owner_name: 'Nena', city: 'Marikina', ...fields });
  return { owner, store };
}

// Owner pays and the admin approves it (the normal GCash path).
let refNo = 1000000000000;
async function pay(s, plan) {
  const tx = await db.rpc(s.owner, 'submit_manual_payment', s.store.id, plan, String(refNo++), 'gcash');
  return db.rpc(admin, 'admin_review_manual_payment', tx.id, true, null);
}

const agentRow = async (id) => (await db.rpc(admin, 'admin_agents')).find((a) => a.id === id);
const commissions = async (storeId) =>
  (await db.sql(`select kind, amount_centavos::int amt from private.agent_commissions where store_id = $1 order by created_at`, [storeId]))
    .map((r) => `${r.kind}:${r.amt / 100}`);

test('admins create agents with an AG- code; others cannot', async () => {
  assert.match(agent.code, /^AG-[A-HJKMNP-Z2-9]{4}$/);
  assert.equal(agent.phone, '09171234567');
  const s = await newStore();
  await rejects(db.rpc(s.owner, 'admin_save_agent', { name: 'X' }), /forbidden/);
  await rejects(db.rpc(s.owner, 'admin_agents'), /forbidden/);
  await rejects(db.rpc(admin, 'admin_save_agent', { name: ' ' }), /name_required/);
});

test('agent and referral tables are closed to app users', async () => {
  const s = await newStore();
  for (const t of ['agents', 'store_referrals', 'agent_commissions', 'agent_payouts', 'agent_withdrawals']) {
    await rejects(db.as(s.owner, (q) => q(`select * from private.${t}`)), /42501|permission denied/);
  }
});

test('sign-up with a code: any spelling works, a wrong code is refused and nothing is created', async () => {
  const s = await newStore({ ref_code: ` ${agent.code.toLowerCase().replace('-', '')} `, source: 'Flyer!' });
  const [r] = await db.sql(`select agent_id, source from private.store_referrals where store_id = $1`, [s.store.id]);
  assert.equal(r.agent_id, agent.id);
  assert.equal(r.source, 'flyer');

  const owner = await db.createUser();
  await rejects(db.rpc(owner, 'create_store', { name: 'X', ref_code: 'AG-2222' }), /bad_ref_code/);
  await rejects(db.rpc(owner, 'create_store', { name: 'X', ref_code: 'hello' }), /bad_ref_code/);
  const [{ n }] = await db.sql(`select count(*)::int n from public.stores where owner_id = $1`, [owner.id]);
  assert.equal(n, 0);
  // No code: no referral row.
  const plain = await newStore();
  assert.equal((await db.sql(`select 1 from private.store_referrals where store_id = $1`, [plain.store.id])).length, 0);
});

test('an inactive agent code is refused at sign-up', async () => {
  const gone = await db.rpc(admin, 'admin_save_agent', { name: 'Gone' });
  await db.rpc(admin, 'admin_save_agent', { id: gone.id, name: 'Gone', active: false });
  const owner = await db.createUser();
  await rejects(db.rpc(owner, 'create_store', { name: 'X', ref_code: gone.code }), /bad_ref_code/);
});

test('monthly store: ₱100 first, 20% through year 2 (months 2–24), then 10%', async () => {
  const s = await newStore({ ref_code: agent.code });
  for (let i = 0; i < 26; i++) await pay(s, 'monthly');
  const c = await commissions(s.store.id);
  assert.deepEqual(c, [
    'first:100',
    ...Array(23).fill('rate20:49.8'),
    'rate10:24.9', 'rate10:24.9',
  ]);
});

test('yearly store: ₱996 first, ₱498 on the year-2 renewal, then ₱249', async () => {
  const s = await newStore({ ref_code: agent.code });
  for (let i = 0; i < 4; i++) await pay(s, 'yearly');
  assert.deepEqual(await commissions(s.store.id), ['first:996', 'rate20:498', 'rate10:249', 'rate10:249']);
});

test('switching plans counts months paid for: monthly first, then yearly', async () => {
  const s = await newStore({ ref_code: other.code });
  for (let i = 0; i < 6; i++) await pay(s, 'monthly');   // 180 days paid
  await pay(s, 'yearly');                                // starts inside the 20% stretch
  await pay(s, 'monthly');                               // 545 days paid before → still 20%
  await pay(s, 'yearly');                                // 575 days → 20%
  await pay(s, 'monthly');                               // 940 days → 10%
  assert.deepEqual(await commissions(s.store.id),
    ['first:100', ...Array(5).fill('rate20:49.8'), 'rate20:498', 'rate20:49.8', 'rate20:498', 'rate10:24.9']);
});

test('payments recorded by the admin earn commission too; rejected ones do not', async () => {
  const s = await newStore({ ref_code: other.code });
  const tx = await db.rpc(s.owner, 'submit_manual_payment', s.store.id, 'monthly', String(refNo++), 'gcash');
  await db.rpc(admin, 'admin_review_manual_payment', tx.id, false, 'not found');
  assert.deepEqual(await commissions(s.store.id), []);
  await db.rpc(admin, 'admin_record_manual_payment', s.store.id, 'monthly', 'gcash', null, null);
  assert.deepEqual(await commissions(s.store.id), ['first:100']);
});

test('admin list shows owed amounts; paying the agent clears them', async () => {
  const a = await agentRow(agent.id);
  // 3 stores (one never paid): 100 + 23×49.8 + 2×24.9 = 1295.2 and 996 + 498 + 249 + 249 = 1992.
  assert.equal(Number(a.owed_centavos), 129520 + 199200);
  assert.equal(a.stores.length, 3);
  await rejects(db.rpc((await newStore()).owner, 'admin_pay_agent', agent.id, 'x'), /forbidden/);
  const p = await db.rpc(admin, 'admin_pay_agent', agent.id, '9001234567890');
  assert.equal(Number(p.amount_centavos), 328720);
  const after = await agentRow(agent.id);
  assert.equal(Number(after.owed_centavos), 0);
  assert.equal(Number(after.earned_centavos), 328720);
  assert.equal(after.last_payout.reference, '9001234567890');
  await rejects(db.rpc(admin, 'admin_pay_agent', agent.id, null), /nothing_owed/);
});

test('agents sign in with their email, see their stores and ask to withdraw; paying closes the request', async () => {
  const user = await db.createUser('Rosa.Agent@Example.com');
  const stranger = await db.createUser();
  const unverified = await db.createUser('late.agent@example.com', 'Late', { verified: false });
  const a = await db.rpc(admin, 'admin_save_agent', { name: 'Rosa', email: ' rosa.agent@example.com ', payout_number: '09170000000' });
  await db.rpc(admin, 'admin_save_agent', { name: 'Late', email: 'late.agent@example.com' });
  await rejects(db.rpc(admin, 'admin_save_agent', { name: 'Copy', email: 'ROSA.agent@example.com' }), /email_taken/);
  await rejects(db.rpc(admin, 'admin_save_agent', { name: 'Bad', email: 'not an email' }), /bad_email/);

  assert.equal(await db.rpc(stranger, 'my_agent'), null);
  assert.equal(await db.rpc(unverified, 'my_agent'), null);
  await rejects(db.rpc(stranger, 'agent_request_withdrawal'), /not_agent/);

  let me = await db.rpc(user, 'my_agent');
  assert.equal(me.code, a.code);
  await rejects(db.rpc(user, 'agent_request_withdrawal'), /nothing_owed/);

  const m = await newStore({ ref_code: a.code });
  const y = await newStore({ ref_code: a.code });
  await newStore({ ref_code: a.code });
  await pay(m, 'monthly');
  await pay(y, 'yearly');
  me = await db.rpc(user, 'my_agent');
  assert.equal(Number(me.owed_centavos), 10000 + 99600);
  assert.deepEqual(me.stores.map((s) => s.plan_id).sort(), ['monthly', 'trial', 'yearly']);
  assert.equal(me.withdrawal, null);

  const w = await db.rpc(user, 'agent_request_withdrawal');
  assert.equal(Number(w.amount_centavos), 109600);
  await rejects(db.rpc(user, 'agent_request_withdrawal'), /withdrawal_open/);
  assert.equal(Number((await agentRow(a.id)).withdrawal.amount_centavos), 109600);

  await db.rpc(admin, 'admin_pay_agent', a.id, '9001112223334');
  me = await db.rpc(user, 'my_agent');
  assert.equal(me.withdrawal, null);
  assert.equal(Number(me.owed_centavos), 0);
  assert.equal(Number(me.paid_out_centavos), 109600);
  assert.equal(me.payouts[0].reference, '9001112223334');
  const [row] = await db.sql(`select status, payout_id from private.agent_withdrawals where id = $1`, [w.id]);
  assert.equal(row.status, 'paid');
  assert.ok(row.payout_id);
});

test('an inactive agent earns nothing on later payments', async () => {
  const a = await db.rpc(admin, 'admin_save_agent', { name: 'Short' });
  const s = await newStore({ ref_code: a.code });
  await db.rpc(admin, 'admin_save_agent', { id: a.id, name: 'Short', active: false });
  await pay(s, 'monthly');
  assert.deepEqual(await commissions(s.store.id), []);
});

test('owner referral: both stores get 30 free days on the first payment only', async () => {
  const A = await newStore();
  const B = await newStore({ ref_code: A.store.code });
  const [r] = await db.sql(`select referrer_store_id from private.store_referrals where store_id = $1`, [B.store.id]);
  assert.equal(r.referrer_store_id, A.store.id);

  let mine = await db.rpc(A.owner, 'my_referrals', A.store.id);
  assert.deepEqual([mine.code, Number(mine.joined), Number(mine.rewarded)], [A.store.code, 1, 0]);

  const aBefore = await end(A.store.id);
  const bBefore = await end(B.store.id);
  await pay(B, 'monthly');
  // B: plan extended by 30 days + 30 free days; A: 30 free days.
  assert.ok(Math.abs(await end(B.store.id) - (bBefore + 60 * DAY)) < 5000);
  assert.ok(Math.abs(await end(A.store.id) - (aBefore + 30 * DAY)) < 5000);
  mine = await db.rpc(A.owner, 'my_referrals', A.store.id);
  assert.equal(Number(mine.rewarded), 1);

  // Second payment: no more free days.
  const b2 = await end(B.store.id);
  await pay(B, 'monthly');
  assert.ok(Math.abs(await end(B.store.id) - (b2 + 30 * DAY)) < 5000);
  assert.ok(Math.abs(await end(A.store.id) - (aBefore + 30 * DAY)) < 5000);
  // No agent commission for an owner referral.
  assert.deepEqual(await commissions(B.store.id), []);
});

test('an owner cannot use their own store code; only owners see referrals', async () => {
  const A = await newStore();
  await rejects(db.rpc(A.owner, 'create_store', { name: 'Second', ref_code: A.store.code }), /own_ref_code/);
  const B = await newStore();
  await rejects(db.rpc(B.owner, 'my_referrals', A.store.id), /forbidden/);
});

test('admin can fix a forgotten code, but not after something was earned', async () => {
  const s = await newStore();
  await db.rpc(admin, 'admin_set_store_referral', s.store.id, agent.code);
  const [row] = (await db.rpc(admin, 'admin_list_stores')).filter((x) => x.store.id === s.store.id);
  assert.equal(row.referral.code, agent.code);
  assert.equal(row.referral.kind, 'agent');
  await pay(s, 'monthly');
  await rejects(db.rpc(admin, 'admin_set_store_referral', s.store.id, other.code), /already_earned/);
  await rejects(db.rpc(admin, 'admin_set_store_referral', s.store.id, 'AG-2222'), /already_earned/);
  const fresh = await newStore();
  await rejects(db.rpc(admin, 'admin_set_store_referral', fresh.store.id, 'AG-2222'), /bad_ref_code/);
});

test('anyone with a confirmed email can become an agent on the site, with a code at once', async () => {
  const user = await db.createUser('Self.Agent@Example.com');
  const form = { name: ' Ana Reyes ', payout_number: '+63 917 222 3333', city: 'Marikina' };
  await rejects(db.rpc(user, 'apply_as_agent', { ...form, name: ' ' }), /full_name_required/);
  await rejects(db.rpc(user, 'apply_as_agent', { ...form, payout_number: '12345' }), /bad_gcash/);
  await rejects(db.rpc(user, 'apply_as_agent', { ...form, city: '' }), /city_required/);
  assert.equal(await db.rpc(user, 'my_agent'), null);

  const me = await db.rpc(user, 'apply_as_agent', form);
  assert.match(me.code, /^AG-[A-HJKMNP-Z2-9]{4}$/);
  assert.deepEqual([me.name, me.payout_number, me.active, me.stores.length], ['Ana Reyes', '09172223333', true, 0]);
  // Applying again changes nothing.
  const again = await db.rpc(user, 'apply_as_agent', { ...form, name: 'Someone Else' });
  assert.deepEqual([again.id, again.name], [me.id, 'Ana Reyes']);
  const row = await agentRow(me.id);
  assert.equal(row.email, 'self.agent@example.com');
  assert.match(row.note, /Marikina/);

  // The code works like any other.
  const s = await newStore({ ref_code: me.code });
  await pay(s, 'monthly');
  assert.equal(Number((await db.rpc(user, 'my_agent')).owed_centavos), 10000);

  // Not without a confirmed email; not after being switched off.
  const late = await db.createUser('unconfirmed.agent@example.com', 'Late', { verified: false });
  await rejects(db.rpc(late, 'apply_as_agent', form), /email_not_verified/);
  await db.rpc(admin, 'admin_save_agent', { id: me.id, name: row.name, email: row.email, active: false });
  await rejects(db.rpc(user, 'apply_as_agent', form), /agent_inactive/);
});

test('an agent cannot use their own code on their own store', async () => {
  const user = await db.createUser('owner.agent@example.com');
  const me = await db.rpc(user, 'apply_as_agent', { name: 'Ben', payout_number: '09173334444', city: 'Pasig' });
  await rejects(db.rpc(user, 'create_store', { name: 'Mine', ref_code: me.code }), /own_agent_code/);
  const [{ n }] = await db.sql(`select count(*)::int n from public.stores where owner_id = $1`, [user.id]);
  assert.equal(n, 0);
  const store = await db.rpc(user, 'create_store', { name: 'Mine' });
  await rejects(db.rpc(admin, 'admin_set_store_referral', store.id, me.code), /own_agent_code/);
});
