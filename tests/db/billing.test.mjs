// Manual GCash billing: owner submits a reference number, a platform admin
// approves (plan extended) or rejects (with a reason).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, setupStore, addMember, rejects } from './harness.mjs';

let db, A, B, admin, cashier;
const DAY = 864e5;

before(async () => {
  db = await createDb();
  A = await setupStore(db, { name: 'Store A' });
  B = await setupStore(db, { name: 'Store B' });
  admin = await db.createUser();
  await db.makePlatformAdmin(admin);
  cashier = await db.createUser();
  await addMember(db, A.owner, A.store.id, cashier, 'cashier');
});

const end = async (storeId) =>
  Date.parse((await db.sql(`select current_period_end e from public.subscriptions where store_id = $1`, [storeId]))[0].e);

test('only the owner can submit, with a paid plan and a real reference number', async () => {
  await rejects(db.rpc(cashier, 'submit_manual_payment', A.store.id, 'monthly', '1234567890123'), /forbidden/);
  await rejects(db.rpc(B.owner, 'submit_manual_payment', A.store.id, 'monthly', '1234567890123'), /forbidden/);
  await rejects(db.rpc(A.owner, 'submit_manual_payment', A.store.id, 'trial', '1234567890123'), /bad_plan/);
  await rejects(db.rpc(A.owner, 'submit_manual_payment', A.store.id, 'monthly', 'abc'), /bad_reference/);
  await rejects(db.rpc(A.owner, 'submit_manual_payment', A.store.id, 'monthly', '12345'), /bad_reference/);
});

test('submit → pending; one at a time; the owner sees it in my_stores', async () => {
  const tx = await db.rpc(A.owner, 'submit_manual_payment', A.store.id, 'monthly', ' 1001 234 567 890 ');
  assert.equal(tx.status, 'pending');
  assert.equal(tx.provider_payment_id, '1001234567890');
  assert.equal(Number(tx.amount_centavos), 24900);
  assert.equal(tx.method, 'gcash');
  await rejects(db.rpc(A.owner, 'submit_manual_payment', A.store.id, 'yearly', '1001234567891'), /payment_pending/);

  const [mine] = await db.rpc(A.owner, 'my_stores');
  assert.equal(mine.payment_request.status, 'pending');
  assert.equal(mine.payment_request.reference, '1001234567890');
  // Cashiers don't see billing.
  const [theirs] = await db.rpc(cashier, 'my_stores');
  assert.equal(theirs.payment_request, null);
  assert.deepEqual(theirs.payments, []);
});

test('the same reference number cannot be used by another store', async () => {
  await rejects(db.rpc(B.owner, 'submit_manual_payment', B.store.id, 'monthly', '1001234567890'), /reference_used/);
});

test('only platform admins list and review', async () => {
  await rejects(db.rpc(A.owner, 'admin_pending_payments'), /forbidden/);
  const [tx] = await db.rpc(admin, 'admin_pending_payments');
  await rejects(db.rpc(A.owner, 'admin_review_manual_payment', tx.id, true, null), /forbidden/);
});

test('reject needs a reason; the number can then be sent again', async () => {
  const [p] = await db.rpc(admin, 'admin_pending_payments');
  assert.equal(p.store_name, 'Store A');
  assert.equal(p.reference, '1001234567890');
  await rejects(db.rpc(admin, 'admin_review_manual_payment', p.id, false, '  '), /reason_required/);
  const before = await end(A.store.id);
  const r = await db.rpc(admin, 'admin_review_manual_payment', p.id, false, 'No payment with this number yet');
  assert.equal(r.status, 'failed');
  assert.equal(await end(A.store.id), before, 'rejecting does not extend');
  await rejects(db.rpc(admin, 'admin_review_manual_payment', p.id, true, null), /already_reviewed/);
  await rejects(db.sql(`update public.payment_transactions set status = 'pending' where id = $1`, [p.id]), /invalid_transition/);

  const [mine] = await db.rpc(A.owner, 'my_stores');
  assert.equal(mine.payment_request.status, 'failed');
  assert.equal(mine.payment_request.note, 'No payment with this number yet');
  assert.deepEqual(await db.rpc(admin, 'admin_pending_payments'), []);
});

test('approve extends the plan from the current end date', async () => {
  const tx = await db.rpc(A.owner, 'submit_manual_payment', A.store.id, 'monthly', '1001234567890');
  const before = await end(A.store.id);
  const ok = await db.rpc(admin, 'admin_review_manual_payment', tx.id, true, null);
  assert.equal(ok.status, 'paid');
  assert.ok(ok.paid_at && ok.period_start && ok.period_end);
  assert.equal(await end(A.store.id), before + 30 * DAY);
  const [mine] = await db.rpc(A.owner, 'my_stores');
  assert.equal(mine.subscription.plan_id, 'monthly');
  assert.equal(mine.subscription.status, 'active');
  assert.equal(mine.payment_request.status, 'paid');
  assert.equal(mine.payments.length, 1);
  // Now used for good.
  await rejects(db.rpc(B.owner, 'submit_manual_payment', B.store.id, 'monthly', '1001234567890'), /reference_used/);
});

test('an expired store can still submit', async () => {
  await db.sql(`update public.subscriptions set current_period_start = now() - interval '60 days',
                current_period_end = now() - interval '30 days' where store_id = $1`, [B.store.id]);
  const tx = await db.rpc(B.owner, 'submit_manual_payment', B.store.id, 'yearly', '2002234567890');
  await db.rpc(admin, 'admin_review_manual_payment', tx.id, true, null);
  const e = await end(B.store.id);
  assert.ok(Math.abs(e - (Date.now() + 365 * DAY)) < 60e3, 'starts from today when already expired');
});

test('admin-recorded payments do not show as a request', async () => {
  const C = await setupStore(db, { name: 'Store C' });
  await db.rpc(admin, 'admin_record_manual_payment', C.store.id, 'monthly', 'cash', null, null);
  const [mine] = await db.rpc(C.owner, 'my_stores');
  assert.equal(mine.payment_request, null);
  assert.equal(mine.payments.length, 1);
});

test('plan payments: GCash or BPI; Maya is no longer offered', async () => {
  const C = await setupStore(db, { name: 'Store C' });
  await rejects(db.rpc(C.owner, 'submit_manual_payment', C.store.id, 'monthly', 'MAYA123456', 'maya'), /bad_method/);
  await rejects(db.rpc(C.owner, 'submit_manual_payment', C.store.id, 'monthly', 'ABCDEFGH', 'bpi'), /bad_reference/);
  const tx = await db.rpc(C.owner, 'submit_manual_payment', C.store.id, 'monthly', ' bpi-2024 1234 56 ', 'bpi');
  assert.equal(tx.method, 'bpi');
  assert.equal(tx.provider_payment_id, 'BPI2024123456');
  const [p] = (await db.rpc(admin, 'admin_pending_payments')).filter((x) => x.id === tx.id);
  assert.equal(p.method, 'bpi');
});
