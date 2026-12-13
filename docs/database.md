# Kahera database

Postgres on Supabase. The database itself enforces every rule: store isolation, roles, money math and duplicate prevention. The frontend is never trusted. Source of truth: `supabase/migrations/` (applied in filename order).

## Conventions

| Rule | How |
| --- | --- |
| Primary keys | `uuid`. Rows created offline send a client-generated id. |
| Store scoping | Every business table has `store_id` plus `UNIQUE (store_id, id)`. Child tables use **composite foreign keys** `(store_id, x_id)`, so a row can never point at another store's data. |
| Money | `bigint` **centavos** (₱20.00 = `2000`). No floats anywhere. |
| Quantities | `numeric(12,3)`: whole numbers unless the unit `allows_fraction` (kg). |
| Timestamps | `created_at`, `updated_at` (server), `occurred_at` (device clock, when it really happened; accepted within 60 days back / 10 minutes ahead). |
| Sync cursor | `row_xid xid8`: the id of the transaction that last wrote the row. Set by trigger. |
| Permanent records | Sales, sale items/payments, refunds, stock movements, utang ledger, utang payments, purchases, cash movements, expenses, audit logs and sync operations **cannot be deleted**, and only listed status columns can change (`private.guard_permanent`). This holds even for the superuser. Corrections are new rows: a refund, a void, an adjustment. |
| Archival | Master data (products, categories, units, customers, suppliers, expense categories) is archived with `archived_at`, never deleted. |
| Idempotency | Every write operation takes a `client_txn_id` (unique per store). Sending it again returns the first result with `duplicate: true`. |
| New functions | Supabase lets `anon` execute every new function by default. A migration that adds one must `revoke all ... from public, anon, authenticated` and grant only what's needed (see `20261204001200_function_grants.sql`). |

## Tables

| Domain | Table | Purpose |
| --- | --- | --- |
| Identity | `profiles` | One per login (name, phone, language). Created by trigger on sign-up. |
| | `stores` | The sari-sari store. `code` like `KH-7QXM` (same alphabet as the app). |
| | `store_members` | Who can use a store, with role `owner` / `manager` / `cashier`. One owner per store. |
| | `platform_admins` | Kahera staff. Granted by SQL only. |
| Products | `units` | pc, pack, sachet, bottle, can, cup, bar, kg, box (seeded per store). |
| | `categories` | Seeded with the app's 14 categories. |
| | `products` | Price and cost in centavos, low-stock level, barcode, image path. |
| Inventory | `stock_movements` | **The stock ledger.** Every change: opening, sale, refund, purchase, adjustment, waste, count. |
| | `inventory_balances` | `on_hand` per product, kept equal to the ledger sum by trigger. May go negative (an offline phone sold stock that was never recorded); the app shows 0 and suggests a count. |
| Sales | `sales` | One per checkout. Checks `total = subtotal − discount` and `paid − change = total`. |
| | `sale_items` | Snapshot of name, unit, price and cost at sale time. |
| | `sale_payments` | Split payments: cash (with tendered), GCash, BPI (Maya on older sales), card, bank, credit (utang). |
| | `refunds`, `refund_items` | Partial or full. A sale discount is shared out in proportion; a full refund returns exactly the rest. |
| Customers | `customers` | |
| | `credit_accounts` | Utang account per customer: optional limit, cached balance (≥ 0), open/frozen/closed. |
| | `credit_transactions` | **The utang ledger** (charge +, payment −, refund −, adjustment ±). Balance = sum. |
| | `credit_payments` | Money received against utang. |
| Financial | `expense_categories`, `expenses` | Expenses are voided (with a reason), never edited. |
| | `cash_sessions` | The cash drawer: opening float, expected vs counted at close, difference. One open per store. |
| | `cash_movements` | Every peso into or out of the drawer (sale, refund, expense, utang payment, purchase, pay in/out). |
| Purchasing | `suppliers`, `purchases`, `purchase_items` | Restocks. Adds stock and updates product cost. |
| Subscriptions | `plans` | trial (14 d, ₱0), monthly (₱249), yearly (₱2,490). |
| | `subscriptions` | One per store. **Only server code writes it.** |
| | `payment_transactions` | Checkout → paid. Unique provider ids; a paid row can't be rewritten. |
| | `webhook_events` | Raw gateway webhooks (unique per provider event id). Service role only. |
| Offline | `devices` | Each phone/browser, registered per store; the owner can revoke one. |
| | `sync_operations` | Every pushed offline operation and its result. Unique `(store_id, client_op_id)`. |
| | `sync_checkpoints` | Last pull cursor per device (for support). |
| Admin | `audit_logs` | Refunds, voids, stock adjustments, price changes, member changes, cash variances, admin actions. |
| | `support_cases` | Store → Kahera support tickets. |

## Who can do what

The database enforces this table with RLS policies, column grants and checks inside each operation.

| Action | Cashier | Manager | Owner | Platform admin |
| --- | :-: | :-: | :-: | :-: |
| See products, stock, sales, customers, utang | ✔ | ✔ | ✔ | ✔ (all stores) |
| Record a sale, collect utang payment, open/close drawer | ✔ | ✔ | ✔ | ✘ |
| Add customers | ✔ | ✔ | ✔ | ✘ |
| Edit products, prices, categories, suppliers | ✘ | ✔ | ✔ | ✘ |
| Refund, restock, adjust stock, record expense | ✘ | ✔ | ✔ | ✘ |
| See expenses, sync log, support cases | ✘ | ✔ | ✔ | ✔ |
| Void expense, manage members, revoke devices | ✘ | ✘ | ✔ | ✘ |
| See billing and audit log | ✘ | ✘ | ✔ | ✔ |
| Edit store name/contact/photo | ✘ | ✘ | ✔ | ✘ |
| Pause a store, record manual payment, handle support | ✘ | ✘ | ✘ | ✔ |
| Change subscription / mark paid | ✘ | ✘ | ✘ | server only |
| Delete anything | ✘ | ✘ | ✘ | ✘ |

