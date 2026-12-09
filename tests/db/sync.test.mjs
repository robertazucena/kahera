// Duplicate-operation prevention and offline sync (push + pull).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, setupStore, addProduct, addMember, onHand, rejects, uuid } from './harness.mjs';

let db, S, O, owner, sid, coke, device, juan;

const count = async (table, storeId = sid) =>
  (await db.sql(`select count(*)::int n from public.${table} where store_id = $1`, [storeId]))[0].n;
const push = (ops, user = owner, dev = device) => db.rpc(user, 'sync_push', sid, dev, ops);
const op = (type, payload, id = uuid()) => ({ client_op_id: id, type, payload });

before(async () => {
  db = await createDb();
  S = await setupStore(db);
  O = await setupStore(db, { name: 'Other store' });
  owner = S.owner;
  sid = S.store.id;
  coke = await addProduct(db, owner, sid, { opening_qty: 100 });
  juan = await db.rpc(owner, 'upsert_customer', { store_id: sid, name: 'Juan' });
  device = uuid();
  await db.rpc(owner, 'register_device', sid, device, 'Counter phone', 'android', '1.0.0');
});

test('every financial operation is idempotent on client_txn_id', async () => {
  const txn = uuid();
  const sale = { store_id: sid, client_txn_id: txn, items: [{ product_id: coke.id, qty: 2 }] };
  const a = await db.rpc(owner, 'record_sale', sale);
  const b = await db.rpc(owner, 'record_sale', sale);
  assert.equal(b.sale_id, a.sale_id);
  assert.deepEqual([a.duplicate, b.duplicate], [false, true]);
  assert.equal(await onHand(db, sid, coke.id), 98, 'stock taken once');

  const refund = { store_id: sid, client_txn_id: uuid(), sale_id: a.sale_id, reason: 'x' };
  const r1 = await db.rpc(owner, 'record_refund', refund);
  const r2 = await db.rpc(owner, 'record_refund', refund);
  assert.equal(r2.refund_id, r1.refund_id);
  assert.equal(r2.duplicate, true);
  assert.equal(await onHand(db, sid, coke.id), 100, 'restocked once');

  const exp = { store_id: sid, client_txn_id: uuid(), amount_centavos: 1000 };
  assert.equal((await db.rpc(owner, 'record_expense', exp)).expense_id, (await db.rpc(owner, 'record_expense', exp)).expense_id);

  const pur = { store_id: sid, client_txn_id: uuid(), items: [{ product_id: coke.id, qty: 10, unit_cost_centavos: 1000 }] };
  await db.rpc(owner, 'record_purchase', pur);
  await db.rpc(owner, 'record_purchase', pur);
  assert.equal(await onHand(db, sid, coke.id), 110, 'purchased once');

  const adj = { store_id: sid, client_txn_id: uuid(), product_id: coke.id, qty_delta: -5 };
  await db.rpc(owner, 'adjust_stock', adj);
  await db.rpc(owner, 'adjust_stock', adj);
  assert.equal(await onHand(db, sid, coke.id), 105, 'adjusted once');

  await db.rpc(owner, 'record_sale', { store_id: sid, client_txn_id: uuid(), customer_id: juan.id,
    items: [{ product_id: coke.id, qty: 1 }], payments: [{ method: 'credit', amount_centavos: 2000 }] });
  const pay = { store_id: sid, client_txn_id: uuid(), customer_id: juan.id, amount_centavos: 500 };
  await db.rpc(owner, 'record_credit_payment', pay);
  const again = await db.rpc(owner, 'record_credit_payment', pay);
  assert.equal(again.duplicate, true);
  assert.equal(again.balance_centavos, 1500, 'paid once');

  const pid = uuid();
  const prod = { store_id: sid, id: pid, name: 'Skyflakes', price_centavos: 900, opening_qty: 10 };
  await db.rpc(owner, 'create_product', prod);
  await db.rpc(owner, 'create_product', prod);
  assert.equal(await onHand(db, sid, pid), 10, 'opening stock once');
});

test('a product id from another store cannot be hijacked', async () => {
  const theirs = await addProduct(db, O.owner, O.store.id);
  await rejects(db.rpc(owner, 'create_product', { store_id: sid, id: theirs.id, name: 'X', price_centavos: 1 }), /id_conflict/);
  await rejects(db.rpc(owner, 'upsert_customer', { store_id: sid, id: (await db.rpc(O.owner, 'upsert_customer', { store_id: O.store.id, name: 'Z' })).id, name: 'mine' }), /id_conflict/);
});

