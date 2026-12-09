// Sync engine against an in-memory fake server: outbox order, overlay while
// unsynced, de-duplication, rejected ops, retry, restart mid-sync.
import 'fake-indexeddb/auto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSync, openDb, newId } from '../../src/sync.js';

const day = (ts) => new Date(ts).toISOString().slice(0, 10);

// A tiny stand-in for the database: enough of sync_push / sync_pull to test the client.
function fakeServer() {
  let xid = 1;
  const rows = []; // { table, row, xid }
  const ops = new Map(); // client_op_id -> result
  const onHand = new Map();
  const put = (table, row) => {
    const k = table === 'inventory_balances' ? row.product_id : row.id;
    const i = rows.findIndex((r) => r.table === table && (table === 'inventory_balances' ? r.row.product_id : r.row.id) === k);
    const rec = { table, row: { ...row, updated_at: new Date().toISOString() }, xid: xid++ };
    i >= 0 ? rows.splice(i, 1) : 0;
    rows.push(rec);
    return rec.row;
  };
  const unit = put('units', { id: 'u-pc', code: 'pc' });
  const S = {
    rows, pushes: 0, rejectNext: null, failNextPush: false, view: 'full',
    stock: (id) => onHand.get(id) || 0,
    count: (t) => rows.filter((r) => r.table === t).length,
    apply(type, p) {
      if (type === 'category.upsert') return put('categories', { id: p.id, name: p.name });
      if (type === 'product.create') {
        const pr = put('products', { id: p.id, name: p.name, category_id: p.category_id, unit_id: unit.id, price_centavos: p.price_centavos, cost_centavos: p.cost_centavos, low_stock_qty: p.low_stock_qty, created_at: new Date().toISOString() });
        onHand.set(p.id, Number(p.opening_qty || 0));
        put('inventory_balances', { product_id: p.id, on_hand: onHand.get(p.id) });
        return pr;
      }
      if (type === 'sale.record') {
        const total = p.items.reduce((s, i) => s + i.qty * i.unit_price_centavos, 0);
        for (const i of p.items) {
          if (!onHand.has(i.product_id)) throw Object.assign(new Error('x'), { code: 'product_not_found' });
          onHand.set(i.product_id, onHand.get(i.product_id) - i.qty);
          put('inventory_balances', { product_id: i.product_id, on_hand: onHand.get(i.product_id) });
        }
        put('sales', { id: p.id, client_txn_id: p.client_txn_id, occurred_at: p.occurred_at, total_centavos: total, paid_centavos: p.cash_tendered_centavos, change_centavos: p.cash_tendered_centavos - total });
        p.items.forEach((i, n) => put('sale_items', { id: newId(), sale_id: p.id, line_no: n + 1, product_id: i.product_id, name: i.name, qty: i.qty, unit_price_centavos: i.unit_price_centavos, unit_cost_centavos: 0 }));
        return { sale_id: p.id };
      }
      throw new Error('unsupported ' + type);
    },
    async rpc(fn, a) {
      if (fn === 'register_device') return {};
      if (fn === 'sync_push') {
        S.pushes++;
        if (S.failNextPush) { S.failNextPush = false; throw new Error('network'); }
        const results = a.p_ops.map((o) => {
          if (ops.has(o.client_op_id)) return { ...ops.get(o.client_op_id), duplicate: true };
          let r;
          if (S.rejectNext === o.type) { S.rejectNext = null; r = { client_op_id: o.client_op_id, status: 'rejected', error_code: 'forbidden' }; }
          else try { r = { client_op_id: o.client_op_id, status: 'applied', result: S.apply(o.type, o.payload) }; }
          catch (e) { r = { client_op_id: o.client_op_id, status: 'rejected', error_code: e.code }; }
          ops.set(o.client_op_id, r);
          return r;
        });
        return { results };
      }
      if (fn === 'sync_pull') {
        const after = a.p_cursor ? Number(a.p_cursor) : 0;
        const changes = rows.filter((r) => r.xid > after).sort((x, y) => x.xid - y.xid);
        const strip = (r) => { if (S.view !== 'cashier') return r; const { cost_centavos, unit_cost_centavos, cost_total_centavos, ...rest } = r; return rest; };
        return { changes: changes.map((c) => ({ table: c.table, row: strip(c.row) })), cursor: String(xid - 1), has_more: false, view: S.view };
      }
      throw new Error(fn);
    },
  };
  return S;
}

