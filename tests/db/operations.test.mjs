// Financial operations: correctness and atomicity (all-or-nothing).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, setupStore, addProduct, onHand, rejects, uuid } from './harness.mjs';

let db, S, owner, sid, coke, rice, session, juan;

const count = async (table, where = 'true', params = []) =>
  (await db.sql(`select count(*)::int n from public.${table} where store_id = $1 and ${where}`, [sid, ...params]))[0].n;
const balance = async (customerId) =>
  Number((await db.sql(`select balance_centavos b from public.credit_accounts where store_id = $1 and customer_id = $2`, [sid, customerId]))[0]?.b ?? 0);
const sell = (body) => db.rpc(owner, 'record_sale', { store_id: sid, client_txn_id: uuid(), ...body });

before(async () => {
  db = await createDb();
  S = await setupStore(db);
  owner = S.owner;
  sid = S.store.id;
  coke = await addProduct(db, owner, sid, { name: 'Coke 290ml', price_centavos: 2000, cost_centavos: 1500, opening_qty: 24 });
  rice = await addProduct(db, owner, sid, { name: 'Bigas', unit_code: 'kg', price_centavos: 5200, cost_centavos: 4500, opening_qty: 25 });
  session = await db.rpc(owner, 'open_cash_session', { store_id: sid, client_txn_id: uuid(), opening_float_centavos: 100000 });
  juan = await db.rpc(owner, 'upsert_customer', { store_id: sid, name: 'Juan dela Cruz', phone: '09171234567' });
});

test('cash sale: totals, sukli, stock, snapshot, cash drawer', async () => {
  const r = await sell({
    items: [{ product_id: coke.id, qty: 3, unit_price_centavos: 2000, unit_cost_centavos: 1 }],
    cash_tendered_centavos: 10000,
  });
  assert.equal(r.total_centavos, 6000);
  assert.equal(r.change_centavos, 4000);
  assert.equal(await onHand(db, sid, coke.id), 21);
  const [sale] = await db.sql(`select * from public.sales where id = $1`, [r.sale_id]);
  assert.equal(Number(sale.paid_centavos), 10000);
  assert.equal(Number(sale.cost_total_centavos), 4500, 'cost comes from the server, not the client');
  const [item] = await db.sql(`select name, unit_code, line_total_centavos from public.sale_items where sale_id = $1`, [r.sale_id]);
  assert.deepEqual([item.name, item.unit_code, Number(item.line_total_centavos)], ['Coke 290ml', 'pc', 6000]);
  const [mv] = await db.sql(`select amount_centavos from public.cash_movements where source_id = $1`, [r.sale_id]);
  assert.equal(Number(mv.amount_centavos), 6000, 'drawer gets the amount due, not the cash tendered');
});

test('fractional quantities only for units that allow them', async () => {
  await rejects(sell({ items: [{ product_id: coke.id, qty: 1.5 }] }), /bad_qty/);
  const r = await sell({ items: [{ product_id: rice.id, qty: 0.25 }] });
  assert.equal(r.total_centavos, 1300);
  assert.equal(await onHand(db, sid, rice.id), 24.75);
});

test('payment validation', async () => {
  await rejects(sell({ items: [{ product_id: coke.id, qty: 1 }], payments: [{ method: 'gcash', amount_centavos: 1000 }] }), /payment_mismatch/);
  await rejects(sell({ items: [{ product_id: coke.id, qty: 1 }], payments: [{ method: 'cash', amount_centavos: 2000, tendered_centavos: 1000 }] }), /insufficient_cash/);
  await rejects(sell({ items: [{ product_id: coke.id, qty: 1 }], payments: [{ method: 'bitcoin', amount_centavos: 2000 }] }), /bad_payment/);
  await rejects(sell({ items: [] }), /empty_sale/);
  await rejects(sell({ items: [{ product_id: coke.id, qty: 1 }], payments: [{ method: 'credit', amount_centavos: 2000 }] }), /customer_required/);
  await rejects(sell({ items: [{ product_id: coke.id, qty: 1, unit_price_centavos: 20.5 }] }), /bad_amount/);
});