test('sync_push applies, rejects and de-duplicates per operation', async () => {
  const saleOp = op('sale.record', { client_txn_id: uuid(), items: [{ product_id: coke.id, qty: 1 }] });
  const badOp = op('sale.record', { client_txn_id: uuid(), items: [{ product_id: uuid(), qty: 1 }] });
  const custOp = op('customer.upsert', { id: uuid(), name: 'Maria' });
  const unknownOp = op('teleport', {});
  const stock = await onHand(db, sid, coke.id);
  const sales = await count('sales');

  const first = await push([saleOp, badOp, custOp, unknownOp, saleOp]);
  assert.deepEqual(first.results.map((r) => r.status), ['applied', 'rejected', 'applied', 'rejected', 'applied']);
  assert.equal(first.results[1].error_code, 'product_not_found');
  assert.equal(first.results[3].error_code, 'unknown_op');
  assert.equal(first.results[4].duplicate, true, 'same op twice in one batch applies once');
  assert.equal(await count('sales'), sales + 1, 'bad op did not undo the good one');
  assert.equal(await onHand(db, sid, coke.id), stock - 1);

  // The phone never got the response and sends the whole batch again.
  const replay = await push([saleOp, badOp, custOp, unknownOp]);
  assert.ok(replay.results.every((r) => r.duplicate));
  assert.deepEqual(replay.results.map((r) => r.status), ['applied', 'rejected', 'applied', 'rejected']);
  assert.equal(await count('sales'), sales + 1);
  assert.equal(await onHand(db, sid, coke.id), stock - 1);
});

test('sync_push forces store_id from the call, not the payload', async () => {
  const theirProduct = await addProduct(db, O.owner, O.store.id);
  const r = await push([op('sale.record', { store_id: O.store.id, client_txn_id: uuid(), items: [{ product_id: theirProduct.id, qty: 1 }] })]);
  assert.equal(r.results[0].status, 'rejected');
  assert.equal(await count('sales', O.store.id), 0, 'nothing written to the other store');
});

test('sync_push: transient failures say retry and are not recorded', async () => {
  await db.sql(`update public.subscriptions set current_period_end = now() - interval '20 days', current_period_start = now() - interval '40 days' where store_id = $1`, [sid]);
  const late = op('sale.record', { client_txn_id: uuid(), items: [{ product_id: coke.id, qty: 1 }] });
  const r = await push([late]);
  assert.equal(r.results[0].status, 'retry');
  assert.equal(r.results[0].error_code, 'subscription_expired');
  const [{ n }] = await db.sql(`select count(*)::int n from public.sync_operations where client_op_id = $1`, [late.client_op_id]);
  assert.equal(n, 0);
  // Renewed → the same op now applies.
  await db.sql(`update public.subscriptions set current_period_end = now() + interval '30 days' where store_id = $1`, [sid]);
  const ok = await push([late]);
  assert.equal(ok.results[0].status, 'applied');
});

test('sync_push requires a registered, non-revoked device of this store', async () => {
  await rejects(push([], owner, uuid()), /device_not_registered/);
  await rejects(db.rpc(O.owner, 'register_device', O.store.id, device, 'stolen id'), /id_conflict/);
  const dev2 = uuid();
  await db.rpc(owner, 'register_device', sid, dev2, 'Old phone');
  await db.rpc(owner, 'revoke_device', sid, dev2);
  await rejects(push([], owner, dev2), /device_not_registered/);
  await rejects(db.rpc(owner, 'register_device', sid, dev2, 'again'), /device_revoked/);
});

async function pullAll(user, cursor = null, limit = 1000) {
  const rows = [];
  let pages = 0;
  for (;;) {
    const r = await db.rpc(user, 'sync_pull', sid, cursor, limit);
    rows.push(...r.changes);
    cursor = r.cursor;
    pages++;
    if (!r.has_more) break;
    assert.ok(pages < 500, 'pagination does not terminate');
  }
  return { rows, cursor, pages };
}