function device(server, name, online = { v: true }) {
  const db = openDb('test-' + name + '-' + newId());
  const sync = createSync({ rpc: server.rpc, db, online: () => online.v });
  return { sync, db, online };
}
const sell = (d, productId, qty, price = 2000) => {
  const id = newId();
  const ui = { id, ts: Date.now(), items: [{ pid: productId, name: 'Coke', qty, price: price / 100, cost: 0 }], total: (qty * price) / 100, cash: (qty * price) / 100, change: 0 };
  d.sync.enqueue('sale.record', { client_txn_id: newId(), id, occurred_at: new Date().toISOString(), items: [{ product_id: productId, name: 'Coke', qty, unit_price_centavos: price }], cash_tendered_centavos: qty * price }, ui);
};
const settle = (d) => d.sync.flush();

test('offline sales show at once, then sync once each', async () => {
  const S = fakeServer();
  const A = device(S, 'a');
  await A.sync.open('store-1');
  const pid = newId();
  A.sync.enqueue('product.create', { id: pid, name: 'Coke', unit_code: 'pc', price_centavos: 2000, cost_centavos: 1500, low_stock_qty: 5, opening_qty: 24 },
    { id: pid, name: 'Coke', cat: '', unit: 'pc', price: 20, cost: 15, stock: 24, low: 5 });
  await settle(A);
  assert.equal(S.stock(pid), 24);

  A.online.v = false;
  sell(A, pid, 3);
  sell(A, pid, 2);
  let b = A.sync.build(day);
  assert.equal(b.products[0].stock, 19, 'stock drops at once, offline');
  assert.equal(b.sales.length, 2);
  assert.equal(A.sync.status().pending, 2);
  await settle(A); // still offline: nothing sent
  assert.equal(S.count('sales'), 0);

  A.online.v = true;
  await settle(A);
  assert.equal(S.count('sales'), 2);
  assert.equal(S.stock(pid), 19);
  b = A.sync.build(day);
  assert.equal(b.products[0].stock, 19, 'not counted twice after the echo');
  assert.equal(b.sales.length, 2);
  assert.equal(A.sync.status().pending, 0);
  assert.equal(b.daily[day(Date.now())].t, 100);
});

test('two phones sell the same product offline: stock correct on both', async () => {
  const S = fakeServer();
  const A = device(S, 'a'), B = device(S, 'b');
  await A.sync.open('s');
  const pid = newId();
  A.sync.enqueue('product.create', { id: pid, name: 'Coke', unit_code: 'pc', price_centavos: 2000, opening_qty: 50 }, { id: pid, name: 'Coke', stock: 50, price: 20 });
  await settle(A);
  await B.sync.open('s');
  assert.equal(B.sync.build(day).products[0].stock, 50);

  A.online.v = B.online.v = false;
  for (let i = 0; i < 5; i++) sell(A, pid, 2);
  for (let i = 0; i < 4; i++) sell(B, pid, 3);
  assert.equal(A.sync.build(day).products[0].stock, 40);
  assert.equal(B.sync.build(day).products[0].stock, 38);

  A.online.v = B.online.v = true;
  await settle(A); await settle(B); await settle(A);
  assert.equal(S.stock(pid), 50 - 10 - 12);
  assert.equal(S.count('sales'), 9);
  for (const d of [A, B]) {
    const b = d.sync.build(day);
    assert.equal(b.products[0].stock, 28);
    assert.equal(b.sales.length, 9);
    assert.equal(new Set(b.sales.map((x) => x.id)).size, 9, 'no duplicate sales');
  }
});

test('app killed after the server applied a batch but before the phone recorded it', async () => {
  const S = fakeServer();
  const name = 'kill-' + newId();
  let A = { sync: createSync({ rpc: S.rpc, db: openDb(name), online: () => true }) };
  await A.sync.open('s');
  const pid = newId();
  A.sync.enqueue('product.create', { id: pid, name: 'Coke', unit_code: 'pc', price_centavos: 2000, opening_qty: 10 }, { id: pid, name: 'Coke', stock: 10, price: 20 });
  await settle(A);
  sell(A, pid, 1);
  await new Promise((r) => setTimeout(r, 20)); // outbox row written
  // The server receives and applies the op, but the reply is lost.
  const real = S.rpc;
  let applied = false;
  S.rpc = async (fn, a) => { const r = await real(fn, a); if (fn === 'sync_push') { applied = true; throw new Error('connection reset'); } return r; };
  const crashed = createSync({ rpc: (f, a) => S.rpc(f, a), db: openDb(name), online: () => true });
  A.sync.close();
  await crashed.open('s');
  await crashed.flush();
  assert.ok(applied);
  // Restart: a fresh engine on the same database resends the same op id.
  S.rpc = real;
  crashed.close();
  const restarted = createSync({ rpc: (f, a) => S.rpc(f, a), db: openDb(name), online: () => true });
  await restarted.open('s');
  await restarted.flush();
  assert.equal(S.count('sales'), 1, 'sale recorded once');
  assert.equal(S.stock(pid), 9);
  assert.equal(restarted.build(day).products[0].stock, 9);
  assert.equal(restarted.status().pending, 0);
});

