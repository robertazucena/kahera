// Kahera offline data layer (Phase 03).
//
// The phone is the source of truth during the day; the server is the source of
// truth for the record. Every change is written to the local outbox first and
// the UI updates at once; the outbox drains through sync_push whenever there is
// signal, and sync_pull brings back what other devices did.
//
// Local database (IndexedDB via Dexie):
//   rows    server rows mirrored per store   [store_id+tbl+id] -> { r: row }
//   outbox  queued operations, in order      seq -> { type, payload, ui, state }
//   meta    device id, pull cursor, product extras (photo flags)
//
// Outbox states: pending (not yet accepted) -> sent (accepted, waiting for the
// pull that brings its rows back) -> removed. rejected = the server refused it
// for good; it is shown to the user and no longer affects the screen.
import Dexie from 'dexie';

const BATCH = 100;
const PERIOD = 30_000;
const VERSION = '0.3.0';

export const cents = (pesos) => Math.round(Number(pesos || 0) * 100);
const pesos = (c) => Number(c || 0) / 100;
const ms = (iso) => (iso ? Date.parse(iso) : 0);
const payName = (m) => (m === 'credit' ? 'utang' : m || 'cash');
const keyOf = (tbl, r) => (tbl === 'inventory_balances' ? r.product_id : tbl === 'store_settings' ? r.store_id : r.id);
export const newId = () =>
  globalThis.crypto && crypto.randomUUID
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 3) | 8).toString(16);
      });

export function openDb(name = 'kahera') {
  const db = new Dexie(name);
  db.version(1).stores({
    rows: '&[store_id+tbl+id], store_id, [store_id+tbl]',
    outbox: '++seq, store_id, op_id',
    meta: '&k',
  });
  return db;
}

// Ops whose rows come back through the pull. They stay "sent" until then so
// the screen never shows a sale twice or loses it in between.
const SEEN_BY = {
  'sale.record': 'sales', 'purchase.record': 'purchases', 'stock.adjust': 'stock_movements',
  'credit_payment.record': 'credit_payments', 'expense.record': 'expenses',
  'cash_session.open': 'cash_sessions', 'cash.movement': 'cash_movements', 'refund.record': 'refunds',
};
// Ops whose reply is the row itself: it goes straight into the mirror.
const RETURNS_ROW = {
  'product.create': 'products', 'product.update': 'products', 'category.upsert': 'categories',
  'customer.upsert': 'customers', 'supplier.upsert': 'suppliers', 'expense_category.upsert': 'expense_categories', 'expense.void': 'expenses',
  'cash_session.open': 'cash_sessions', 'cash_session.close': 'cash_sessions',
};

/**
 * @param {object} o
 * @param {(fn: string, args: object) => Promise<any>} o.rpc  Supabase rpc (throws on error)
 * @param {Dexie} [o.db]
 * @param {object} [o.realtime]  Supabase client (for broadcast pings), optional
 */