test('sync_pull: full pull, small pages give the same rows exactly once', async () => {
  const big = await pullAll(owner);
  const small = await pullAll(owner, null, 7);
  assert.ok(small.pages > 3);
  const keys = (rs) => rs.map((c) => `${c.table}:${c.row.id ?? c.row.product_id}`).sort();
  assert.deepEqual(keys(small.rows), keys(big.rows));
  assert.equal(new Set(keys(small.rows)).size, small.rows.length, 'no duplicates across pages');
  assert.ok(big.rows.every((c) => c.table === 'stores' ? c.row.id === sid : c.row.store_id === sid), 'only this store');
  for (const t of ['stores', 'products', 'sales', 'sale_items', 'inventory_balances', 'customers', 'subscriptions']) {
    assert.ok(big.rows.some((c) => c.table === t), `pull includes ${t}`);
  }
});

test('sync_pull: incremental pull returns only what changed', async () => {
  const { cursor } = await pullAll(owner);
  const nothing = await db.rpc(owner, 'sync_pull', sid, cursor, 100);
  assert.equal(nothing.changes.length, 0);
  const r = await db.rpc(owner, 'record_sale', { store_id: sid, client_txn_id: uuid(), items: [{ product_id: coke.id, qty: 1 }] });
  await db.rpc(owner, 'update_product', { store_id: sid, id: coke.id, price_centavos: 2200 });
  const delta = await db.rpc(owner, 'sync_pull', sid, cursor, 100);
  const tables = new Set(delta.changes.map((c) => c.table));
  for (const t of ['sales', 'sale_items', 'sale_payments', 'stock_movements', 'inventory_balances', 'products']) {
    assert.ok(tables.has(t), `delta missing ${t}`);
  }
  assert.ok(delta.changes.some((c) => c.table === 'sales' && c.row.id === r.sale_id));
  assert.ok(!delta.changes.some((c) => c.table === 'customers'), 'unchanged rows are not re-sent');
  await db.rpc(owner, 'sync_ack', sid, device, delta.cursor);
  const [cp] = await db.sql(`select cursor from public.sync_checkpoints where device_id = $1`, [device]);
  assert.equal(cp.cursor, delta.cursor);
});

test('sync_pull respects roles: a cashier never receives expenses', async () => {
  const cashier = await db.createUser('cashier-sync@test.kahera');
  await addMember(db, owner, sid, cashier, 'cashier');
  const { rows } = await pullAll(cashier);
  assert.ok(rows.some((c) => c.table === 'products'));
  assert.ok(!rows.some((c) => c.table === 'expenses'));
  const ownerRows = (await pullAll(owner)).rows;
  assert.ok(ownerRows.some((c) => c.table === 'expenses'));
});

test('sync_pull leaves costs out for cashiers, and says which view it is', async () => {
  const cashier = await db.createUser('cashier-cost@test.kahera');
  await addMember(db, owner, sid, cashier, 'cashier');
  await db.rpc(owner, 'record_sale', { store_id: sid, client_txn_id: uuid(), items: [{ product_id: coke.id, qty: 1 }] });
  await db.rpc(owner, 'record_purchase', { store_id: sid, client_txn_id: uuid(), items: [{ product_id: coke.id, qty: 5, unit_cost_centavos: 1400 }] });
  const costKeys = (rows) => rows.filter((c) => ['cost_centavos', 'unit_cost_centavos', 'cost_total_centavos'].some((k) => k in c.row) || (c.table === 'purchases' && 'total_centavos' in c.row));
  const first = await db.rpc(cashier, 'sync_pull', sid, null, 1000);
  assert.equal(first.view, 'cashier');
  const c = await pullAll(cashier);
  assert.ok(c.rows.some((x) => x.table === 'products') && c.rows.some((x) => x.table === 'sale_items'));
  assert.deepEqual(costKeys(c.rows).map((x) => x.table), [], 'no costs on a cashier phone');
  assert.ok(c.rows.find((x) => x.table === 'sales').row.total_centavos != null, 'sale totals still there');
  const o = await db.rpc(owner, 'sync_pull', sid, null, 1000);
  assert.equal(o.view, 'full');
  const ownerTables = new Set(costKeys((await pullAll(owner)).rows).map((x) => x.table));
  for (const t of ['products', 'sales', 'sale_items', 'purchases', 'purchase_items']) assert.ok(ownerTables.has(t), `owner gets costs in ${t}`);
});

test('sync_pull rejects a malformed cursor', async () => {
  await rejects(db.rpc(owner, 'sync_pull', sid, 'garbage:x', 10), /22P02|invalid input/);
});
