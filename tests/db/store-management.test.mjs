// Phase 02: store creation, membership via invitations, roles, settings,
// unauthorized store access. All as real authenticated users under RLS.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, setupStore, addMember, rejects } from './harness.mjs';

let db, A, B, admin;

before(async () => {
  db = await createDb();
  A = await setupStore(db, { name: 'Store A' });
  B = await setupStore(db, { name: 'Store B' });
  admin = await db.createUser();
  await db.makePlatformAdmin(admin);
});

test('create_store: verified email required, details saved, defaults created', async () => {
  const unverified = await db.createUser(undefined, 'New', { verified: false });
  await rejects(db.rpc(unverified, 'create_store', { name: 'X' }), /email_not_verified/);
  await rejects(db.asAnon((q) => q(`select public.create_store('{"name":"x"}'::jsonb)`)), /42501|permission denied/);

  const owner = await db.createUser();
  await rejects(db.rpc(owner, 'create_store', { name: '  ' }), /name_required/);
  await rejects(db.rpc(owner, 'create_store', { name: 'Bad TIN', tin: '12345' }), /23514|check/);
  const store = await db.rpc(owner, 'create_store', {
    name: 'Tindahan ni Lito', owner_name: 'Lito Ramos', phone: '0917 123 4567', email: 'Lito@Example.com',
    address_line: '12 Rizal St.', barangay: 'Malanday', city: 'Marikina', province: 'Metro Manila', postal_code: '1805',
    business_name: 'Lito Ramos Sari-Sari Store', tin: '123-456-789-000', logo_style: 'initials',
  });
  assert.equal(store.phone, '09171234567');
  assert.equal(store.email, 'lito@example.com');
  assert.equal(store.timezone, 'Asia/Manila');
  assert.equal(store.currency, 'PHP');
  const [st] = await db.sql(`select logo_style, receipt_paper, default_unit_code from public.store_settings where store_id = $1`, [store.id]);
  assert.deepEqual([st.logo_style, st.receipt_paper, st.default_unit_code], ['initials', '58mm', 'pc']);
  await rejects(db.sql(`update public.stores set timezone = 'Asia/Tokyo' where id = $1`, [store.id]), /23514|check/);
});

test('my_stores lists only active memberships, with role, settings and plan', async () => {
  const mine = await db.rpc(A.owner, 'my_stores');
  assert.equal(mine.length, 1);
  assert.equal(mine[0].store.id, A.store.id);
  assert.equal(mine[0].role, 'owner');
  assert.equal(mine[0].subscription.plan_id, 'trial');
  assert.ok(mine[0].settings);
  const stranger = await db.createUser();
  assert.deepEqual(await db.rpc(stranger, 'my_stores'), []);
});

test('invitation: only the invited, verified email can accept', async () => {
  const cashier = await db.createUser('maria@test.kahera');
  const imposter = await db.createUser('imposter@test.kahera');
  const unverifiedTwin = await db.createUser('late@test.kahera', 'Late', { verified: false });

  const inv = await db.rpc(A.owner, 'invite_store_member', A.store.id, '  Maria@Test.Kahera ', 'cashier');
  assert.equal(inv.email, 'maria@test.kahera');
  await rejects(db.rpc(imposter, 'respond_to_invitation', inv.id, true), /invitation_not_found/);

  // The invitee sees it; others don't.
  assert.equal((await db.rpc(cashier, 'my_invitations')).length, 1);
  assert.equal((await db.rpc(imposter, 'my_invitations')).length, 0);

  const r = await db.rpc(cashier, 'respond_to_invitation', inv.id, true);
  assert.deepEqual([r.status, r.role], ['accepted', 'cashier']);
  const mine = await db.rpc(cashier, 'my_stores');
  assert.deepEqual(mine.map((x) => [x.store.id, x.role]), [[A.store.id, 'cashier']]);
  await rejects(db.rpc(cashier, 'respond_to_invitation', inv.id, true), /invitation_closed/);

  const inv2 = await db.rpc(A.owner, 'invite_store_member', A.store.id, 'late@test.kahera', 'manager');
  await rejects(db.rpc(unverifiedTwin, 'respond_to_invitation', inv2.id, true), /email_not_verified/);
});