Launch is **owner-only**. The cashier and manager roles exist and are tested, but the UI won't offer them yet.

A store that is **paused** (`stores.status = 'suspended'`) or whose plan ended **more than 3 days ago** stays readable but rejects writes. Offline operations that *happened* before that point are still accepted for 7 more days, so a phone that was offline over the expiry date doesn't lose sales.

## Operations (RPC)

Call these through `supabase.rpc(...)`, or the wrapper `lib/kahera-db.js`. Payload and result shapes are in `types/api.ts`. Each one runs in a single transaction: it writes everything or nothing.

| Function | Who | What it does atomically |
| --- | --- | --- |
| `create_store(p jsonb)` | signed-in user with a **verified email** (max 5 stores) | store + owner membership + settings row + 14-day trial + default units, categories, expense categories |
| `my_stores()` | signed-in user | the user's active stores with role, settings and subscription |
| `invite_store_member(store, email, role)` / `revoke_store_invitation(id)` | owner | invite by email as manager/cashier (7 days); cancel |
| `my_invitations()` / `respond_to_invitation(id, accept)` | the invitee (verified email must match) | list / accept / decline |
| `list_store_members(store)` | owner, manager | members with names and emails |
| `update_store_member(...)` / `leave_store(store)` | owner / manager, cashier | change role, remove, add back / leave |
| `admin_list_stores()` | platform admin | every store with owner email, subscription, payments |
| `create_product(p)` / `update_product(p)` | owner, manager | product (+ opening stock movement); price changes are audited |
| `upsert_customer` / `upsert_supplier` / `upsert_category` / `upsert_expense_category` | see table above | create or edit by id (used by offline sync) |
| `adjust_stock(p)` | owner, manager | adjustment, waste or stock count → stock movement + audit |
| `record_sale(p)` | all roles | sale + items + payments + stock out + utang charge (limit-checked) + drawer cash |
| `record_refund(p)` | owner, manager | refund + items + sale status + stock back + utang credit or drawer cash out + audit |
| `record_expense(p)` / `void_expense(store, id, reason)` | owner+manager / owner | expense + drawer cash out; void puts drawer cash back |
| `record_credit_payment(p)` | all roles | utang payment + ledger + drawer cash in; rejects overpayment |
| `record_purchase(p)` | owner, manager | restock + items + stock in + new cost + drawer cash out |
| `open_cash_session` / `close_cash_session` / `record_cash_movement` | all / all / owner+manager | drawer float, count and difference (audited), pay in/out |
| `register_device` / `revoke_device` | all / owner | device registry |
| `sync_push(store, device, ops[])` | all roles | apply up to 200 queued offline operations (below) |
| `sync_pull(store, cursor, limit)` | all roles | changed rows since cursor (below) |
| `sync_ack(store, device, cursor)` | all roles | record the device's checkpoint |
| `admin_set_store_status`, `admin_record_manual_payment`, `admin_update_support_case` | platform admin | pause/resume a store, record cash or bank payments, handle tickets |
| `service_create_payment`, `service_apply_payment`, `service_mark_past_due` | service role only (Edge Functions) | checkout row, verified webhook → paid + plan extended (idempotent; rejects a wrong amount), daily lapse job |

Errors look like `kahera:<code>: <English message>`. `lib/kahera-db.js` turns them into `KaheraError` with a `.code` the UI can translate (full list in `types/api.ts`).

## Offline sync protocol

**Push.** The phone keeps an outbox. Each entry is `{client_op_id, type, payload}`, where the payload has its own `client_txn_id`. `sync_push` runs every op in its own sub-transaction and answers per op:

- `applied`: done. Drop it from the outbox.
- `rejected`: a permanent problem (e.g. `over_refund`). Show it to the owner and drop it. Replays return the same answer.
- `retry`: temporary (plan expired, store paused, lock timeout). Keep it and try later. Nothing is recorded.

The server always overrides `store_id` and `device_id` from the call, so a payload can't target another store. Sending the same batch twice is safe.

**Pull.** `sync_pull(store, cursor, limit)` returns `{changes:[{table,row}], cursor, has_more}`. Upsert each row locally by id, save the cursor, and call again while `has_more` is true. Results are filtered by RLS (a cashier never receives expenses) and paged in a stable order, so every changed row arrives exactly once.

The cursor is gap-free: it never moves past a transaction that is still running, so a slow sale that commits late is not skipped. (A cursor based on timestamps or a sequence would miss it.)

## Known limitations

- **Concurrent-transaction case of `sync_pull` isn't covered by the automated tests.** PGlite runs a single connection, so the "slow transaction commits after a faster one" case can't be reproduced in this test setup. The logic is standard Postgres snapshot behaviour; verify it once against a real Supabase instance (see environment.md).
- **A stock count that finds no difference writes no row.** Replaying the same count later (outside `sync_push`, which de-duplicates) could re-apply a difference if stock moved in between.
- **Sale prices come from the device** (the price shown at the counter, which may be an offline price). Cost always comes from the server, so profit can't be faked. Price changes are audited.
- **The tests run on PGlite (Postgres 19), while Supabase runs Postgres 17**, and Supabase's `auth`/`storage` schemas are simulated (`tests/db/supabase-stub.sql`). The migrations only use features available since Postgres 13, but the first `supabase db push` is the real proof.
- **Phone numbers are stored as typed** (digits, optional `+`). No country normalisation yet.
