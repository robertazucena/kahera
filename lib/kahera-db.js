// Kahera database API: thin, typed wrappers over the Supabase RPCs.
// Browser-safe: it receives an already-created supabase-js client that uses the
// PUBLIC anon key; every permission check happens in the database.
//
//   import { createClient } from '@supabase/supabase-js';
//   import { kaheraDb } from './lib/kahera-db.js';
//   const db = kaheraDb(createClient(SUPABASE_URL, SUPABASE_ANON_KEY));
//   await db.recordSale({ store_id, client_txn_id: crypto.randomUUID(), items: [...] });
//
// Not wired into the current UI yet (that is the offline/sync phase).

/** @typedef {import('../types/api').KaheraErrorCode} KaheraErrorCode */

export class KaheraError extends Error {
  /** @param {string} message @param {KaheraErrorCode | string} code @param {string | undefined} sqlstate */
  constructor(message, code, sqlstate) {
    super(message);
    this.name = 'KaheraError';
    this.code = code;
    this.sqlstate = sqlstate;
  }
}

/** Turn a PostgREST error into a KaheraError with a stable `code`. */
export function toKaheraError(error) {
  const m = /^kahera:([a-z_]+):\s*(.*)$/.exec(error?.message ?? '');
  return new KaheraError(m ? m[2] : error?.message ?? 'Unknown error', m ? m[1] : error?.code, error?.code);
}

/** @param {import('@supabase/supabase-js').SupabaseClient} supabase */
export function kaheraDb(supabase) {
  const call = async (fn, args) => {
    const { data, error } = await supabase.rpc(fn, args);
    if (error) throw toKaheraError(error);
    return data;
  };
  const p = (fn) => (input) => call(fn, { p: input });

  return {
    // Stores & members
    /** @returns {Promise<import('../types/api').Store>} */
    /** Requires a verified email. Fields: name, owner_name, phone, email, address_line, barangay, city,
     *  province, postal_code, business_name, tin, logo_style, logo_variant. */
    createStore: p('create_store'),
    myStores: () => call('my_stores', {}),
    listStoreMembers: (store_id) => call('list_store_members', { p_store_id: store_id }),
    inviteStoreMember: (store_id, email, role) =>
      call('invite_store_member', { p_store_id: store_id, p_email: email, p_role: role }),
    revokeStoreInvitation: (invitation_id) => call('revoke_store_invitation', { p_invitation_id: invitation_id }),
    myInvitations: () => call('my_invitations', {}),
    respondToInvitation: (invitation_id, accept) =>
      call('respond_to_invitation', { p_invitation_id: invitation_id, p_accept: accept }),
    leaveStore: (store_id) => call('leave_store', { p_store_id: store_id }),
    adminListStores: () => call('admin_list_stores', {}),
    updateStoreMember: (store_id, user_id, { role, status } = {}) =>
      call('update_store_member', { p_store_id: store_id, p_user_id: user_id, p_role: role, p_status: status }),

    // Catalog
    /** @type {(i: import('../types/api').CreateProductInput) => Promise<import('../types/api').Product>} */
    createProduct: p('create_product'),
    /** @type {(i: import('../types/api').UpdateProductInput) => Promise<import('../types/api').Product>} */
    updateProduct: p('update_product'),
    /** @type {(i: import('../types/api').UpsertCustomerInput) => Promise<object>} */
    upsertCustomer: p('upsert_customer'),
    /** @type {(i: import('../types/api').UpsertSupplierInput) => Promise<object>} */
    upsertSupplier: p('upsert_supplier'),
    /** @type {(i: import('../types/api').UpsertCategoryInput) => Promise<object>} */
    upsertCategory: p('upsert_category'),
    upsertExpenseCategory: p('upsert_expense_category'),

    // Inventory
    /** @type {(i: import('../types/api').AdjustStockInput) => Promise<import('../types/api').AdjustStockResult>} */
    adjustStock: p('adjust_stock'),

    // Sales
    /** @type {(i: import('../types/api').RecordSaleInput) => Promise<import('../types/api').RecordSaleResult>} */
    recordSale: p('record_sale'),
    /** @type {(i: import('../types/api').RecordRefundInput) => Promise<import('../types/api').RecordRefundResult>} */
    recordRefund: p('record_refund'),

    // Money
    /** @type {(i: import('../types/api').RecordExpenseInput) => Promise<import('../types/api').RecordExpenseResult>} */
    recordExpense: p('record_expense'),
    voidExpense: (store_id, expense_id, reason) => call('void_expense', { p_store_id: store_id, p_expense_id: expense_id, p_reason: reason }),
    /** @type {(i: import('../types/api').RecordCreditPaymentInput) => Promise<import('../types/api').RecordCreditPaymentResult>} */
    recordCreditPayment: p('record_credit_payment'),
    /** @type {(i: import('../types/api').RecordPurchaseInput) => Promise<import('../types/api').RecordPurchaseResult>} */
    recordPurchase: p('record_purchase'),
    openCashSession: p('open_cash_session'),
    closeCashSession: p('close_cash_session'),
    recordCashMovement: p('record_cash_movement'),

    // Offline sync
    registerDevice: (store_id, device_id, { name, platform, app_version } = {}) =>
      call('register_device', { p_store_id: store_id, p_device_id: device_id, p_name: name, p_platform: platform, p_app_version: app_version }),
    revokeDevice: (store_id, device_id) => call('revoke_device', { p_store_id: store_id, p_device_id: device_id }),
    /** @type {(store_id: string, device_id: string, ops: import('../types/api').SyncOp[]) => Promise<import('../types/api').SyncPushResult>} */
    syncPush: (store_id, device_id, ops) => call('sync_push', { p_store_id: store_id, p_device_id: device_id, p_ops: ops }),
    /** @type {(store_id: string, cursor?: string | null, limit?: number) => Promise<import('../types/api').SyncPullResult>} */
    syncPull: (store_id, cursor = null, limit = 500) => call('sync_pull', { p_store_id: store_id, p_cursor: cursor, p_limit: limit }),
    syncAck: (store_id, device_id, cursor) => call('sync_ack', { p_store_id: store_id, p_device_id: device_id, p_cursor: cursor }),

    // Platform admin (the database rejects these for everyone else)
    adminSetStoreStatus: (store_id, status, reason) => call('admin_set_store_status', { p_store_id: store_id, p_status: status, p_reason: reason }),
    adminRecordManualPayment: (store_id, plan_id, method, reference, amount_centavos) =>
      call('admin_record_manual_payment', { p_store_id: store_id, p_plan_id: plan_id, p_method: method, p_reference: reference, p_amount_centavos: amount_centavos }),
    adminUpdateSupportCase: (case_id, status, assigned_to) =>
      call('admin_update_support_case', { p_case_id: case_id, p_status: status, p_assigned_to: assigned_to }),
  };
}