export function createSync({ rpc, db = openDb(), realtime = null, online = () => navigator.onLine } = {}) {
  const listeners = new Set();
  const st = {
    storeId: null,
    rows: new Map(), // "tbl:id" -> row
    seen: { sales: new Set(), purchases: new Set(), stock_movements: new Set(), credit_payments: new Set(), expenses: new Set(), cash_sessions: new Set(), cash_movements: new Set(), refunds: new Set() },
    outbox: [], // in seq order
    extras: {}, // product id -> { gv, imgOff, hasImg, noSample }
    device: null,
    cursor: null,
    view: null, // "full" or "cashier" (costs left out)
    syncing: false,
    lastSync: 0,
    error: null,
    timer: null,
    channel: null,
    chain: Promise.resolve(),
  };

  const emit = (ev) => listeners.forEach((fn) => { try { fn(ev); } catch (e) { console.warn(e); } });
  const meta = {
    get: async (k) => (await db.meta.get(k))?.v,
    set: (k, v) => db.meta.put({ k, v }),
  };
  // One sync at a time; later calls wait their turn.
  const serial = (fn) => (st.chain = st.chain.then(fn, fn).catch((e) => console.warn('sync', e)));

  function putRow(tbl, r) {
    const id = keyOf(tbl, r);
    st.rows.set(tbl + ':' + id, r);
    if (st.seen[tbl] && r.client_txn_id) st.seen[tbl].add(r.client_txn_id);
    return { store_id: st.storeId, tbl, id, r };
  }
  const rowsOf = (tbl) => {
    const out = [];
    for (const [k, r] of st.rows) if (k.startsWith(tbl + ':')) out.push(r);
    return out;
  };

  async function load(storeId) {
    st.storeId = storeId;
    st.rows = new Map();
    st.seen = { sales: new Set(), purchases: new Set(), stock_movements: new Set(), credit_payments: new Set(), expenses: new Set(), cash_sessions: new Set(), cash_movements: new Set(), refunds: new Set() };
    (await db.rows.where('store_id').equals(storeId).toArray()).forEach((x) => putRow(x.tbl, x.r));
    st.outbox = await db.outbox.where('store_id').equals(storeId).sortBy('seq');
    st.extras = (await meta.get('px:' + storeId)) || {};
    st.device = (await meta.get('dev:' + storeId)) || null;
    st.cursor = (await meta.get('cur:' + storeId)) || null;
    st.view = (await meta.get('view:' + storeId)) || null;
    st.lastSync = (await meta.get('last:' + storeId)) || 0;
    st.error = null;
  }

  async function ensureDevice() {
    if (st.device?.registered) return st.device.id;
    const id = st.device?.id || newId();
    st.device = { id, registered: false };
    await meta.set('dev:' + st.storeId, st.device);
    const ua = (globalThis.navigator && navigator.userAgent) || '';
    const platform = /android/i.test(ua) ? 'android' : /iphone|ipad/i.test(ua) ? 'ios' : 'web';
    await rpc('register_device', {
      p_store_id: st.storeId, p_device_id: id,
      p_name: platform === 'web' ? 'Browser' : platform === 'ios' ? 'iPhone' : 'Android phone',
      p_platform: platform, p_app_version: VERSION,
    });
    st.device.registered = true;
    await meta.set('dev:' + st.storeId, st.device);
    return id;
  }

  async function push() {
    const storeId = st.storeId;
    const todo = st.outbox.filter((o) => o.state === 'pending');
    if (!todo.length) return false;
    const device = await ensureDevice();
    let applied = false;
    for (let i = 0; i < todo.length; i += BATCH) {
      const batch = todo.slice(i, i + BATCH);
      const res = await rpc('sync_push', {
        p_store_id: storeId, p_device_id: device,
        p_ops: batch.map((o) => ({ client_op_id: o.op_id, type: o.type, payload: o.payload })),
      });
      if (st.storeId !== storeId) return applied;
      const byId = new Map((res?.results || []).map((r) => [r.client_op_id, r]));
      let retry = false;
      for (const o of batch) {
        const r = byId.get(o.op_id);
        if (!r || r.status === 'retry') { retry = true; if (r) st.error = r.error_code; continue; }
        if (r.status === 'rejected') {
          o.state = 'rejected';
          o.error = { code: r.error_code, message: r.error_message };
          await db.outbox.put(o);
          emit({ type: 'rejected', op: o });
          continue;
        }
        applied = true;
        // Rows returned directly (products, categories) go straight into the mirror.
        const tbl = RETURNS_ROW[o.type];
        if (tbl && r.result && r.result.id) await db.rows.put(putRow(tbl, r.result));
        const keep = SEEN_BY[o.type] || (o.type === 'product.create' && Number(o.payload.opening_qty) > 0);
        if (keep) { o.state = 'sent'; await db.outbox.put(o); }
        else { await db.outbox.delete(o.seq); st.outbox = st.outbox.filter((x) => x !== o); }
      }
      if (retry) break; // keep order: later ops wait for the earlier ones
    }
    return applied;
  }

  async function pull() {
    const storeId = st.storeId;
    let cursor = st.cursor;
    for (let guard = 0; guard < 200; guard++) {
      const r = await rpc('sync_pull', { p_store_id: storeId, p_cursor: cursor, p_limit: 500 });
      if (st.storeId !== storeId) return;
      // The server leaves costs out for cashiers. If this person's view changed
      // (promoted or demoted), start over so the copy matches what they may see.
      // Copies from before views existed were full ones.
      const was = st.view || (st.cursor ? 'full' : null);
      if (r.view && was && r.view !== was) {
        await db.transaction('rw', db.rows, db.meta, async () => {
          await db.rows.where('store_id').equals(storeId).delete();
          await meta.set('cur:' + storeId, null);
          await meta.set('view:' + storeId, r.view);
        });
        st.rows = new Map();
        for (const k of Object.keys(st.seen)) st.seen[k] = new Set();
        st.view = r.view;
        cursor = st.cursor = null;
        continue;
      }
      if (r.view && r.view !== st.view) { st.view = r.view; await meta.set('view:' + storeId, r.view); }
      const puts = (r.changes || []).map((c) => putRow(c.table, c.row));
      await db.transaction('rw', db.rows, db.meta, async () => {
        if (puts.length) await db.rows.bulkPut(puts);
        await meta.set('cur:' + storeId, r.cursor);
      });
      cursor = st.cursor = r.cursor;
      if (!r.has_more) break;
    }
    // Drop accepted ops whose rows have now arrived.
    for (const o of st.outbox.filter((x) => x.state === 'sent')) {
      const t = SEEN_BY[o.type];
      const done = t
        ? st.seen[t].has(o.payload.client_txn_id)
        : st.rows.has('products:' + o.payload.id) && st.rows.has('inventory_balances:' + o.payload.id);
      if (done) { await db.outbox.delete(o.seq); st.outbox = st.outbox.filter((x) => x !== o); }
    }
  }

  function sync({ quiet = false } = {}) {
    return serial(async () => {
      if (!st.storeId || !online()) return;
      st.syncing = true;
      quiet || emit({ type: 'status' });
      try {
        const applied = await push();
        await pull();
        st.error = null;
        st.lastSync = Date.now();
        meta.set('last:' + st.storeId, st.lastSync);
        if (applied && st.channel) st.channel.send({ type: 'broadcast', event: 'changed', payload: {} }).catch(() => {});
      } catch (e) {
        st.error = e?.code || 'network';
        console.warn('sync failed', e);
      } finally {
        st.syncing = false;
        emit({ type: 'change' });
      }
    });
  }

  let pushSoon = null;
  const kick = () => { clearTimeout(pushSoon); pushSoon = setTimeout(() => sync({ quiet: true }), 400); pushSoon.unref && pushSoon.unref(); };
  const onOnline = () => { emit({ type: 'status' }); sync(); };
  const onOffline = () => emit({ type: 'status' });
  const onVisible = () => document.visibilityState === 'visible' && sync({ quiet: true });

  const api = {
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },

    /** Load a store from this device, then sync in the background. */
    async open(storeId) {
      if (st.storeId !== storeId) {
        api.close();
        await serial(() => load(storeId));
        if (realtime) {
          st.channel = realtime.channel('kahera-store:' + storeId, { config: { broadcast: { self: false } } })
            .on('broadcast', { event: 'changed' }, () => sync({ quiet: true }))
            .subscribe();
        }
        st.timer = setInterval(() => sync({ quiet: true }), PERIOD);
        st.timer.unref && st.timer.unref();
        if (globalThis.window) {
          addEventListener('online', onOnline);
          addEventListener('offline', onOffline);
          document.addEventListener('visibilitychange', onVisible);
        }
      }
      const first = !st.cursor;
      const done = sync();
      if (first) await done; // nothing on this phone yet: wait for the first pull
    },

    close() {
      clearInterval(st.timer);
      st.timer = null;
      if (st.channel && realtime) realtime.removeChannel(st.channel);
      st.channel = null;
      if (globalThis.window) {
        removeEventListener('online', onOnline);
        removeEventListener('offline', onOffline);
        document.removeEventListener('visibilitychange', onVisible);
      }
      st.storeId = null;
    },

    sync,
    flush: () => sync().then(() => st.chain),
    get storeId() { return st.storeId; },

    /** Queue an operation. `ui` is what the screen shows until the server echoes it. */
    enqueue(type, payload, ui = null) {
      if (!st.storeId) throw new Error('no store open');
      const o = { store_id: st.storeId, op_id: newId(), type, payload, ui, state: 'pending', created: Date.now() };
      st.outbox.push(o);
      db.outbox.add(o).then((seq) => { o.seq = seq; kick(); });
      emit({ type: 'status' });
      return o;
    },

    status() {
      return {
        online: online(),
        syncing: st.syncing,
        pending: st.outbox.filter((o) => o.state === 'pending').length,
        rejected: st.outbox.filter((o) => o.state === 'rejected'),
        lastSync: st.lastSync,
        error: st.error,
      };
    },

    async dismissRejected() {
      const rej = st.outbox.filter((o) => o.state === 'rejected');
      await db.outbox.bulkDelete(rej.map((o) => o.seq));
      st.outbox = st.outbox.filter((o) => o.state !== 'rejected');
      emit({ type: 'change' });
    },

    setExtras(productId, extras) {
      st.extras[productId] = { ...(st.extras[productId] || {}), ...extras };
      meta.set('px:' + st.storeId, st.extras);
    },

    /** Category id for a name, creating it (queued) if the store doesn't have it. */
    categoryId(name) {
      name = String(name || '').trim();
      if (!name) return null;
      const lc = name.toLowerCase();
      const hit = rowsOf('categories').find((c) => !c.archived_at && c.name.toLowerCase() === lc);
      if (hit) return hit.id;
      const queued = st.outbox.find((o) => o.type === 'category.upsert' && o.state !== 'rejected' && o.payload.name.toLowerCase() === lc);
      if (queued) return queued.payload.id;
      const id = newId();
      // sort is required: the server's upsert writes NULL instead of the column default.
      api.enqueue('category.upsert', { id, name, sort: 100 });
      return id;
    },

    /** Expense category id for a name, creating it (queued) if needed. */
    /** Put rows the server just returned (outside sync) into this phone's copy, so a
     *  rebuild before the next pull already has them. */
    async putRows(tbl, rows) {
      if (!st.storeId || !rows?.length) return;
      const puts = rows.filter((r) => r.store_id === st.storeId).map((r) => putRow(tbl, r));
      if (puts.length) await db.rows.bulkPut(puts);
      emit({ type: 'change' });
    },

    expenseCategoryId(name) {
      name = String(name || '').trim();
      if (!name) return null;
      const lc = name.toLowerCase();
      const hit = rowsOf('expense_categories').find((c) => !c.archived_at && c.name.toLowerCase() === lc);
      if (hit) return hit.id;
      const queued = st.outbox.find((o) => o.type === 'expense_category.upsert' && o.state !== 'rejected' && o.payload.name.toLowerCase() === lc);
      if (queued) return queued.payload.id;
      const id = newId();
      api.enqueue('expense_category.upsert', { id, name, sort: 100 });
      return id;
    },

    unitId(code) {
      return rowsOf('units').find((u) => u.code === code && !u.archived_at)?.id || null;
    },

    /** Everything this phone knows about the store, in the app's shape. */
    build(dayKey) {
      return buildStore({ rows: rowsOf, seen: st.seen, outbox: st.outbox, extras: st.extras, has: (k) => st.rows.has(k) }, dayKey);
    },

    /** Forget a store's local data (sign-out). Pending changes are lost: check status() first. */
    async forget(storeIds) {
      for (const id of storeIds) {
        await db.rows.where('store_id').equals(id).delete();
        await db.outbox.where('store_id').equals(id).delete();
        await db.meta.bulkDelete(['px:', 'dev:', 'cur:', 'last:'].map((p) => p + id));
      }
      if (storeIds.includes(st.storeId)) api.close();
    },

    async pendingFor(storeIds) {
      return db.outbox.where('store_id').anyOf(storeIds).filter((o) => o.state === 'pending').count();
    },
  };
  return api;
}