test('a failing sale writes nothing (atomic)', async () => {
  const before = { sales: await count('sales'), moves: await count('stock_movements'), stock: await onHand(db, sid, coke.id) };
  // Second line references a product that does not exist.
  await rejects(sell({ items: [{ product_id: coke.id, qty: 2 }, { product_id: uuid(), qty: 1 }] }), /product_not_found/);
  // Utang limit exceeded after lines are priced.
  await db.sql(`insert into public.credit_accounts (store_id, customer_id, credit_limit_centavos) values ($1, $2, 3000)`, [sid, juan.id]);
  await rejects(sell({ customer_id: juan.id, items: [{ product_id: coke.id, qty: 2 }], payments: [{ method: 'credit', amount_centavos: 4000 }] }), /credit_limit_exceeded/);
  assert.equal(await count('sales'), before.sales);
  assert.equal(await count('stock_movements'), before.moves);
  assert.equal(await onHand(db, sid, coke.id), before.stock);
  assert.equal(await balance(juan.id), 0);
});

test('utang: credit sale, then payments, no overpayment', async () => {
  const r = await sell({ customer_id: juan.id, items: [{ product_id: coke.id, qty: 1 }], payments: [{ method: 'credit', amount_centavos: 2000 }] });
  assert.equal(await balance(juan.id), 2000);
  const [pay] = await db.sql(`select credit_transaction_id from public.sale_payments where sale_id = $1`, [r.sale_id]);
  assert.ok(pay.credit_transaction_id);
  await rejects(db.rpc(owner, 'record_credit_payment', { store_id: sid, client_txn_id: uuid(), customer_id: juan.id, amount_centavos: 2500 }), /overpayment/);
  const p = await db.rpc(owner, 'record_credit_payment', { store_id: sid, client_txn_id: uuid(), customer_id: juan.id, amount_centavos: 1500 });
  assert.equal(p.balance_centavos, 500);
  assert.equal(await balance(juan.id), 500);
  const [{ s }] = await db.sql(`select sum(delta_centavos)::int s from public.credit_transactions where store_id = $1`, [sid]);
  assert.equal(s, 500, 'balance equals the ledger sum');
});

test('refunds: partial, then the rest; never more than sold', async () => {
  const r = await sell({ items: [{ product_id: coke.id, qty: 3 }] });
  const [line] = await db.sql(`select id from public.sale_items where sale_id = $1`, [r.sale_id]);
  const stock = await onHand(db, sid, coke.id);

  const one = await db.rpc(owner, 'record_refund', { store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'Sira', items: [{ sale_item_id: line.id, qty: 1 }] });
  assert.equal(one.amount_centavos, 2000);
  assert.equal(await onHand(db, sid, coke.id), stock + 1);
  let [sale] = await db.sql(`select status, refunded_centavos from public.sales where id = $1`, [r.sale_id]);
  assert.equal(sale.status, 'partially_refunded');

  await rejects(db.rpc(owner, 'record_refund', { store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'x', items: [{ sale_item_id: line.id, qty: 3 }] }), /over_refund/);
  const rest = await db.rpc(owner, 'record_refund', { store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'Ayaw na' });
  assert.equal(rest.amount_centavos, 4000);
  [sale] = await db.sql(`select status, refunded_centavos from public.sales where id = $1`, [r.sale_id]);
  assert.deepEqual([sale.status, Number(sale.refunded_centavos)], ['refunded', 6000]);
  await rejects(db.rpc(owner, 'record_refund', { store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'again' }), /already_refunded/);
  await rejects(db.rpc(owner, 'record_refund', { store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: '' }), /reason_required|already_refunded/);
});

