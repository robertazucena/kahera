// Request/response shapes for Kahera's database operations (RPC).
// The database receives these as one jsonb argument `p`; these types are the
// contract. All money is integer centavos (₱20.00 = 2000). All ids are UUIDs.
// `client_txn_id` is generated once on the device when the action happens and
// reused on every retry: the server records the action at most once.

import type { Tables } from './database';

export type Uuid = string;
export type Centavos = number;
/** ISO-8601 timestamp from the device clock (when the action really happened). */
export type IsoTime = string;
export type PaymentMethod = 'cash' | 'gcash' | 'maya' | 'card' | 'bank' | 'credit';

interface StoreScoped {
  store_id: Uuid;
  device_id?: Uuid;
  occurred_at?: IsoTime;
}
interface Idempotent extends StoreScoped {
  client_txn_id: Uuid;
}

/** Every write returns this flag: true means "already recorded earlier; nothing new was written". */
export interface Dedupe {
  duplicate: boolean;
}

// ---------------------------------------------------------------- catalog
export interface CreateProductInput extends StoreScoped {
  id?: Uuid;                     // send a client-generated id when offline
  name: string;
  price_centavos: Centavos;
  cost_centavos?: Centavos;
  unit_id?: Uuid;
  unit_code?: 'pc' | 'pack' | 'sachet' | 'bottle' | 'can' | 'cup' | 'bar' | 'kg' | 'box' | string;
  category_id?: Uuid | null;
  sku?: string;
  barcode?: string;
  low_stock_qty?: number;
  track_stock?: boolean;
  image_path?: string;
  icon?: string;
  opening_qty?: number;
}
export interface UpdateProductInput extends StoreScoped {
  id: Uuid;
  name?: string;
  price_centavos?: Centavos;
  cost_centavos?: Centavos;
  unit_id?: Uuid;
  category_id?: Uuid | null;
  sku?: string | null;
  barcode?: string | null;
  low_stock_qty?: number;
  track_stock?: boolean;
  image_path?: string | null;
  icon?: string | null;
  archived?: boolean;
}
export interface UpsertCustomerInput extends StoreScoped { id?: Uuid; name?: string; phone?: string | null; address?: string | null; notes?: string | null; archived?: boolean }
export interface UpsertSupplierInput extends StoreScoped { id?: Uuid; name?: string; phone?: string | null; notes?: string | null; archived?: boolean }
export interface UpsertCategoryInput extends StoreScoped { id?: Uuid; name?: string; sort?: number; archived?: boolean }

// ---------------------------------------------------------------- inventory
export type AdjustStockInput = Idempotent & { product_id: Uuid; note?: string } & (
  | { reason?: 'adjustment'; qty_delta: number }
  | { reason: 'waste'; qty_delta: number }        // always reduces stock
  | { reason: 'count'; counted_qty: number }       // sets stock to what was counted
);
export interface AdjustStockResult extends Dedupe { movement_id: Uuid | null; on_hand: number }

// ---------------------------------------------------------------- sales
export interface SaleItemInput {
  product_id: Uuid;
  qty: number;                          // up to 3 decimals; whole numbers unless the unit allows fractions
  unit_price_centavos?: Centavos;       // price shown at the counter; defaults to the product price
  discount_centavos?: Centavos;
  name?: string;                        // receipt name; defaults to the product name
}
export interface SalePaymentInput {
  method: PaymentMethod;
  amount_centavos: Centavos;            // part of the total this payment covers
  tendered_centavos?: Centavos;         // cash only: what the customer handed over
  reference?: string;
}
export interface RecordSaleInput extends Idempotent {
  id?: Uuid;
  items: SaleItemInput[];
  payments?: SalePaymentInput[];        // omit for a plain cash sale
  cash_tendered_centavos?: Centavos;    // shortcut for a plain cash sale
  discount_centavos?: Centavos;
  customer_id?: Uuid;                   // required when a payment uses 'credit' (utang)
  note?: string;
}
export interface RecordSaleResult extends Dedupe { sale_id: Uuid; total_centavos: Centavos; change_centavos: Centavos }

export interface RecordRefundInput extends Idempotent {
  sale_id: Uuid;
  reason: string;
  items?: { sale_item_id: Uuid; qty: number }[];   // omit to refund everything left
  method?: PaymentMethod;                          // 'credit' lowers the customer's utang
  restock?: boolean;                               // default true
}
export interface RecordRefundResult extends Dedupe { refund_id: Uuid; amount_centavos: Centavos }

