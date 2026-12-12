// Staging smoke test: a throwaway account + store, one product, a sale,
// idempotency, and the two-connection sync_pull case PGlite can't reproduce.
// Cleans up after itself. Real stores are never touched.
//
//   SUPABASE_SECRET_KEY=... SUPABASE_DB_PASSWORD=... node scripts/smoke-staging.mjs
// (the secret key is only used to create/delete the confirmed test user)
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { randomUUID as uuid } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const env = Object.fromEntries(
  readFileSync(new URL('../.env.staging.local', import.meta.url), 'utf8')
    .split('\n').filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const URL_ = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY, REF = env.SUPABASE_PROJECT_REF;
const SECRET = process.env.SUPABASE_SECRET_KEY;
if (!SECRET || !process.env.SUPABASE_DB_PASSWORD) { console.error('need SUPABASE_SECRET_KEY and SUPABASE_DB_PASSWORD'); process.exit(2); }

let failures = 0;
const check = (ok, msg) => { console.log(ok ? '  ✔' : '  ✖', msg); if (!ok) failures++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const admin = createClient(URL_, SECRET, { auth: { persistSession: false } });
const app = createClient(URL_, KEY, { auth: { persistSession: false } });
const call = async (fn, args) => { const { data, error } = await app.rpc(fn, args); if (error) throw new Error(`${fn}: ${error.message}`); return data; };
const sql = (q) => new Promise((resolve, reject) => {
  const p = spawn('supabase', ['db', 'query', process.env.SUPABASE_DB_URL ? '--remote=' + process.env.SUPABASE_DB_URL : '--remote', ...(process.env.SUPABASE_DB_URL ? [] : [REF]), '--yes', q], { env: process.env });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (c) => (c === 0 && !out.includes('"_tag":"Error"') ? resolve(out) : reject(new Error(out.slice(-600)))));
});
async function pullAll(storeId, cursor = null) {
  const rows = [];
  for (;;) {
    const r = await call('sync_pull', { p_store_id: storeId, p_cursor: cursor, p_limit: 500 });
    rows.push(...r.changes); cursor = r.cursor;
    if (!r.has_more) return { rows, cursor };
  }
}

const run = Date.now().toString(36);
const email = `smoke-${run}@example.com`, password = `Smoke${run}9x`;
let userId, storeId;
try {
  console.log('\n1. Test account');
  const { data: u, error: ue } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (ue) throw ue;
  userId = u.user.id;
  const { error: se } = await app.auth.signInWithPassword({ email, password });
  check(!se, `signed in as ${email}` + (se ? ` (${se.message})` : ''));

  console.log('\n2. Store + product');
  const store = await call('create_store', { p: { name: `Smoke test ${run}`, owner_name: 'Smoke Test', city: 'Marikina' } });
  storeId = store.id;
  check(!!store.code?.startsWith('KH-'), `store created (${store.code})`);
  const pid = uuid();
  await call('create_product', { p: { store_id: storeId, id: pid, name: 'Coke 290ml', price_centavos: 2000, cost_centavos: 1500, opening_qty: 24 } });
  const onHand = async () => Number((await app.from('inventory_balances').select('on_hand').eq('product_id', pid).single()).data?.on_hand);
  check(await onHand() === 24, 'opening stock 24');

  console.log('\n3. Sale');
  const sale = { store_id: storeId, client_txn_id: uuid(), items: [{ product_id: pid, qty: 3, unit_price_centavos: 2000, unit_cost_centavos: 1 }], cash_tendered_centavos: 10000 };
  const r = await call('record_sale', { p: sale });
  check(r.total_centavos === 6000, `total ₱60.00 (got ${r.total_centavos})`);
  check(r.change_centavos === 4000, `change ₱40.00 (got ${r.change_centavos})`);
  check(await onHand() === 21, 'stock 24 → 21');
  const { data: row } = await app.from('sales').select('cost_total_centavos, paid_centavos').eq('id', r.sale_id).single();
  check(Number(row?.cost_total_centavos) === 4500, 'cost taken from server (₱45.00), not the device');
  const again = await call('record_sale', { p: sale });
  check(again.duplicate === true && again.sale_id === r.sale_id, 'same sale sent twice is recorded once');
  check(await onHand() === 21, 'stock still 21 after the retry');

  console.log('\n4. Two-connection sync (slow transaction commits after a fast one)');
  let { cursor } = await pullAll(storeId);
  const slowName = `Slow customer ${run}`;
  const slow = sql(`do $$ begin insert into public.customers (store_id, name) values ('${storeId}', '${slowName}'); perform pg_sleep(12); end $$`);
  await sleep(5000); // slow transaction is now open, holding an older transaction id
  const fast = await call('record_sale', { p: { store_id: storeId, client_txn_id: uuid(), items: [{ product_id: pid, qty: 1 }] } });
  const mid = await pullAll(storeId, cursor);
  check(!mid.rows.some((c) => c.row?.name === slowName), 'uncommitted slow row not visible yet');
  await slow;
  const after = await pullAll(storeId, mid.cursor);
  const all = [...mid.rows, ...after.rows];
  check(all.some((c) => c.table === 'customers' && c.row?.name === slowName), 'slow row arrives on the next pull (not skipped)');
  check(all.some((c) => c.table === 'sales' && c.row?.id === fast.sale_id), 'fast sale arrives');
  check(new Set(all.map((c) => c.table + c.row?.id + c.row?.updated_at)).size === all.length, 'no row delivered twice');
} catch (e) {
  failures++;
  console.log('  ✖', e.message);
} finally {
  console.log('\n5. Clean up');
  try {
    if (storeId) await sql(`do $$ declare t text; begin for i in 1..6 loop for t in select c.table_name from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and c.column_name = 'store_id' and x.table_type = 'BASE TABLE' loop begin execute format('alter table public.%I disable trigger user', t); execute format('delete from public.%I where store_id = %L', t, '${storeId}'); execute format('alter table public.%I enable trigger user', t); exception when foreign_key_violation then null; end; end loop; end loop; alter table public.stores disable trigger user; delete from public.stores where id = '${storeId}'; alter table public.stores enable trigger user; end $$`);
    if (userId) { const { error } = await admin.auth.admin.deleteUser(userId); if (error) throw error; }
    console.log('  ✔ test store and account deleted');
  } catch (e) { failures++; console.log('  ✖ cleanup:', e.message); }
}
console.log(failures ? `\n✖ ${failures} problem(s)` : '\n✔ Staging smoke test passed');
process.exit(failures ? 1 : 0);