test('refunds share a sale discount fairly and add up to the total exactly', async () => {
  // 3 x ₱20 = ₱60, ₱10 off → ₱50. Refund 1 unit → 50 * 20/60 = ₱16.67.
  const r = await sell({ discount_centavos: 1000, items: [{ product_id: coke.id, qty: 3 }] });
  const [line] = await db.sql(`select id from public.sale_items where sale_id = $1`, [r.sale_id]);
  const a = await db.rpc(owner, 'record_refund', { store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'x', items: [{ sale_item_id: line.id, qty: 1 }] });
  const b = await db.rpc(owner, 'record_refund', { store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'x', items: [{ sale_item_id: line.id, qty: 1 }] });
  const c = await db.rpc(owner, 'record_refund', { store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'x' });
  assert.equal(a.amount_centavos, 1667);
  assert.equal(a.amount_centavos + b.amount_centavos + c.amount_centavos, 5000);
});

test('refund to utang lowers the balance', async () => {
  const r = await sell({ customer_id: juan.id, items: [{ product_id: coke.id, qty: 1 }], payments: [{ method: 'credit', amount_centavos: 2000 }] });
  const before = await balance(juan.id);
  await db.rpc(owner, 'record_refund', { store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'x', method: 'credit' });
  assert.equal(await balance(juan.id), before - 2000);
});

test('purchase (restock) adds stock, updates cost, pays from the drawer', async () => {
  const stock = await onHand(db, sid, coke.id);
  const r = await db.rpc(owner, 'record_purchase', {
    store_id: sid, client_txn_id: uuid(), supplier_name: 'Puregold',
    items: [{ product_id: coke.id, qty: 24, unit_cost_centavos: 1450 }],
  });
  assert.equal(r.total_centavos, 34800);
  assert.equal(await onHand(db, sid, coke.id), stock + 24);
  const [p] = await db.sql(`select cost_centavos from public.products where id = $1`, [coke.id]);
  assert.equal(Number(p.cost_centavos), 1450);
  const [mv] = await db.sql(`select amount_centavos from public.cash_movements where source_id = $1`, [r.purchase_id]);
  assert.equal(Number(mv.amount_centavos), -34800);
});

test('stock count sets the balance to what was counted', async () => {
  const r = await db.rpc(owner, 'adjust_stock', { store_id: sid, client_txn_id: uuid(), product_id: coke.id, reason: 'count', counted_qty: 10 });
  assert.equal(Number(r.on_hand), 10);
  const w = await db.rpc(owner, 'adjust_stock', { store_id: sid, client_txn_id: uuid(), product_id: coke.id, reason: 'waste', qty_delta: 2 });
  assert.equal(Number(w.on_hand), 8, 'waste always reduces stock');
  const [{ s }] = await db.sql(`select sum(qty_delta)::numeric s from public.stock_movements where product_id = $1`, [coke.id]);
  assert.equal(Number(s), 8, 'balance equals the ledger sum');
});

test('expense from the drawer, voided by the owner, money goes back', async () => {
  const e = await db.rpc(owner, 'record_expense', { store_id: sid, client_txn_id: uuid(), amount_centavos: 25000, payee: 'Meralco' });
  const v = await db.rpc(owner, 'void_expense', sid, e.expense_id, 'Wrong amount');
  assert.ok(v.voided_at);
  const moves = await db.sql(`select kind, amount_centavos from public.cash_movements where store_id = $1 and (source_id = $2 or note = 'Expense voided')`, [sid, e.expense_id]);
  assert.deepEqual(moves.map((m) => Number(m.amount_centavos)).sort((a, b) => a - b), [-25000, 25000]);
  const [{ n }] = await db.sql(`select count(*)::int n from public.audit_logs where entity_id = $1 and action = 'expense.voided'`, [e.expense_id]);
  assert.equal(n, 1);
});