// ---------------------------------------------------------------- server rows -> app shape

export function buildStore(src, dayKey) {
  const unitCode = new Map(src.rows('units').map((u) => [u.id, u.code]));
  const catName = new Map(src.rows('categories').map((c) => [c.id, c.name]));
  const onHand = new Map(src.rows('inventory_balances').map((b) => [b.product_id, Number(b.on_hand)]));

  const products = new Map();
  for (const p of src.rows('products')) {
    if (p.archived_at) continue;
    products.set(p.id, {
      id: p.id,
      name: p.name,
      cat: catName.get(p.category_id) || '',
      unit: unitCode.get(p.unit_id) || 'pc',
      price: pesos(p.price_centavos),
      cost: pesos(p.cost_centavos),
      stock: onHand.get(p.id) || 0,
      low: Number(p.low_stock_qty),
      created: ms(p.created_at),
      upd: ms(p.updated_at),
      ...(src.extras[p.id] || {}),
    });
  }

  const itemsBy = (tbl, fk) => {
    const m = new Map();
    for (const it of src.rows(tbl)) (m.get(it[fk]) || m.set(it[fk], []).get(it[fk])).push(it);
    return m;
  };
  const saleItems = itemsBy('sale_items', 'sale_id');
  const salePay = new Map();
  for (const sp of src.rows('sale_payments')) salePay.has(sp.sale_id) || salePay.set(sp.sale_id, sp);
  const sales = src.rows('sales').map((x) => ({
    id: x.id,
    ts: ms(x.occurred_at),
    items: (saleItems.get(x.id) || [])
      .sort((a, b) => a.line_no - b.line_no)
      .map((i) => ({
        pid: i.product_id, name: i.name, qty: Number(i.qty), price: pesos(i.unit_price_centavos), cost: pesos(i.unit_cost_centavos),
        line: i.line_no, ...(Number(i.refunded_qty) ? { rq: Number(i.refunded_qty) } : {}),
      })),
    total: pesos(x.total_centavos),
    ...(Number(x.refunded_centavos) ? { refunded: pesos(x.refunded_centavos) } : {}),
    cash: pesos(x.paid_centavos),
    change: pesos(x.change_centavos),
    pay: payName(salePay.get(x.id)?.method),
    ...(x.customer_id ? { cid: x.customer_id } : {}),
    ...(salePay.get(x.id)?.reference ? { ref: salePay.get(x.id).reference } : {}),
  }));
  // Refunds count on the day they happen: sales down by the amount, profit
  // down by the amount less the cost of what went back on the shelf.
  const siById = new Map(src.rows('sale_items').map((i) => [i.id, i]));
  const refundItems = itemsBy('refund_items', 'refund_id');
  const refundsDaily = src.rows('refunds').map((r) => ({
    ts: ms(r.occurred_at), amt: pesos(r.amount_centavos), method: r.method,
    back: r.restock ? (refundItems.get(r.id) || []).reduce((t, ri) => { const si = siById.get(ri.sale_item_id); return t + Number(ri.qty) * (pesos(si?.unit_cost_centavos) || pesos(si?.unit_price_centavos)); }, 0) : 0,
  }));
  const purchaseItems = itemsBy('purchase_items', 'purchase_id');
  // Suppliers (archived ones still name their old restocks).
  const supAll = new Map(src.rows('suppliers').map((x) => [x.id, x]));
  const suppliers = new Map(
    [...supAll.values()].filter((x) => !x.archived_at)
      .map((x) => [x.id, { id: x.id, name: x.name, phone: x.phone || '', notes: x.notes || '', created: ms(x.created_at) }]),
  );
  const restocks = src.rows('purchases').map((x) => ({
    id: x.id,
    ts: ms(x.occurred_at),
    supplier: supAll.get(x.supplier_id)?.name || x.supplier_name || '', // the supplier's current name
    ...(x.supplier_id ? { sid: x.supplier_id } : {}),
    items: (purchaseItems.get(x.id) || []).map((i) => ({
      pid: i.product_id, name: products.get(i.product_id)?.name || '', qty: Number(i.qty), cost: pesos(i.unit_cost_centavos),
    })),
    total: pesos(x.total_centavos),
  }));

  // Customers and utang.
  const accounts = new Map(src.rows('credit_accounts').map((a) => [a.id, a]));
  const accountOf = new Map([...accounts.values()].map((a) => [a.customer_id, a]));
  const customers = new Map();
  for (const c of src.rows('customers')) {
    if (c.archived_at) continue;
    const a = accountOf.get(c.id);
    customers.set(c.id, {
      id: c.id, name: c.name, phone: c.phone || '', notes: c.notes || '',
      bal: a ? pesos(a.balance_centavos) : 0,
      limit: a && a.credit_limit_centavos != null ? pesos(a.credit_limit_centavos) : null,
      frozen: !!a && a.status !== 'open', hasAcct: !!a,
      created: ms(c.created_at), upd: ms(c.updated_at),
    });
  }
  const payments = new Map(src.rows('credit_payments').map((x) => [x.id, x]));
  const refundSale = new Map(src.rows('refunds').map((r) => [r.id, r.sale_id]));
  const credit = src.rows('credit_transactions').map((t) => {
    const cp = t.credit_payment_id && payments.get(t.credit_payment_id);
    return {
      id: t.id, cid: accounts.get(t.account_id)?.customer_id, ts: ms(t.occurred_at),
      kind: t.kind, amt: pesos(Math.abs(t.delta_centavos)), sign: Math.sign(t.delta_centavos),
      ...(t.sale_id ? { sid: t.sale_id } : t.refund_id && refundSale.get(t.refund_id) ? { sid: refundSale.get(t.refund_id) } : {}),
      ...(cp ? { method: cp.method, ...(cp.reference ? { ref: cp.reference } : {}) } : {}),
    };
  });
  const expCats = src.rows('expense_categories').filter((c) => !c.archived_at).sort((a, b) => a.sort - b.sort || a.name.localeCompare(b.name));
  const expCatName = new Map(src.rows('expense_categories').map((c) => [c.id, c.name]));
  const expenses = src.rows('expenses').map((x) => ({
    id: x.id, ts: ms(x.occurred_at), amt: pesos(x.amount_centavos), cat: expCatName.get(x.category_id) || '',
    from: x.paid_from, note: x.note || x.payee || '', voided: !!x.voided_at,
  }));

  // Changes the server hasn't echoed yet, replayed in order.
  const catNames = new Map(catName);
  for (const o of src.outbox) {
    if (o.state === 'rejected') continue;
    const p = o.payload;
    if (o.type === 'category.upsert') catNames.set(p.id, p.name);
    else if (o.type === 'product.create' && !src.has('products:' + p.id)) {
      if (o.ui) products.set(p.id, { ...o.ui, ...(src.extras[p.id] || {}) });
    } else if (o.type === 'product.create' && !src.has('inventory_balances:' + p.id) && products.has(p.id)) {
      products.get(p.id).stock = Number(p.opening_qty || 0);
    } else if (o.type === 'product.update' && o.state === 'pending') {
      if (p.archived) products.delete(p.id);
      else if (products.has(p.id) && o.ui) Object.assign(products.get(p.id), o.ui);
    } else if (o.type === 'stock.adjust' && !src.seen.stock_movements.has(p.client_txn_id)) {
      const x = products.get(p.product_id);
      x && (x.stock += Number(p.qty_delta));
    } else if (o.type === 'sale.record' && !src.seen.sales.has(p.client_txn_id)) {
      if (o.ui) sales.push(o.ui);
      for (const it of p.items) { const x = products.get(it.product_id); x && (x.stock -= Number(it.qty)); }
      const cr = (p.payments || []).find((x) => x.method === 'credit');
      const cu = cr && customers.get(p.customer_id);
      if (cu) {
        cu.bal += pesos(cr.amount_centavos);
        cu.hasAcct = true;
        credit.push({ id: o.op_id, cid: cu.id, ts: o.ui?.ts || o.created, kind: 'charge', amt: pesos(cr.amount_centavos), sign: 1, sid: p.id });
      }
    } else if (o.type === 'refund.record' && !src.seen.refunds.has(p.client_txn_id)) {
      const sl = sales.find((x) => x.id === p.sale_id), amt = o.ui ? o.ui.amount : 0;
      let back = 0;
      if (sl) {
        sl.items = sl.items.map((i, k) => ({ ...i, line: i.line || k + 1 }));
        const lines = p.items && p.items.length ? p.items : sl.items.map((i) => ({ line_no: i.line, qty: i.qty - (i.rq || 0) }));
        for (const l of lines) {
          const it = sl.items.find((i) => i.line === l.line_no);
          if (!it) continue;
          it.rq = (it.rq || 0) + Number(l.qty);
          if (p.restock !== false) {
            back += Number(l.qty) * (it.cost || it.price || 0);
            const x = products.get(it.pid);
            x && (x.stock += Number(l.qty));
          }
        }
        const i0 = sales.indexOf(sl);
        sales[i0] = { ...sl, refunded: Math.round(((sl.refunded || 0) + amt) * 100) / 100 };
      }
      refundsDaily.push({ ts: o.ui?.ts || o.created, amt, back, method: p.method || 'cash' });
      if (p.method === 'credit' && sl && sl.cid) {
        const cu = customers.get(sl.cid);
        cu && (cu.bal = Math.max(0, Math.round((cu.bal - amt) * 100) / 100));
        credit.push({ id: o.op_id, cid: sl.cid, ts: o.ui?.ts || o.created, kind: 'refund', amt, sign: -1, sid: p.sale_id });
      }
    } else if (o.type === 'customer.upsert' && o.state === 'pending') {
      const cu = customers.get(p.id);
      if (p.archived) customers.delete(p.id);
      else if (cu) Object.assign(cu, { name: p.name ?? cu.name, phone: p.phone ?? cu.phone, notes: p.notes ?? cu.notes });
      else customers.set(p.id, { id: p.id, name: p.name, phone: p.phone || '', notes: p.notes || '', bal: 0, limit: null, frozen: false, hasAcct: false, created: o.created, upd: o.created });
    } else if (o.type === 'credit_payment.record' && !src.seen.credit_payments.has(p.client_txn_id)) {
      const cu = customers.get(p.customer_id);
      if (cu) cu.bal = Math.max(0, cu.bal - pesos(p.amount_centavos));
      credit.push({ id: o.op_id, cid: p.customer_id, ts: o.ui?.ts || o.created, kind: 'payment', amt: pesos(p.amount_centavos), sign: -1, method: p.method || 'cash', ...(p.reference ? { ref: p.reference } : {}) });
    } else if (o.type === 'expense_category.upsert' && !src.has('expense_categories:' + p.id)) {
      expCats.push({ id: p.id, name: p.name, sort: p.sort });
    } else if (o.type === 'expense.record' && !src.seen.expenses.has(p.client_txn_id)) {
      if (o.ui) expenses.push(o.ui);
    } else if (o.type === 'expense.void' && o.state === 'pending') {
      const e = expenses.find((x) => x.id === p.expense_id);
      e && (e.voided = true);
    } else if (o.type === 'supplier.upsert' && o.state === 'pending') {
      const su = suppliers.get(p.id);
      if (p.archived) suppliers.delete(p.id);
      else if (su) Object.assign(su, { name: p.name ?? su.name, phone: p.phone ?? su.phone, notes: p.notes ?? su.notes });
      else suppliers.set(p.id, { id: p.id, name: p.name, phone: p.phone || '', notes: p.notes || '', created: o.created, pending: true });
    } else if (o.type === 'purchase.record' && !src.seen.purchases.has(p.client_txn_id)) {
      if (o.ui) restocks.push(o.ui);
      for (const it of p.items) {
        const x = products.get(it.product_id);
        if (x) { x.stock += Number(it.qty); it.unit_cost_centavos > 0 && (x.cost = pesos(it.unit_cost_centavos)); }
      }
    }
  }
  for (const x of products.values()) x.stock = Math.max(0, x.stock);

  sales.sort((a, b) => b.ts - a.ts);
  restocks.sort((a, b) => b.ts - a.ts);
  const daily = {};
  for (const x of sales) {
    const d = daily[dayKey(x.ts)] || (daily[dayKey(x.ts)] = { t: 0, p: 0, n: 0 });
    d.t += x.total;
    d.p += x.items.reduce((s, i) => s + (i.price - (i.cost || i.price)) * i.qty, 0);
    d.n += 1;
  }
  for (const r of refundsDaily) {
    const d = daily[dayKey(r.ts)] || (daily[dayKey(r.ts)] = { t: 0, p: 0, n: 0 });
    d.t -= r.amt;
    d.p -= r.amt - r.back;
  }
  // Stable order between syncs (the screen sorts by last update on top of this).
  const plist = [...products.values()].sort((a, b) => (a.created || 0) - (b.created || 0) || a.name.localeCompare(b.name));
  const drawer = buildDrawer(src);
  credit.sort((a, b) => b.ts - a.ts);
  expenses.sort((a, b) => b.ts - a.ts);
  const clist = [...customers.values()].sort((a, b) => a.name.localeCompare(b.name));
  return {
    drawer, refunds: refundsDaily.map((r) => ({ ts: r.ts, amt: r.amt, method: r.method })).sort((a, b) => b.ts - a.ts), customers: clist, credit: credit.slice(0, 1000), expenses: expenses.slice(0, 500), expCats: expCats.map((c) => ({ id: c.id, name: c.name })),
    suppliers: [...suppliers.values()].sort((a, b) => a.name.localeCompare(b.name)),
    products: plist, sales, restocks, daily };
}

