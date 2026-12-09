// Test harness: a fresh in-memory Postgres (PGlite) with the Supabase stub and
// every migration applied. Helpers run SQL as a specific user through the same
// role + JWT-claims mechanism PostgREST uses, so RLS is exercised for real.
import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';

const root = new URL('../../', import.meta.url);
const migrationsDir = new URL('supabase/migrations/', root);

export async function createDb() {
  const db = new PGlite();
  await db.exec(await readFile(new URL('tests/db/supabase-stub.sql', root), 'utf8'));
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    try {
      await db.exec(await readFile(new URL(file, migrationsDir), 'utf8'));
    } catch (err) {
      err.message = `migration ${file} failed: ${err.message}`;
      throw err;
    }
  }
  return new Db(db);
}

export const uuid = () => randomUUID();

class Db {
  constructor(pg) {
    this.pg = pg;
  }

  /** Superuser query (setup and inspection only). */
  async sql(text, params = []) {
    return (await this.pg.query(text, params)).rows;
  }

  async createUser(email = `${randomUUID()}@test.kahera`, fullName = 'Test User', { verified = true } = {}) {
    const [row] = await this.sql(
      `insert into auth.users (email, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3) returning id`,
      [email, JSON.stringify({ full_name: fullName }), verified ? new Date() : null],
    );
    return { id: row.id, email };
  }

  async makePlatformAdmin(user) {
    await this.sql(`insert into public.platform_admins (user_id) values ($1)`, [user.id]);
  }

  /** Run fn(q) as `role` with the given user's JWT, inside one transaction. */
  async as(user, fn, role = 'authenticated') {
    return this.pg.transaction(async (tx) => {
      const claims = user ? { sub: user.id, role } : { role };
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify(claims)]);
      await tx.exec(`set local role ${role}`);
      const q = async (text, params = []) => (await tx.query(text, params)).rows;
      return fn(q);
    });
  }

  asAnon(fn) {
    return this.as(null, fn, 'anon');
  }

  asService(fn) {
    return this.as(null, fn, 'service_role');
  }

  /** Call an RPC as a user and return its single result value. */
  async rpc(user, fnName, ...args) {
    const placeholders = args.map((_, i) => `$${i + 1}`).join(', ');
    return this.as(user, async (q) => {
      if (VOID_FNS.has(fnName)) {
        await q(`select public.${fnName}(${placeholders})`, args.map(toParam));
        return null;
      }
      // to_jsonb turns composite results (e.g. public.stores) into plain objects.
      const [row] = await q(`select to_jsonb(x) as r from public.${fnName}(${placeholders}) x`, args.map(toParam));
      return row.r;
    });
  }
}

const VOID_FNS = new Set(['sync_ack']);

function toParam(v) {
  if (v !== null && typeof v === 'object' && !(v instanceof Date)) return JSON.stringify(v);
  return v;
}

/** Assert that a promise rejects with a Kahera code or SQLSTATE matching `pattern`. */
export async function rejects(promise, pattern) {
  await assert.rejects(promise, (err) => {
    const text = `${err.code ?? ''} ${err.message}`;
    assert.match(text, pattern, `unexpected error: ${text}`);
    return true;
  });
}

/** Invite by email and accept as that user (the Phase 02 way to add staff). */
export async function addMember(db, owner, storeId, user, role) {
  const inv = await db.rpc(owner, 'invite_store_member', storeId, user.email, role);
  await db.rpc(user, 'respond_to_invitation', inv.id, true);
  return inv;
}

/** A signed-up owner with a fresh store, plus ids of default unit/category. */
export async function setupStore(db, { email, name = 'Tindahan ni Aling Nena' } = {}) {
  const owner = await db.createUser(email);
  const store = await db.rpc(owner, 'create_store', {
    name, owner_name: 'Nena Cruz', phone: '09171234567', barangay: 'San Roque', city: 'Marikina',
  });
  const [pc] = await db.sql(`select id from public.units where store_id = $1 and code = 'pc'`, [store.id]);
  const [cat] = await db.sql(`select id from public.categories where store_id = $1 and name = 'Drinks'`, [store.id]);
  return { owner, store, unitId: pc.id, categoryId: cat.id };
}

export async function addProduct(db, user, storeId, fields = {}) {
  return db.rpc(user, 'create_product', {
    store_id: storeId,
    name: fields.name ?? `Coke Mismo ${Math.random().toString(36).slice(2, 6)}`,
    price_centavos: fields.price_centavos ?? 2000,
    cost_centavos: fields.cost_centavos ?? 1500,
    opening_qty: fields.opening_qty ?? 24,
    ...fields,
  });
}

export async function onHand(db, storeId, productId) {
  const [row] = await db.sql(
    `select on_hand from public.inventory_balances where store_id = $1 and product_id = $2`,
    [storeId, productId],
  );
  return Number(row.on_hand);
}