test('closing the drawer computes expected cash and the difference', async () => {
  const [{ s }] = await db.sql(`select coalesce(sum(amount_centavos), 0)::bigint s from public.cash_movements where session_id = $1`, [session.id]);
  const expected = 100000 + Number(s);
  const closed = await db.rpc(owner, 'close_cash_session', { store_id: sid, session_id: session.id, counted_cash_centavos: expected - 500 });
  assert.equal(Number(closed.expected_cash_centavos), expected);
  assert.equal(Number(closed.difference_centavos), -500);
  const [{ n }] = await db.sql(`select count(*)::int n from public.audit_logs where entity_id = $1 and action = 'cash.variance'`, [session.id]);
  assert.equal(n, 1);
  // After close, sales still work and simply have no drawer.
  const r = await sell({ items: [{ product_id: coke.id, qty: 1 }] });
  const [sale] = await db.sql(`select cash_session_id from public.sales where id = $1`, [r.sale_id]);
  assert.equal(sale.cash_session_id, null);
});

test('a drawer opened offline can be closed by the id the phone gave it', async () => {
  const txn = uuid();
  const opened = await db.rpc(owner, 'open_cash_session', { store_id: sid, client_txn_id: txn, opening_float_centavos: 50000 });
  await sell({ items: [{ product_id: coke.id, qty: 1 }] });
  const closed = await db.rpc(owner, 'close_cash_session', { store_id: sid, session_txn_id: txn, counted_cash_centavos: 50000 });
  assert.equal(closed.id, opened.id);
  assert.equal(closed.status, 'closed');
  assert.ok(Number(closed.expected_cash_centavos) > 50000, 'the cash sale went into this drawer');
  await rejects(db.rpc(owner, 'close_cash_session', { store_id: sid, session_txn_id: uuid(), counted_cash_centavos: 0 }), /not_found/);
});

test('a refund can name items by line number (sale rung up offline)', async () => {
  const r = await sell({ items: [{ product_id: coke.id, qty: 3 }] });
  const ref = await db.rpc(owner, 'record_refund', {
    store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'Expired', items: [{ line_no: 1, qty: 1 }],
  });
  assert.ok(ref.amount_centavos > 0);
  const [si] = await db.sql(`select refunded_qty from public.sale_items where sale_id = $1 and line_no = 1`, [r.sale_id]);
  assert.equal(Number(si.refunded_qty), 1);
  await rejects(db.rpc(owner, 'record_refund', {
    store_id: sid, client_txn_id: uuid(), sale_id: r.sale_id, reason: 'x', items: [{ line_no: 9, qty: 1 }],
  }), /sale_item_not_found/);
});

test('timestamps from devices are bounded', async () => {
  const future = new Date(Date.now() + 3600e3).toISOString();
  const ancient = new Date(Date.now() - 90 * 864e5).toISOString();
  await rejects(sell({ occurred_at: future, items: [{ product_id: coke.id, qty: 1 }] }), /bad_timestamp/);
  await rejects(sell({ occurred_at: ancient, items: [{ product_id: coke.id, qty: 1 }] }), /bad_timestamp/);
});

test('subscription: expiry blocks writes, offline sales from before expiry still sync, payment renews', async () => {
  const X = await setupStore(db, { name: 'Expiring store' });
  const p = await addProduct(db, X.owner, X.store.id);
  // Trial ended 5 days ago (past the 3-day grace).
  await db.sql(`update public.subscriptions set current_period_start = now() - interval '19 days', current_period_end = now() - interval '5 days' where store_id = $1`, [X.store.id]);
  const sale = (at) => db.rpc(X.owner, 'record_sale', { store_id: X.store.id, client_txn_id: uuid(), occurred_at: at, items: [{ product_id: p.id, qty: 1 }] });
  await rejects(sale(new Date().toISOString()), /subscription_expired/);
  await sale(new Date(Date.now() - 6 * 864e5).toISOString());  // happened while paid, synced late: accepted

  // Checkout → webhook (service role) → plan extended.
  const tx = await db.asService(async (q) => (await q(`select to_jsonb(x) r from public.service_create_payment($1, 'monthly', 'paymongo', 'cs_test_1') x`, [X.store.id]))[0].r);
  assert.equal(tx.status, 'pending');
  const apply = (amt) => db.asService(async (q) => (await q(`select public.service_apply_payment('paymongo', 'cs_test_1', 'pay_1', 'gcash', $1, '{}') r`, [amt]))[0].r);
  const first = await apply(24900);
  const again = await apply(24900);
  assert.equal(first.status, 'paid');
  assert.equal(again.duplicate, true, 'webhook retry does not extend twice');
  const [sub] = await db.sql(`select status, plan_id, current_period_end > now() + interval '29 days' as ok, current_period_end < now() + interval '31 days' as once from public.subscriptions where store_id = $1`, [X.store.id]);
  assert.deepEqual([sub.status, sub.plan_id, sub.ok, sub.once], ['active', 'monthly', true, true]);
  await sale(new Date().toISOString());
});

