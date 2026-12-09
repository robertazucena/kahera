// Store isolation, RLS policies and authorization. Everything here runs as a
// real `authenticated` / `anon` role with JWT claims, the way PostgREST does.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, setupStore, addProduct, addMember, rejects, uuid } from './harness.mjs';

let db, A, B, prodA, prodB, saleB, cashier, manager, stranger, admin;

const STORE_TABLES = [
  'store_members', 'units', 'categories', 'products', 'inventory_balances', 'stock_movements',
  'customers', 'credit_accounts', 'credit_transactions', 'credit_payments',
  'sales', 'sale_items', 'sale_payments', 'refunds', 'refund_items',
  'suppliers', 'purchases', 'purchase_items', 'expense_categories', 'expenses',
  'cash_sessions', 'cash_movements', 'subscriptions', 'payment_transactions',
  'devices', 'sync_operations', 'sync_checkpoints', 'audit_logs', 'support_cases',
  'store_settings', 'store_invitations',
];

before(async () => {
  db = await createDb();
  A = await setupStore(db);
  B = await setupStore(db, { name: 'Store B' });
  prodA = await addProduct(db, A.owner, A.store.id);
  prodB = await addProduct(db, B.owner, B.store.id);

  // Fill store B with at least one row in every table.
  const o = B.owner, s = B.store.id, device = uuid();
  await db.rpc(o, 'register_device', s, device, 'Phone', 'android', '1.0.0');
  const session = await db.rpc(o, 'open_cash_session', { store_id: s, client_txn_id: uuid(), opening_float_centavos: 50000 });
  const cust = await db.rpc(o, 'upsert_customer', { store_id: s, name: 'Juan' });
  await db.rpc(o, 'upsert_supplier', { store_id: s, name: 'Puregold' });
  saleB = await db.rpc(o, 'record_sale', {
    store_id: s, client_txn_id: uuid(), customer_id: cust.id,
    items: [{ product_id: prodB.id, qty: 2, unit_price_centavos: 2000 }],
    payments: [{ method: 'cash', amount_centavos: 2000, tendered_centavos: 5000 }, { method: 'credit', amount_centavos: 2000 }],
  });
  await db.rpc(o, 'record_refund', { store_id: s, client_txn_id: uuid(), sale_id: saleB.sale_id, reason: 'expired',
    items: [{ sale_item_id: (await db.sql(`select id from public.sale_items where sale_id = $1`, [saleB.sale_id]))[0].id, qty: 1 }] });
  await db.rpc(o, 'record_credit_payment', { store_id: s, client_txn_id: uuid(), customer_id: cust.id, amount_centavos: 500 });
  await db.rpc(o, 'record_expense', { store_id: s, client_txn_id: uuid(), amount_centavos: 3000, note: 'Kuryente' });
  await db.rpc(o, 'record_purchase', { store_id: s, client_txn_id: uuid(), supplier_name: 'Puregold',
    items: [{ product_id: prodB.id, qty: 12, unit_cost_centavos: 1400 }] });
  await db.rpc(o, 'sync_push', s, device, [{ client_op_id: uuid(), type: 'expense.record', payload: { client_txn_id: uuid(), amount_centavos: 100 } }]);
  await db.rpc(o, 'sync_ack', s, device, '1:');
  await db.as(o, (q) => q(`insert into public.support_cases (store_id, subject, body) values ($1, 'Help', 'Printer')`, [s]));
  await db.rpc(o, 'invite_store_member', s, 'someone@test.kahera', 'cashier');
  admin = await db.createUser();
  await db.makePlatformAdmin(admin);
  await db.rpc(admin, 'admin_record_manual_payment', s, 'monthly', 'gcash', 'GC-1', null);
  void session;

  // Store A staff.
  cashier = await db.createUser('cashier@test.kahera');
  manager = await db.createUser('manager@test.kahera');
  stranger = await db.createUser();
  await addMember(db, A.owner, A.store.id, cashier, 'cashier');
  await addMember(db, A.owner, A.store.id, manager, 'manager');
});

