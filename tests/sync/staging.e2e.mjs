// Phase 03 sync engine against the real staging database:
// three phones (owner x2, cashier) selling offline at once, then reconnecting.
// Uses a throwaway owner + cashier + store and deletes them afterwards.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node tests/sync/staging.e2e.mjs
import 'fake-indexeddb/auto';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { createSync, openDb, newId } from '../../src/sync.js';

const env = Object.fromEntries(
  readFileSync(new URL('../../.env.staging.local', import.meta.url), 'utf8')
    .split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const URL_ = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY, REF = env.SUPABASE_PROJECT_REF;
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!SECRET || !process.env.SUPABASE_DB_PASSWORD) { console.error('need SUPABASE_SECRET_KEY and SUPABASE_DB_PASSWORD'); process.exit(2); }

let failures = 0;
const check = (ok, msg) => { console.log(ok ? '  ✔' : '  ✖', msg); if (!ok) failures++; };
const day = (ts) => new Date(ts).toISOString().slice(0, 10);
const admin = createClient(URL_, SECRET, { auth: { persistSession: false } });
const sql = (q) => new Promise((resolve, reject) => {
  const p = spawn('supabase', ['db', 'query', process.env.SUPABASE_DB_URL ? '--remote=' + process.env.SUPABASE_DB_URL : '--remote', ...(process.env.SUPABASE_DB_URL ? [] : [REF]), '--yes', q], { env: process.env });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (c) => (c === 0 && !out.includes('"_tag":"Error"') ? resolve(out) : reject(new Error(out.slice(-600)))));
});