test('a rejected op is reported and stops affecting the screen; later ops still go', async () => {
  const S = fakeServer();
  const A = device(S, 'rej');
  const seen = [];
  A.sync.on((e) => e.type === 'rejected' && seen.push(e.op));
  await A.sync.open('s');
  const pid = newId();
  A.sync.enqueue('product.create', { id: pid, name: 'Coke', unit_code: 'pc', price_centavos: 2000, opening_qty: 10 }, { id: pid, name: 'Coke', stock: 10, price: 20 });
  await settle(A);
  S.rejectNext = 'sale.record';
  sell(A, pid, 4);
  sell(A, pid, 1);
  await settle(A);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].error.code, 'forbidden');
  const st = A.sync.status();
  assert.equal(st.rejected.length, 1);
  assert.equal(st.pending, 0);
  assert.equal(A.sync.build(day).products[0].stock, 9, 'only the accepted sale counts');
  await A.sync.dismissRejected();
  assert.equal(A.sync.status().rejected.length, 0);
});

test('network failure keeps ops pending and retries later', async () => {
  const S = fakeServer();
  const A = device(S, 'net');
  await A.sync.open('s');
  const pid = newId();
  A.sync.enqueue('product.create', { id: pid, name: 'Coke', unit_code: 'pc', price_centavos: 2000, opening_qty: 10 }, { id: pid, name: 'Coke', stock: 10, price: 20 });
  await settle(A);
  S.failNextPush = true;
  sell(A, pid, 2);
  await settle(A);
  assert.equal(A.sync.status().pending, 1);
  assert.ok(A.sync.status().error);
  await settle(A);
  assert.equal(A.sync.status().pending, 0);
  assert.equal(S.stock(pid), 8);
});

test('categories are created once and reused by name', async () => {
  const S = fakeServer();
  const A = device(S, 'cat');
  await A.sync.open('s');
  const a = A.sync.categoryId('Drinks');
  const b = A.sync.categoryId('drinks');
  assert.equal(a, b);
  await settle(A);
  assert.equal(S.count('categories'), 1);
  assert.equal(A.sync.categoryId('DRINKS'), a);
});

test('forget() removes a store from this phone', async () => {
  const S = fakeServer();
  const A = device(S, 'forget');
  await A.sync.open('s');
  A.online.v = false;
  sell(A, newId(), 1);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(await A.sync.pendingFor(['s']), 1);
  await A.sync.forget(['s']);
  assert.equal(await A.sync.pendingFor(['s']), 0);
  assert.equal(await A.db.rows.count(), 0);
});