test('store B has data in every store-scoped table (fixture sanity)', async () => {
  for (const t of STORE_TABLES) {
    const [{ n }] = await db.sql(`select count(*)::int n from public.${t} where store_id = $1`, [B.store.id]);
    assert.ok(n > 0, `fixture missing rows in ${t}`);
  }
});

test('store isolation: owner of A sees zero rows of B in every table', async () => {
  await db.as(A.owner, async (q) => {
    for (const t of STORE_TABLES) {
      const [{ n }] = await q(`select count(*)::int n from public.${t} where store_id = $1`, [B.store.id]);
      assert.equal(n, 0, `leak in ${t}`);
    }
    const [{ n }] = await q(`select count(*)::int n from public.stores where id = $1`, [B.store.id]);
    assert.equal(n, 0, 'leak in stores');
  });
});

test('store isolation: a user with no store sees nothing', async () => {
  await db.as(stranger, async (q) => {
    for (const t of [...STORE_TABLES, 'stores']) {
      const [{ n }] = await q(`select count(*)::int n from public.${t}`);
      assert.equal(n, 0, `stranger can read ${t}`);
    }
  });
});

test('anon can read plans only', async () => {
  await db.asAnon(async (q) => {
    const plans = await q(`select id from public.plans order by sort`);
    assert.deepEqual(plans.map((p) => p.id), ['trial', 'monthly', 'yearly']);
  });
  for (const t of ['stores', 'products', 'sales', 'profiles']) {
    await rejects(db.asAnon((q) => q(`select * from public.${t}`)), /42501|permission denied/);
  }
  await rejects(db.asAnon((q) => q(`select public.create_store('{"name":"x"}'::jsonb)`)), /42501|permission denied/);
});

test('cross-store writes are rejected by the database', async () => {
  // RLS insert check.
  await rejects(
    db.as(A.owner, (q) => q(`insert into public.products (store_id, unit_id, name, price_centavos) values ($1, $2, 'Sneaky', 1)`, [B.store.id, B.unitId])),
    /42501|row-level security/);
  // RLS update filter: no rows touched.
  await db.as(A.owner, (q) => q(`update public.products set price_centavos = 1 where id = $1`, [prodB.id]));
  const [p] = await db.sql(`select price_centavos from public.products where id = $1`, [prodB.id]);
  assert.notEqual(Number(p.price_centavos), 1);
  // RPCs check membership.
  await rejects(db.rpc(A.owner, 'record_sale', { store_id: B.store.id, client_txn_id: uuid(), items: [{ product_id: prodB.id, qty: 1 }] }), /forbidden/);
  await rejects(db.rpc(A.owner, 'sync_pull', B.store.id, null, 100), /forbidden/);
  await rejects(db.rpc(A.owner, 'invite_store_member', B.store.id, 'cashier@test.kahera', 'cashier'), /forbidden/);
});

test('financial tables cannot be written directly, only through operations', async () => {
  const s = A.store.id;
  await rejects(db.as(A.owner, (q) => q(
    `insert into public.sales (store_id, client_txn_id, subtotal_centavos, total_centavos, paid_centavos) values ($1, $2, 0, 0, 0)`, [s, uuid()])),
    /42501|permission denied/);
  await rejects(db.as(A.owner, (q) => q(
    `insert into public.stock_movements (store_id, product_id, qty_delta, reason) values ($1, $2, 100, 'adjustment')`, [s, prodA.id])),
    /42501|permission denied/);
  await rejects(db.as(A.owner, (q) => q(`update public.inventory_balances set on_hand = 999`)), /42501|permission denied/);
  await rejects(db.as(A.owner, (q) => q(`update public.subscriptions set current_period_end = now() + interval '10 years'`)), /42501|permission denied/);
  await rejects(db.as(A.owner, (q) => q(`delete from public.products where id = $1`, [prodA.id])), /42501|permission denied/);
});

