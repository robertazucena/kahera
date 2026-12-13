// BPI at the counter (2026-12-14): every payment method list that allowed Maya
// now allows BPI too (Maya stays valid for older records).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from './harness.mjs';

test('every check and function that accepts maya also accepts bpi', async () => {
  const db = await createDb();
  const cons = await db.sql(`select conrelid::regclass::text t, pg_get_constraintdef(oid) d from pg_constraint
                             where contype = 'c' and pg_get_constraintdef(oid) like '%''maya''%'`);
  assert.ok(cons.length >= 6);
  for (const c of cons) assert.match(c.d, /'bpi'/, `${c.t} allows bpi`);
  const fns = await db.sql(`select p.proname n, p.prosrc s from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
                            where ns.nspname in ('public', 'private') and p.prosrc like '%''maya''%'`);
  for (const f of fns) assert.match(f.s, /'bpi'/, `${f.n} allows bpi`);
  assert.deepEqual(fns.map((f) => f.n).sort(), ['clean_reference', 'record_refund', 'record_sale']);
});