test('cash drawer: expected cash counts unsynced sales, payments, expenses and restocks', async () => {
  const { buildStore } = await import('../../src/sync.js');
  const t0 = Date.now();
  const txn = newId();
  const op = (type, payload, ui, i) => ({ op_id: newId(), type, payload, ui, state: 'pending', created: t0 + i });
  const outbox = [
    op('sale.record', { client_txn_id: newId(), items: [], cash_tendered_centavos: 10000 }, { total: 60, ts: t0, items: [] }, 0), // before the drawer: not counted
    op('cash_session.open', { client_txn_id: txn, opening_float_centavos: 50000 }, null, 1),
    op('sale.record', { client_txn_id: newId(), items: [], cash_tendered_centavos: 10000 }, { total: 85, ts: t0, items: [] }, 2), // cash, ₱100 tendered for ₱85
    op('sale.record', { client_txn_id: newId(), items: [], payments: [{ method: 'gcash', amount_centavos: 4000 }] }, { total: 40, ts: t0, items: [] }, 3),
    op('sale.record', { client_txn_id: newId(), items: [], customer_id: 'c1', payments: [{ method: 'credit', amount_centavos: 3000 }] }, { total: 30, ts: t0, items: [] }, 4),
    op('credit_payment.record', { client_txn_id: newId(), customer_id: 'c1', amount_centavos: 2000, method: 'cash' }, null, 5),
    op('credit_payment.record', { client_txn_id: newId(), customer_id: 'c1', amount_centavos: 1000, method: 'maya' }, null, 6),
    op('expense.record', { client_txn_id: newId(), amount_centavos: 15000, paid_from: 'cash_drawer' }, null, 7),
    op('expense.record', { client_txn_id: newId(), amount_centavos: 99900, paid_from: 'owner_pocket' }, null, 8),
    op('purchase.record', { client_txn_id: newId(), items: [], paid_from: 'cash_drawer' }, { total: 120, items: [] }, 9),
    op('cash.movement', { client_txn_id: newId(), kind: 'pay_out', amount_centavos: 5000 }, null, 10),
  ];
  const src = { rows: () => [], seen: new Proxy({}, { get: () => new Set() }), outbox, extras: {}, has: () => false };
  let d = buildStore(src, day).drawer;
  assert.ok(d.open && d.open.pending, 'drawer open on this phone before it syncs');
  // 500 + 85 + 20 − 150 − 120 − 50
  assert.equal(d.open.expected, 285);
  assert.equal(d.open.moves.length, 5);

  outbox.push(op('cash_session.close', { session_txn_id: txn, counted_cash_centavos: 28000 }, null, 11));
  d = buildStore(src, day).drawer;
  assert.equal(d.open, null, 'closed');
  assert.deepEqual([d.last.expected, d.last.counted, d.last.diff], [285, 280, -5]);
});

test('refund before the sale syncs: stock, sale, day totals, drawer and utang', async () => {
  const { buildStore } = await import('../../src/sync.js');
  const t0 = Date.now();
  const op = (type, payload, ui, i) => ({ op_id: newId(), type, payload, ui, state: 'pending', created: t0 + i });
  const saleId = newId();
  const items = [{ pid: 'p1', name: 'Coke', qty: 3, price: 20, cost: 15, line: 1 }, { pid: 'p2', name: 'Bread', qty: 1, price: 40, cost: 30, line: 2 }];
  const outbox = [
    op('cash_session.open', { client_txn_id: newId(), opening_float_centavos: 0 }, null, 0),
    op('sale.record', { id: saleId, client_txn_id: newId(), items: [], cash_tendered_centavos: 10000 }, { id: saleId, ts: t0, items, total: 100, pay: 'cash' }, 1),
    op('refund.record', { client_txn_id: newId(), sale_id: saleId, reason: 'Expired', method: 'cash', restock: true, items: [{ line_no: 1, qty: 2 }] }, { ts: t0, amount: 40 }, 2),
  ];
  const src = { rows: () => [], seen: new Proxy({}, { get: () => new Set() }), outbox, extras: {}, has: () => false };
  const b = buildStore(src, day);
  const sl = b.sales.find((x) => x.id === saleId);
  assert.equal(sl.refunded, 40);
  assert.equal(sl.items[0].rq, 2);
  assert.equal(items[0].rq, undefined, 'the queued sale itself is not changed');
  const d = b.daily[day(t0)];
  assert.deepEqual([d.t, d.p, d.n], [60, 25 - 10, 1]); // 100 − 40; profit 25 − (40 − 30 back on the shelf)
  assert.equal(b.drawer.open.expected, 60);
});

test('a change of view (cashier promoted, or demoted) downloads the store again', async () => {
  const S = fakeServer();
  const A = device(S, 'view');
  await A.sync.open('store-v');
  const pid = newId();
  A.sync.enqueue('product.create', { id: pid, name: 'Coke', unit_code: 'pc', price_centavos: 2000, cost_centavos: 1500, low_stock_qty: 5, opening_qty: 24 },
    { id: pid, name: 'Coke', cat: '', unit: 'pc', price: 20, cost: 15, stock: 24, low: 5 });
  await settle(A);
  assert.equal(A.sync.build(day).products[0].cost, 15, 'owner view has the cost');
  S.view = 'cashier';
  await settle(A);
  let b = A.sync.build(day);
  assert.equal(b.products.length, 1, 'store downloaded again');
  assert.ok(!b.products[0].cost, 'demoted to cashier: cost gone from the phone');
  assert.equal(b.products[0].stock, 24);
  const raw = await A.db.rows.toArray();
  assert.ok(raw.every((x) => !('cost_centavos' in x.r)), 'and from its storage');
  S.view = 'full';
  await settle(A);
  assert.equal(A.sync.build(day).products[0].cost, 15, 'promoted: cost back');
});