async function client(email, password) {
  const c = createClient(URL_, KEY, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  c.call = async (fn, args) => { const { data, error } = await c.rpc(fn, args); if (error) throw Object.assign(new Error(error.message), { code: (String(error.message).match(/kahera:([a-z_]+):/) || [])[1] }); return data; };
  return c;
}
function phone(c, name) {
  const online = { v: true };
  return { online, sync: createSync({ rpc: c.call, db: openDb('stg-' + name + '-' + newId()), online: () => online.v }) };
}
const sell = (d, pid, qty) => {
  const id = newId();
  d.sync.enqueue('sale.record',
    { client_txn_id: newId(), id, occurred_at: new Date().toISOString(), items: [{ product_id: pid, name: 'Coke 290ml', qty, unit_price_centavos: 2000 }], cash_tendered_centavos: qty * 2000 },
    { id, ts: Date.now(), items: [{ pid, name: 'Coke 290ml', qty, price: 20, cost: 0 }], total: qty * 20, cash: qty * 20, change: 0 });
};

const run = Date.now().toString(36);
const users = [];
let storeId;
try {
  console.log('\n1. Owner, cashier and store');
  const mk = async (who) => {
    const email = `sync-${who}-${run}@example.com`, password = `Sync${run}9x`;
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    users.push(data.user.id);
    return { email, password };
  };
  const ow = await mk('owner'), ca = await mk('cashier');
  const owner1 = await client(ow.email, ow.password), owner2 = await client(ow.email, ow.password), cashier = await client(ca.email, ca.password);
  const store = await owner1.call('create_store', { p: { name: `Sync test ${run}` } });
  storeId = store.id;
  const inv = await owner1.call('invite_store_member', { p_store_id: storeId, p_email: ca.email, p_role: 'cashier' });
  await cashier.call('respond_to_invitation', { p_invitation_id: inv.id, p_accept: true });
  check(true, `store ${store.code} with an owner and a cashier`);

  console.log('\n2. Three phones');
  const A = phone(owner1, 'a'), B = phone(owner2, 'b'), C = phone(cashier, 'c');
  await A.sync.open(storeId);
  const pid = newId();
  A.sync.enqueue('product.create',
    { id: pid, name: 'Coke 290ml', category_id: A.sync.categoryId('Drinks'), unit_code: 'pc', price_centavos: 2000, cost_centavos: 1500, low_stock_qty: 5, opening_qty: 50 },
    { id: pid, name: 'Coke 290ml', cat: 'Drinks', unit: 'pc', price: 20, cost: 15, stock: 50, low: 5 });
  await A.sync.flush();
  await B.sync.open(storeId);
  await C.sync.open(storeId);
  for (const [n, d] of [['owner phone 2', B], ['cashier phone', C]]) {
    const p = d.sync.build(day).products[0];
    check(p && p.stock === 50 && p.cat === 'Drinks' && p.price === 20, `${n} sees the product (stock ${p && p.stock}, ${p && p.cat})`);
  }

  console.log('\n3. All three offline, selling the same product');
  A.online.v = B.online.v = C.online.v = false;
  for (let i = 0; i < 5; i++) sell(A, pid, 2);
  for (let i = 0; i < 4; i++) sell(B, pid, 3);
  for (let i = 0; i < 2; i++) sell(C, pid, 1);
  check(A.sync.build(day).products[0].stock === 40, 'phone A shows 40 left while offline');
  check(C.sync.status().pending === 2, 'cashier phone holds 2 unsent sales');

  console.log('\n4. Back online');
  A.online.v = B.online.v = C.online.v = true;
  await Promise.all([A.sync.flush(), B.sync.flush(), C.sync.flush()]);
  await Promise.all([A.sync.flush(), B.sync.flush(), C.sync.flush()]);
  const { data: bal } = await owner1.from('inventory_balances').select('on_hand').eq('product_id', pid).single();
  const { count } = await owner1.from('sales').select('id', { count: 'exact', head: true }).eq('store_id', storeId);
  check(Number(bal.on_hand) === 26, `server stock 50 − 10 − 12 − 2 = 26 (got ${bal.on_hand})`);
  check(count === 11, `server has 11 sales (got ${count})`);
  for (const [n, d] of [['A', A], ['B', B], ['C', C]]) {
    const b = d.sync.build(day);
    check(b.products[0].stock === 26 && b.sales.length === 11 && new Set(b.sales.map((x) => x.id)).size === 11 && d.sync.status().pending === 0,
      `phone ${n}: stock ${b.products[0].stock}, ${b.sales.length} sales, nothing pending`);
  }
  const t = A.sync.build(day).daily[day(Date.now())];
  check(t && t.t === 24 * 20 && t.n === 11, `today's total ₱${t && t.t} over ${t && t.n} sales`);

  console.log('\n5. Permissions');
  let rejected = null;
  C.sync.on((e) => e.type === 'rejected' && (rejected = e.op));
  const cp = newId();
  C.sync.enqueue('product.create', { id: cp, name: 'Cashier item', unit_code: 'pc', price_centavos: 100 }, { id: cp, name: 'Cashier item', stock: 0, price: 1 });
  await C.sync.flush();
  check(rejected && rejected.error.code === 'forbidden', `cashier can't add products (${rejected && rejected.error.code})`);
  check(!C.sync.build(day).products.some((p) => p.id === cp), 'the refused product disappears from the cashier phone');
  const other = await owner1.call('create_store', { p: { name: `Other ${run}` } });
  let blocked = false;
  try { await cashier.call('sync_pull', { p_store_id: other.id, p_cursor: null, p_limit: 10 }); } catch (e) { blocked = e.code === 'forbidden'; }
  check(blocked, "cashier can't pull a store they don't belong to");
  try { await cashier.call('sync_pull', { p_store_id: storeId, p_cursor: null, p_limit: 10 }); check(true, 'cashier can pull their own store'); } catch { check(false, 'cashier can pull their own store'); }
  await sql(`do $$ declare t text; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, '${other.id}'); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = '${other.id}'; alter table public.stores enable trigger user; end $$`);
  for (const d of [A, B, C]) d.sync.close();
} catch (e) {
  failures++;
  console.log('  ✖', e.message);
} finally {
  console.log('\n6. Clean up');
  try {
    if (storeId) await sql(`do $$ declare t text; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, '${storeId}'); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = '${storeId}'; alter table public.stores enable trigger user; end $$`);
    for (const id of users) { const { error } = await admin.auth.admin.deleteUser(id); if (error) throw error; }
    console.log('  ✔ test stores and accounts deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Phase 03 sync passed on staging');
process.exit(failures ? 1 : 0);