// ---------------------------------------------------------------- money
export interface RecordExpenseInput extends Idempotent {
  amount_centavos: Centavos;
  category_id?: Uuid;
  paid_from?: 'cash_drawer' | 'owner_pocket' | 'gcash' | 'maya' | 'bank' | 'other';
  payee?: string;
  note?: string;
  receipt_path?: string;
}
export interface RecordExpenseResult extends Dedupe { expense_id: Uuid }

export interface RecordCreditPaymentInput extends Idempotent {
  customer_id: Uuid;
  amount_centavos: Centavos;
  method?: 'cash' | 'gcash' | 'maya' | 'bank' | 'other';
  reference?: string;
  note?: string;
}
export interface RecordCreditPaymentResult extends Dedupe { credit_payment_id: Uuid; balance_centavos: Centavos }

export interface RecordPurchaseInput extends Idempotent {
  items: { product_id: Uuid; qty: number; unit_cost_centavos: Centavos }[];
  supplier_id?: Uuid;
  supplier_name?: string;
  reference?: string;
  paid_from?: 'cash_drawer' | 'owner_pocket' | 'gcash' | 'maya' | 'bank' | 'credit' | 'other';
}
export interface RecordPurchaseResult extends Dedupe { purchase_id: Uuid; total_centavos?: Centavos }

export interface OpenCashSessionInput extends Idempotent { opening_float_centavos?: Centavos }
export interface CloseCashSessionInput extends StoreScoped { session_id: Uuid; counted_cash_centavos: Centavos; note?: string }
export interface CashMovementInput extends Idempotent { kind: 'pay_in' | 'pay_out'; amount_centavos: Centavos; note?: string }

// ---------------------------------------------------------------- offline sync
export type SyncOpType =
  | 'sale.record' | 'refund.record' | 'expense.record' | 'expense.void' | 'credit_payment.record'
  | 'purchase.record' | 'stock.adjust' | 'product.create' | 'product.update' | 'customer.upsert'
  | 'supplier.upsert' | 'category.upsert' | 'expense_category.upsert'
  | 'cash_session.open' | 'cash_session.close' | 'cash.movement';

export interface SyncOp {
  client_op_id: Uuid;                   // the outbox entry id
  type: SyncOpType;
  payload: Record<string, unknown>;     // the operation's input WITHOUT store_id/device_id (the server adds them)
}
export interface SyncOpResult {
  client_op_id: Uuid;
  /** applied: done. rejected: permanent, show the user and drop. retry: keep in the outbox and try later. */
  status: 'applied' | 'rejected' | 'retry';
  duplicate?: boolean;
  result?: unknown;
  error_code?: string;
  error_message?: string;
}
export interface SyncPushResult { results: SyncOpResult[] }

export type SyncTable =
  | 'stores' | 'store_members' | 'subscriptions' | 'units' | 'categories' | 'products' | 'inventory_balances'
  | 'stock_movements' | 'customers' | 'credit_accounts' | 'credit_transactions' | 'credit_payments'
  | 'sales' | 'sale_items' | 'sale_payments' | 'refunds' | 'refund_items' | 'suppliers' | 'purchases'
  | 'purchase_items' | 'expense_categories' | 'expenses' | 'cash_sessions' | 'cash_movements' | 'devices';

export interface SyncPullResult {
  changes: { table: SyncTable; row: Record<string, unknown> }[];   // upsert each row locally by id
  cursor: string;                                                  // store it; send it next time
  has_more: boolean;                                               // true: call again right away
}

/** Error codes the database raises (message format "kahera:<code>: ..."). */
export type KaheraErrorCode =
  | 'not_authenticated' | 'forbidden' | 'store_not_found' | 'store_suspended' | 'subscription_expired'
  | 'missing_client_txn_id' | 'bad_timestamp' | 'bad_amount' | 'bad_qty' | 'bad_payment' | 'bad_role' | 'bad_plan'
  | 'empty_sale' | 'too_many_items' | 'product_not_found' | 'customer_not_found' | 'customer_required'
  | 'payment_mismatch' | 'insufficient_cash' | 'credit_frozen' | 'credit_limit_exceeded'
  | 'sale_not_found' | 'sale_item_not_found' | 'already_refunded' | 'over_refund' | 'nothing_to_refund'
  | 'reason_required' | 'no_credit_account' | 'credit_balance_too_low' | 'overpayment'
  | 'session_open' | 'no_open_session' | 'empty_purchase' | 'unit_not_found' | 'id_conflict'
  | 'user_not_found' | 'already_member' | 'owner_locked' | 'store_limit' | 'not_found'
  | 'device_not_registered' | 'device_revoked' | 'bad_batch' | 'unknown_op'
  | 'permanent_record' | 'immutable_key' | 'invalid_transition';

export type Store = Tables<'stores'>;
export type Product = Tables<'products'>;