test('owners cannot change protected store columns', async () => {
  await rejects(db.as(A.owner, (q) => q(`update public.stores set status = 'active', owner_id = $2 where id = $1`, [A.store.id, A.owner.id])),
    /42501|permission denied/);
  await db.as(A.owner, (q) => q(`update public.stores set name = 'Bagong Pangalan' where id = $1`, [A.store.id]));
  const [s] = await db.sql(`select name from public.stores where id = $1`, [A.store.id]);
  assert.equal(s.name, 'Bagong Pangalan');
});

test('cashier: can sell, cannot do admin work', async () => {
  const s = A.store.id;
  const sale = await db.rpc(cashier, 'record_sale', { store_id: s, client_txn_id: uuid(), items: [{ product_id: prodA.id, qty: 1 }] });
  assert.equal(sale.duplicate, false);
  await rejects(db.rpc(cashier, 'update_product', { store_id: s, id: prodA.id, price_centavos: 1 }), /forbidden/);
  await rejects(db.rpc(cashier, 'record_refund', { store_id: s, client_txn_id: uuid(), sale_id: sale.sale_id, reason: 'x' }), /forbidden/);
  await rejects(db.rpc(cashier, 'record_expense', { store_id: s, client_txn_id: uuid(), amount_centavos: 100 }), /forbidden/);
  await rejects(db.rpc(cashier, 'adjust_stock', { store_id: s, client_txn_id: uuid(), product_id: prodA.id, qty_delta: 5 }), /forbidden/);
  await rejects(db.rpc(cashier, 'invite_store_member', s, 'x@test.kahera', 'cashier'), /forbidden/);
  await rejects(
    db.as(cashier, (q) => q(`insert into public.products (store_id, unit_id, name, price_centavos) values ($1, $2, 'C', 1)`, [s, A.unitId])),
    /42501|row-level security/);
  await db.as(cashier, async (q) => {
    for (const t of ['expenses', 'payment_transactions', 'audit_logs', 'sync_operations']) {
      const [{ n }] = await q(`select count(*)::int n from public.${t}`);
      assert.equal(n, 0, `cashier can read ${t}`);
    }
    const [{ n }] = await q(`select count(*)::int n from public.products where store_id = $1`, [s]);
    assert.ok(n > 0, 'cashier should read products');
  });
});

test('manager: manages catalog and expenses, not members or voids', async () => {
  const s = A.store.id;
  await db.rpc(manager, 'update_product', { store_id: s, id: prodA.id, price_centavos: 2500 });
  const exp = await db.rpc(manager, 'record_expense', { store_id: s, client_txn_id: uuid(), amount_centavos: 1000 });
  await rejects(db.rpc(manager, 'void_expense', s, exp.expense_id, 'mistake'), /forbidden/);
  await rejects(db.rpc(manager, 'invite_store_member', s, 'x@test.kahera', 'cashier'), /forbidden/);
  await db.as(manager, async (q) => {
    const [{ n }] = await q(`select count(*)::int n from public.payment_transactions`);
    assert.equal(n, 0, 'manager can read billing');
  });
});

test('disabled members lose access immediately', async () => {
  const temp = await db.createUser('temp@test.kahera');
  await addMember(db, A.owner, A.store.id, temp, 'cashier');
  await db.rpc(A.owner, 'update_store_member', A.store.id, temp.id, null, 'disabled');
  await db.as(temp, async (q) => {
    const [{ n }] = await q(`select count(*)::int n from public.products`);
    assert.equal(n, 0);
  });
  await rejects(db.rpc(temp, 'record_sale', { store_id: A.store.id, client_txn_id: uuid(), items: [{ product_id: prodA.id, qty: 1 }] }), /forbidden/);
  await rejects(db.rpc(A.owner, 'update_store_member', A.store.id, A.owner.id, 'cashier', null), /owner_locked/);
});

test('profiles: yourself and co-workers only', async () => {
  await db.as(cashier, async (q) => {
    // Co-workers stay visible after being disabled: their names label past sales.
    const ids = (await q(`select id from public.profiles`)).map((r) => r.id);
    for (const u of [A.owner, cashier, manager]) assert.ok(ids.includes(u.id));
    for (const u of [B.owner, stranger, admin]) assert.ok(!ids.includes(u.id), 'unrelated profile visible');
  });
  await db.as(cashier, (q) => q(`update public.profiles set full_name = 'Hacked' where id = $1`, [A.owner.id]));
  const [p] = await db.sql(`select full_name from public.profiles where id = $1`, [A.owner.id]);
  assert.notEqual(p.full_name, 'Hacked');
});