test('payment with the wrong amount is not honoured', async () => {
  const Y = await setupStore(db, { name: 'Y' });
  await db.asService((q) => q(`select public.service_create_payment($1, 'yearly', 'paymongo', 'cs_test_2')`, [Y.store.id]));
  const r = await db.asService(async (q) => (await q(`select public.service_apply_payment('paymongo', 'cs_test_2', 'pay_2', 'card', 100, '{}') r`))[0].r);
  assert.equal(r.status, 'failed');
  const [sub] = await db.sql(`select plan_id from public.subscriptions where store_id = $1`, [Y.store.id]);
  assert.equal(sub.plan_id, 'trial');
});

test('upserts without optional columns use the column defaults (sort = 0)', async () => {
  const c = await db.rpc(owner, 'upsert_category', { store_id: sid, name: 'Walang sort' });
  assert.equal(c.sort, 0);
  const e = await db.rpc(owner, 'upsert_expense_category', { store_id: sid, name: 'Walang sort din' });
  assert.equal(e.sort, 0);
  const u = await db.rpc(owner, 'upsert_category', { store_id: sid, id: c.id, name: 'May pangalan na' });
  assert.equal(u.sort, 0, 'update without sort keeps it');
  const s = await db.rpc(owner, 'upsert_category', { store_id: sid, name: 'May sort', sort: 7 });
  assert.equal(s.sort, 7);
  await rejects(db.rpc(owner, 'upsert_category', { store_id: sid, sort: 1 }), /not-null|null value|23502/);
});

test('restocks link to their supplier by name: before, after, offline and on rename', async () => {
  const buy = (supplier_name, extra = {}) => db.rpc(owner, 'record_purchase', { store_id: sid, client_txn_id: uuid(), supplier_name, paid_from: 'owner_pocket', items: [{ product_id: coke.id, qty: 1, unit_cost_centavos: 1500 }], ...extra });
  const supOf = async (id) => (await db.sql(`select supplier_id from public.purchases where id = $1`, [id]))[0].supplier_id;
  const early = await buy(' puregold ');
  assert.equal(await supOf(early.purchase_id), null, 'no supplier yet');
  const pg = await db.rpc(owner, 'upsert_supplier', { store_id: sid, name: 'Puregold' });
  assert.equal(await supOf(early.purchase_id), pg.id, 'adding the supplier links the older typed restock');
  const later = await buy('PUREGOLD');
  assert.equal(await supOf(later.purchase_id), pg.id, 'a new restock typed with the name is linked');
  const ben = await buy('Mang Ben');
  const mb = await db.rpc(owner, 'upsert_supplier', { store_id: sid, name: 'Mang Ben' });
  const ben2 = await buy('Mang Ben');
  await db.rpc(owner, 'upsert_supplier', { store_id: sid, id: mb.id, name: 'Mang Ben (delivery)' });
  assert.deepEqual([await supOf(ben.purchase_id), await supOf(ben2.purchase_id)], [mb.id, mb.id], 'still linked after a rename');
  const other = await buy('Palengke', { supplier_id: mb.id });
  assert.equal(await supOf(other.purchase_id), mb.id, 'an explicit supplier_id wins');
  await rejects(db.sql(`update public.purchases set supplier_id = $1 where id = $2`, [pg.id, ben.purchase_id]), /permanent_record|cannot be edited/);
  await rejects(db.sql(`update public.purchases set total_centavos = 1 where id = $1`, [early.purchase_id]), /permanent_record|cannot be edited/);
});
