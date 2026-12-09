// Database constraints, foreign keys and permanent-record guards. These run as
// the superuser on purpose: the rules must hold even without RLS.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, setupStore, addProduct, rejects, uuid } from './harness.mjs';

let db, A, B, prodA;

before(async () => {
  db = await createDb();
  A = await setupStore(db);
  B = await setupStore(db, { name: 'Sari-Sari ni Mang Lito' });
  prodA = await addProduct(db, A.owner, A.store.id);
});

test('create_store seeds owner, trial, units and categories', async () => {
  const [m] = await db.sql(`select role from public.store_members where store_id = $1`, [A.store.id]);
  assert.equal(m.role, 'owner');
  const [sub] = await db.sql(`select plan_id, status, current_period_end - current_period_start as len from public.subscriptions where store_id = $1`, [A.store.id]);
  assert.equal(sub.plan_id, 'trial');
  assert.equal(sub.status, 'trialing');
  const [{ n: units }] = await db.sql(`select count(*)::int n from public.units where store_id = $1`, [A.store.id]);
  const [{ n: cats }] = await db.sql(`select count(*)::int n from public.categories where store_id = $1`, [A.store.id]);
  assert.equal(units, 9);
  assert.equal(cats, 14);
  assert.match(A.store.code, /^KH-[A-HJKMNP-Z2-9]{4}$/);
});

test('store code format and uniqueness are enforced', async () => {
  await rejects(db.sql(`update public.stores set code = 'KH-IIII' where id = $1`, [A.store.id]), /23514|check/);
  await rejects(db.sql(`update public.stores set code = $1 where id = $2`, [B.store.code, A.store.id]), /23505|unique/);
});

test('money and quantity checks', async () => {
  await rejects(
    db.sql(`insert into public.products (store_id, unit_id, name, price_centavos) values ($1, $2, 'X', -1)`, [A.store.id, A.unitId]),
    /23514|check/);
  await rejects(
    db.sql(`insert into public.stock_movements (store_id, product_id, qty_delta, reason) values ($1, $2, 0, 'adjustment')`, [A.store.id, prodA.id]),
    /23514|check/);
  await rejects(
    db.sql(`insert into public.expenses (store_id, client_txn_id, amount_centavos) values ($1, $2, 0)`, [A.store.id, uuid()]),
    /23514|check/);
});

test('sale totals must add up', async () => {
  const bad = (sub, disc, total, paid, change) => db.sql(
    `insert into public.sales (store_id, client_txn_id, subtotal_centavos, discount_centavos, total_centavos, paid_centavos, change_centavos)
     values ($1, $2, $3, $4, $5, $6, $7)`, [A.store.id, uuid(), sub, disc, total, paid, change]);
  await rejects(bad(1000, 0, 900, 900, 0), /23514|check/);      // total != subtotal - discount
  await rejects(bad(1000, 0, 1000, 1000, 50), /23514|check/);   // paid - change != total
  await rejects(bad(1000, 1100, -100, 0, 0), /23514|check/);    // discount > subtotal
});

test('composite foreign keys block cross-store references', async () => {
  // Store A product pointing at store B's unit.
  await rejects(
    db.sql(`insert into public.products (store_id, unit_id, name, price_centavos) values ($1, $2, 'Cross', 100)`, [A.store.id, B.unitId]),
    /23503|foreign key/);
  // Store B stock movement for store A's product.
  await rejects(
    db.sql(`insert into public.stock_movements (store_id, product_id, qty_delta, reason) values ($1, $2, 1, 'adjustment')`, [B.store.id, prodA.id]),
    /23503|foreign key/);
  // Unknown parent.
  await rejects(
    db.sql(`insert into public.sale_items (store_id, sale_id, line_no, product_id, name, qty, unit_price_centavos, line_total_centavos)
            values ($1, $2, 1, $3, 'x', 1, 100, 100)`, [A.store.id, uuid(), prodA.id]),
    /23503|foreign key/);
});

test('referenced rows cannot be deleted (on delete restrict)', async () => {
  await rejects(db.sql(`delete from public.units where id = $1`, [A.unitId]), /23503|foreign key/);
  await rejects(db.sql(`delete from public.stores where id = $1`, [A.store.id]), /23503|foreign key/);
});

test('duplicate client transaction ids are impossible', async () => {
  const txn = uuid();
  await db.sql(`insert into public.expenses (store_id, client_txn_id, amount_centavos) values ($1, $2, 100)`, [A.store.id, txn]);
  await rejects(
    db.sql(`insert into public.expenses (store_id, client_txn_id, amount_centavos) values ($1, $2, 200)`, [A.store.id, txn]),
    /23505|unique/);
  // The same id in another store is fine (ids are per store).
  await db.sql(`insert into public.expenses (store_id, client_txn_id, amount_centavos) values ($1, $2, 100)`, [B.store.id, txn]);
});

test('ledger rows are permanent, even for the superuser', async () => {
  const [mv] = await db.sql(`select id from public.stock_movements where product_id = $1 limit 1`, [prodA.id]);
  await rejects(db.sql(`update public.stock_movements set qty_delta = 999 where id = $1`, [mv.id]), /permanent_record/);
  await rejects(db.sql(`delete from public.stock_movements where id = $1`, [mv.id]), /permanent_record/);
});

test('expenses can only be voided, with a reason', async () => {
  const [e] = await db.sql(`insert into public.expenses (store_id, client_txn_id, amount_centavos) values ($1, $2, 500) returning id`, [A.store.id, uuid()]);
  await rejects(db.sql(`update public.expenses set amount_centavos = 1 where id = $1`, [e.id]), /permanent_record/);
  await rejects(db.sql(`update public.expenses set voided_at = now() where id = $1`, [e.id]), /23514|check/);
  await db.sql(`update public.expenses set voided_at = now(), void_reason = 'typo' where id = $1`, [e.id]);
  await rejects(db.sql(`delete from public.expenses where id = $1`, [e.id]), /permanent_record/);
});

test('id and store_id never change', async () => {
  await rejects(db.sql(`update public.products set store_id = $1 where id = $2`, [B.store.id, prodA.id]), /immutable_key/);
});

test('timestamps and sync cursor are maintained', async () => {
  const [before] = await db.sql(`select created_at, updated_at, row_xid::text x from public.products where id = $1`, [prodA.id]);
  await db.sql(`update public.products set price_centavos = 2100, created_at = now() - interval '1 year' where id = $1`, [prodA.id]);
  const [after] = await db.sql(`select created_at, updated_at, row_xid::text x from public.products where id = $1`, [prodA.id]);
  assert.deepEqual(after.created_at, before.created_at);
  assert.ok(after.updated_at >= before.updated_at);
  assert.ok(BigInt(after.x) > BigInt(before.x));
});

test('paid subscription payments cannot be rewritten', async () => {
  const admin = await db.createUser();
  await db.makePlatformAdmin(admin);
  const tx = await db.rpc(admin, 'admin_record_manual_payment', A.store.id, 'monthly', 'cash', 'OR-1001', null);
  await rejects(db.sql(`update public.payment_transactions set amount_centavos = 1 where id = $1`, [tx.id]), /permanent_record/);
  await rejects(db.sql(`update public.payment_transactions set status = 'pending' where id = $1`, [tx.id]), /invalid_transition/);
  await rejects(db.sql(`delete from public.payment_transactions where id = $1`, [tx.id]), /permanent_record/);
});