test('invitation rules: owner only, no duplicates, re-invite refreshes, revoke, decline, expiry', async () => {
  const mgr = await db.createUser('mgr@test.kahera');
  await addMember(db, A.owner, A.store.id, mgr, 'manager');
  await rejects(db.rpc(mgr, 'invite_store_member', A.store.id, 'x@test.kahera', 'cashier'), /forbidden/);
  await rejects(db.rpc(B.owner, 'invite_store_member', A.store.id, 'x@test.kahera', 'cashier'), /forbidden/);
  await rejects(db.rpc(A.owner, 'invite_store_member', A.store.id, 'mgr@test.kahera', 'cashier'), /already_member/);
  await rejects(db.rpc(A.owner, 'invite_store_member', A.store.id, 'not-an-email', 'cashier'), /bad_email/);
  await rejects(db.rpc(A.owner, 'invite_store_member', A.store.id, 'x@test.kahera', 'owner'), /bad_role/);

  const first = await db.rpc(A.owner, 'invite_store_member', A.store.id, 'ben@test.kahera', 'cashier');
  const again = await db.rpc(A.owner, 'invite_store_member', A.store.id, 'ben@test.kahera', 'manager');
  assert.equal(again.id, first.id, 're-invite reuses the pending invitation');
  assert.equal(again.role, 'manager');

  await rejects(db.rpc(mgr, 'revoke_store_invitation', first.id), /forbidden/);
  const revoked = await db.rpc(A.owner, 'revoke_store_invitation', first.id);
  assert.equal(revoked.status, 'revoked');
  const ben = await db.createUser('ben@test.kahera');
  await rejects(db.rpc(ben, 'respond_to_invitation', first.id, true), /invitation_closed/);

  const inv = await db.rpc(A.owner, 'invite_store_member', A.store.id, 'ben@test.kahera', 'cashier');
  const declined = await db.rpc(ben, 'respond_to_invitation', inv.id, false);
  assert.equal(declined.status, 'declined');
  assert.deepEqual(await db.rpc(ben, 'my_stores'), []);

  const old = await db.rpc(A.owner, 'invite_store_member', A.store.id, 'ben@test.kahera', 'cashier');
  await db.sql(`update public.store_invitations set expires_at = now() - interval '1 minute' where id = $1`, [old.id]);
  assert.equal((await db.rpc(ben, 'my_invitations')).length, 0);
  await rejects(db.rpc(ben, 'respond_to_invitation', old.id, true), /invitation_expired/);
});

test('invitations are visible to the store owner only', async () => {
  await db.as(B.owner, async (q) => {
    const [{ n }] = await q(`select count(*)::int n from public.store_invitations where store_id = $1`, [A.store.id]);
    assert.equal(n, 0);
  });
  await db.as(A.owner, async (q) => {
    const [{ n }] = await q(`select count(*)::int n from public.store_invitations where store_id = $1`, [A.store.id]);
    assert.ok(n > 0);
  });
});

test('member list: owner and manager see names and emails; cashier and outsiders cannot', async () => {
  const list = await db.rpc(A.owner, 'list_store_members', A.store.id);
  assert.equal(list[0].role, 'owner', 'owner first');
  assert.ok(list.some((m) => m.email === 'maria@test.kahera' && m.role === 'cashier'));
  const maria = { id: list.find((m) => m.email === 'maria@test.kahera').user_id };
  await rejects(db.rpc(maria, 'list_store_members', A.store.id), /forbidden/);
  await rejects(db.rpc(B.owner, 'list_store_members', A.store.id), /forbidden/);
});

test('role changes and removal take effect immediately; the owner is locked', async () => {
  const pedro = await db.createUser('pedro@test.kahera');
  await addMember(db, A.owner, A.store.id, pedro, 'cashier');
  await db.rpc(A.owner, 'update_store_member', A.store.id, pedro.id, 'manager', null);
  assert.equal((await db.rpc(pedro, 'my_stores'))[0].role, 'manager');
  await db.rpc(A.owner, 'update_store_member', A.store.id, pedro.id, null, 'disabled');
  assert.deepEqual(await db.rpc(pedro, 'my_stores'), []);
  await rejects(db.rpc(pedro, 'update_store_member', A.store.id, pedro.id, null, 'active'), /forbidden/);
  await rejects(db.rpc(A.owner, 'update_store_member', A.store.id, A.owner.id, 'cashier', null), /owner_locked/);
});