/**
 * The cash drawer: the open session (if any) with every peso that went in or
 * out of it, plus the last closed one. Changes this phone hasn't synced yet are
 * counted too; they land in whichever drawer is open when they reach the server,
 * and the outbox goes up in order, so that is the drawer open here.
 */
function buildDrawer(src) {
  const sessions = src.rows('cash_sessions').sort((a, b) => ms(b.opened_at) - ms(a.opened_at));
  const view = (x) => ({
    id: x.id, txn: x.client_txn_id, float: pesos(x.opening_float_centavos), opened: ms(x.opened_at),
    ...(x.status === 'closed'
      ? { closed: ms(x.closed_at), expected: pesos(x.expected_cash_centavos), counted: pesos(x.counted_cash_centavos), diff: pesos(x.difference_centavos) }
      : {}),
  });
  const o0 = sessions.find((x) => x.status === 'open');
  let open = o0 ? { ...view(o0), moves: [] } : null;
  let last = sessions.find((x) => x.status === 'closed');
  last = last ? view(last) : null;
  if (open) {
    for (const m of src.rows('cash_movements')) {
      if (m.session_id === open.id) open.moves.push({ kind: m.kind, amt: pesos(m.amount_centavos), ts: ms(m.occurred_at), ...(m.note ? { note: m.note } : {}) });
    }
  }
  const add = (kind, amt, o, note) => open && amt && open.moves.push({ kind, amt, ts: o.ui?.ts || o.created, pending: true, ...(note ? { note } : {}) });
  for (const o of src.outbox) {
    if (o.state === 'rejected') continue;
    const p = o.payload;
    if (o.type === 'cash_session.open' && !src.seen.cash_sessions.has(p.client_txn_id)) {
      open = { id: null, txn: p.client_txn_id, float: pesos(p.opening_float_centavos || 0), opened: o.created, moves: [], pending: true };
    } else if (o.type === 'cash_session.close' && open && (p.session_id ? p.session_id === open.id : p.session_txn_id === open.txn)) {
      const expected = drawerExpected(open);
      last = { id: open.id, txn: open.txn, float: open.float, opened: open.opened, closed: o.created, expected, counted: pesos(p.counted_cash_centavos), diff: round2(pesos(p.counted_cash_centavos) - expected), pending: true };
      open = null;
    } else if (o.type === 'sale.record' && !src.seen.sales.has(p.client_txn_id)) {
      if (p.cash_tendered_centavos != null) add('sale', o.ui ? o.ui.total : 0, o);
      else for (const x of p.payments || []) x.method === 'cash' && add('sale', pesos(x.amount_centavos), o);
    } else if (o.type === 'credit_payment.record' && !src.seen.credit_payments.has(p.client_txn_id)) {
      (p.method || 'cash') === 'cash' && add('credit_payment', pesos(p.amount_centavos), o);
    } else if (o.type === 'expense.record' && !src.seen.expenses.has(p.client_txn_id)) {
      (p.paid_from || 'cash_drawer') === 'cash_drawer' && add('expense', -pesos(p.amount_centavos), o, p.note);
    } else if (o.type === 'purchase.record' && !src.seen.purchases.has(p.client_txn_id)) {
      (p.paid_from || 'cash_drawer') === 'cash_drawer' && add('purchase', -(o.ui ? o.ui.total : 0), o, p.supplier_name);
    } else if (o.type === 'refund.record' && !src.seen.refunds.has(p.client_txn_id)) {
      (p.method || 'cash') === 'cash' && add('refund', -(o.ui ? o.ui.amount : 0), o);
    } else if (o.type === 'cash.movement' && !src.seen.cash_movements.has(p.client_txn_id)) {
      add(p.kind, (p.kind === 'pay_out' ? -1 : 1) * pesos(p.amount_centavos), o, p.note);
    }
  }
  if (open) open.expected = drawerExpected(open);
  return { open, last };
}
const round2 = (n) => Math.round(n * 100) / 100;
export const drawerExpected = (d) => round2(d.float + d.moves.reduce((t, m) => t + m.amt, 0));