test('platform admin: reads all stores, writes only through admin operations', async () => {
  await db.as(admin, async (q) => {
    const [{ n }] = await q(`select count(*)::int n from public.sales where store_id = $1`, [B.store.id]);
    assert.ok(n > 0);
  });
  await rejects(db.rpc(admin, 'record_sale', { store_id: B.store.id, client_txn_id: uuid(), items: [{ product_id: prodB.id, qty: 1 }] }), /forbidden/);
  await db.as(admin, (q) => q(`update public.products set price_centavos = 1 where id = $1`, [prodB.id]));
  const [p] = await db.sql(`select price_centavos from public.products where id = $1`, [prodB.id]);
  assert.notEqual(Number(p.price_centavos), 1);
  await rejects(db.rpc(A.owner, 'admin_set_store_status', B.store.id, 'suspended', 'x'), /forbidden/);
  await rejects(db.rpc(A.owner, 'admin_record_manual_payment', A.store.id, 'yearly', 'cash', null, null), /forbidden/);
});

test('suspended stores are read-only', async () => {
  const C = await setupStore(db, { name: 'Store C' });
  const p = await addProduct(db, C.owner, C.store.id);
  await db.rpc(admin, 'admin_set_store_status', C.store.id, 'suspended', 'unpaid');
  await rejects(db.rpc(C.owner, 'record_sale', { store_id: C.store.id, client_txn_id: uuid(), items: [{ product_id: p.id, qty: 1 }] }), /store_suspended/);
  await db.as(C.owner, async (q) => {
    const [{ n }] = await q(`select count(*)::int n from public.products`);
    assert.equal(n, 1, 'still readable');
  });
});

test('webhook events and service functions are off-limits to users', async () => {
  await rejects(db.as(A.owner, (q) => q(`select * from public.webhook_events`)), /42501|permission denied/);
  await rejects(db.rpc(A.owner, 'service_apply_payment', 'paymongo', 'cs_1', 'pay_1', 'gcash', 24900, null), /42501|permission denied/);
  await rejects(db.rpc(admin, 'service_create_payment', A.store.id, 'monthly', 'paymongo', 'cs_1'), /42501|permission denied/);
  await rejects(db.as(admin, (q) => q(`select private.extend_subscription($1, 'yearly')`, [A.store.id])), /42501|permission denied/);
  await db.asService(async (q) => {
    await q(`insert into public.webhook_events (provider, event_id, event_type, signature_valid, payload) values ('paymongo', 'evt_1', 'payment.paid', true, '{}')`);
    const [{ n }] = await q(`select count(*)::int n from public.webhook_events`);
    assert.equal(n, 1);
  });
});

test('storage: members read, managers upload, only into their own store folder', async () => {
  const put = (user, bucket, name) => db.as(user, (q) => q(`insert into storage.objects (bucket_id, name) values ($1, $2)`, [bucket, name]));
  await put(A.owner, 'product-images', `${A.store.id}/${prodA.id}.webp`);
  await put(manager, 'receipts', `${A.store.id}/r1.webp`);
  await rejects(put(A.owner, 'product-images', `${B.store.id}/x.webp`), /42501|row-level security/);
  await rejects(put(A.owner, 'product-images', `not-a-uuid/x.webp`), /42501|row-level security/);
  await rejects(put(cashier, 'product-images', `${A.store.id}/y.webp`), /42501|row-level security/);
  await db.as(cashier, async (q) => {
    const rows = await q(`select bucket_id from storage.objects`);
    assert.deepEqual(rows.map((r) => r.bucket_id), ['product-images'], 'cashier sees product images but not receipts');
  });
  await db.as(B.owner, async (q) => {
    const [{ n }] = await q(`select count(*)::int n from storage.objects`);
    assert.equal(n, 0);
  });
});