test('members can leave; owners cannot', async () => {
  const joy = await db.createUser('joy@test.kahera');
  await addMember(db, A.owner, A.store.id, joy, 'cashier');
  await db.rpc(joy, 'leave_store', A.store.id);
  assert.deepEqual(await db.rpc(joy, 'my_stores'), []);
  await rejects(db.rpc(A.owner, 'leave_store', A.store.id), /forbidden/);
});

test('store profile and settings: owner edits, staff and other stores cannot', async () => {
  const mgr = await db.createUser('settings-mgr@test.kahera');
  await addMember(db, A.owner, A.store.id, mgr, 'manager');

  await db.as(A.owner, (q) => q(
    `update public.stores set address_line = '5 Mabini St.', business_name = 'Aling Nena Store', tin = '111-222-333' where id = $1`, [A.store.id]));
  await db.as(A.owner, (q) => q(
    `update public.store_settings set receipt_footer = 'Salamat!', receipt_paper = '80mm', default_low_stock_qty = 10 where store_id = $1`, [A.store.id]));
  const [st] = await db.sql(`select receipt_footer, receipt_paper from public.store_settings where store_id = $1`, [A.store.id]);
  assert.deepEqual([st.receipt_footer, st.receipt_paper], ['Salamat!', '80mm']);

  // Manager: RLS hides the row from UPDATE (no error, nothing changes).
  await db.as(mgr, (q) => q(`update public.store_settings set receipt_footer = 'hacked' where store_id = $1`, [A.store.id]));
  await db.as(mgr, (q) => q(`update public.stores set name = 'hacked' where id = $1`, [A.store.id]));
  await db.as(B.owner, (q) => q(`update public.store_settings set receipt_footer = 'hacked' where store_id = $1`, [A.store.id]));
  const [after] = await db.sql(`select s.name, st.receipt_footer from public.stores s join public.store_settings st on st.store_id = s.id where s.id = $1`, [A.store.id]);
  assert.notEqual(after.name, 'hacked');
  assert.equal(after.receipt_footer, 'Salamat!');

  // Protected columns stay protected.
  await rejects(db.as(A.owner, (q) => q(`update public.stores set timezone = 'Asia/Manila', code = 'KH-AAAA' where id = $1`, [A.store.id])), /42501|permission denied/);
  await rejects(db.as(A.owner, (q) => q(`update public.store_settings set store_id = $1 where store_id = $1`, [A.store.id])), /42501|permission denied/);
  await rejects(db.as(A.owner, (q) => q(`update public.store_settings set receipt_paper = 'A4' where store_id = $1`, [A.store.id])), /23514|check/);
});

test('profile: users edit only their own', async () => {
  await db.as(A.owner, (q) => q(`update public.profiles set full_name = 'Nena Cruz-Reyes', locale = 'en' where id = $1`, [A.owner.id]));
  const [p] = await db.sql(`select full_name, locale from public.profiles where id = $1`, [A.owner.id]);
  assert.deepEqual([p.full_name, p.locale], ['Nena Cruz-Reyes', 'en']);
  await db.as(B.owner, (q) => q(`update public.profiles set full_name = 'x' where id = $1`, [A.owner.id]));
  const [p2] = await db.sql(`select full_name from public.profiles where id = $1`, [A.owner.id]);
  assert.equal(p2.full_name, 'Nena Cruz-Reyes');
});

test('platform admin store list: admins only', async () => {
  const list = await db.rpc(admin, 'admin_list_stores');
  assert.ok(list.length >= 2);
  assert.ok(list.every((x) => x.owner_email && x.subscription));
  await rejects(db.rpc(A.owner, 'admin_list_stores'), /forbidden/);
});

test('sync_pull includes store settings', async () => {
  const r = await db.rpc(A.owner, 'sync_pull', A.store.id, null, 1000);
  assert.ok(r.changes.some((c) => c.table === 'store_settings'));
});
