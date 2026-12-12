# Offline data and sync (Phase 03)

The phone is the source of truth during the day; the server is the source of
truth for the record. Selling never waits on the network.

| Piece | Where |
|---|---|
| Sync engine (Dexie database, outbox, push/pull, Realtime ping) | `src/sync.js` |
| Hooks into the screens (sale, product add/edit/delete, sample items, restock, status pill, sign-out, import) | `src/app.js`, block "PHASE 03" |
| App shell offline (service worker, manifest, "Update" bar) | `vite.config.js` (vite-plugin-pwa), `src/main.js` |

## How a change travels

1. The screen changes its in-memory data as before, and the matching operation
   (`sale.record`, `product.create`, `product.update`, `stock.adjust`,
   `purchase.record`, `category.upsert`) goes into the **outbox** (IndexedDB).
2. Within a moment, or when signal returns (online event, app focus, every 30 s),
   the outbox drains in order through `sync_push`, in batches of 100. Each op has a
   `client_op_id`; sales, restocks and stock changes also have a `client_txn_id`, so a
   retry after a lost reply is applied once.
3. `sync_pull` brings back every row changed since this phone's cursor (including
   other phones' sales). A Realtime broadcast on `kahera-store:<store id>` tells the
   other phones to pull at once.
4. The screen is rebuilt from **server rows + outbox ops not yet echoed back**, so a
   sale never shows twice or disappears in between.

Outbox states: `pending` → `sent` (accepted, waiting for its rows) → removed.
`rejected` = the server refused it for good (e.g. a cashier adding a product). It is
shown as a red "N changes not saved" pill; tapping it explains why.

## Status pill (store header)

| Pill | Meaning |
|---|---|
| Synced | Everything on this phone is on the server |
| Syncing… / Syncing N… | Sending now |
| Saved on this phone · N to sync / Offline | No signal; N changes waiting |
| Not synced yet | Last attempt failed; retrying |
| N changes not saved | The server refused something; tap for details |

## Rules

- **Stock** is the server's `inventory_balances`; editing the stock number in the
  product form sends a `stock.adjust` with the difference. Two phones selling the
  same item offline both count.
- **Sign-out** sends anything pending first. If it can't (no signal), the first tap
  warns; a second tap signs out and discards it. Signing out removes the account's
  store data from the phone. An expired session keeps it, so nothing is lost.
- **Demo store** stays local, with no account.
- **Products from before accounts** (PIN stores saved on the phone) are offered on
  "Your stores": *Copy into <store>* creates them in the account with their stock and
  photos. Products with the same name are skipped. Past sales stay on the phone.
- **New version**: the service worker never swaps the app mid-sale; an "Update" bar
  appears and the app reloads only when tapped.

## Tests

| Command | What |
|---|---|
| `npm run test:sync` | Engine against a fake server: offline sales, two phones, app killed mid-sync, rejected op, network failure, categories, forget |
| `npm run test:staging` | Against staging (needs `SUPABASE_SECRET_KEY` and `SUPABASE_DB_PASSWORD`, see environment.md): smoke test, three phones (2 owners + cashier) selling offline at once, and the browser test (production build, offline reload, second phone live update, import, sign-out) |

## Known limits

- **Product photos stay on the phone** that took them (not uploaded yet).
- **First sync downloads the store's whole history.** Fine for a sari-sari store's
  volume; paging by date can come later.
- **Cashiers and costs:** `sync_pull` leaves every cost out for cashiers (product
  costs, item costs on sales, stock movements and restocks, restock totals), so a
  cashier's phone never stores them, and the Products screen is read-only for them
  without the Cost column or stock value (migration `20261210000200`). The reply
  carries `view` ('full' or 'cashier'); when it changes, the phone deletes its copy
  and downloads the store again. A cashier could still read costs straight from the
  REST API with their login (RLS is per row, not per column); closing that needs the
  costs moved to an owner/manager-only table. Test: `tests/e2e/cashier.e2e.mjs`.
- Realtime pings use a public broadcast channel named by store id. It carries no
  data, only "something changed".

## GCash and Maya at the counter

The till has a **Cash / GCash / Maya** choice. For GCash or Maya the customer pays
the store's own wallet: the cashier taps **Show GCash QR** (the store's QR, uploaded
in Settings → GCash and Maya by the owner or a manager) and may type the
reference number from the customer's confirmation. Kahera only records how the sale
was paid (`sale_payments.method`, `reference`); no money passes through Kahera and
there are no fees.

- QR images: `store-photos/<store_id>/qr-<method>-<time>.jpg`, cached on each phone so
  they show offline. Uploading or removing needs signal.
- The dashboard shows today's split (Cash · GCash · Maya) when any non-cash sale exists;
  recent sales and the sale detail show the method and reference.
- Test: `node tests/e2e/gcash.e2e.mjs` (part of `npm run test:staging`).

Plan payments (owners paying Kahera through PayMongo) are separate: Phase 04.

## Utang, customers and expenses

- **Utang at the till:** a fourth payment choice, *Utang*. Pick or type a customer; a new name is created on the spot (`customer.upsert`). The sale goes up as `sale.record` with `customer_id` and one `credit` payment. Checkout is blocked if it would pass the customer's limit; the server checks the limit again.
- **Utang tab** (everyone, including cashiers): total owed, who owes, payments this month, and each customer's history. *Record payment* sends `credit_payment.record` (cash, GCash or Maya, with an optional reference). It works offline, and the balance drops right away.
- **Utang limit** (owners and managers): saved straight to `credit_accounts`, so it needs a connection and an existing utang account (created on the first utang sale).
- **Expenses tab** (owners and managers): `expense.record` using the store's expense categories (created with the store; a new name is added with `expense_category.upsert`). Shows this month's expenses next to the estimated profit from sales. Only owners can remove an expense (`expense.void`; the server keeps it, marked voided).
- `buildStore` adds `customers`, `credit`, `expenses` and `expCats`; unsynced ops are shown on top of them like sales.
- Test: `tests/e2e/utang.e2e.mjs` (part of `npm run test:staging`).

## Cash drawer

- A button in the top bar on every screen (cloud stores): **Open drawer**, or **Drawer ₱X** while it's open, showing the cash that should be in it.
- **Open:** enter the starting cash (suggested from the last count). `cash_session.open`. One open drawer per store; if another phone opened one first, the op is rejected with "Another phone already opened the drawer."
- **While open,** the server puts these into the drawer: cash sales, utang paid in cash, expenses and restocks *paid from the cash drawer*, and cash added or taken out (`cash.movement`, owners/managers, reason required). GCash, Maya and utang sales don't count. Restock asks "Paid from" while a drawer is open.
- **Close:** count the cash; the screen shows *Exact*, *Short by* or *Over by* while typing. `cash_session.close` names the drawer by `session_id`, or by `session_txn_id` when it was opened offline and has no server id yet (migration `20261209000100`). The server works out the expected amount itself and logs a difference to the audit log.
- Offline: the whole day (open, sell, close) works offline; `buildDrawer` in `src/sync.js` counts unsynced ops in outbox order.
- Phones: the bottom bar shows at most 5 buttons; Restock, Expenses and Settings move under **More** for owners and managers.
- Test: `tests/e2e/drawer.e2e.mjs` (part of `npm run test:staging`), including a 375px phone layout check.

## Refunds and returns

- Owners and managers see **Refund or return** in a sale's details (Dashboard → Recent sales). Pick how many of each item come back (all by default), whether they go back in stock, how the money goes back (defaults to how it was paid; utang sales default to *Take off utang*), and a reason.
- `refund.record` names items by `line_no` (their place in the sale), so a sale rung up offline can be refunded before it syncs (migration `20261209000200`). Phones now keep `line` on each sale item.
- The server prices the refund (sharing out any sale discount; a full refund returns exactly what is left). The phone shows the same amount and updates stock, the sale, today's totals (sales down by the amount; profit down by the amount less the cost of what went back on the shelf), the drawer (cash refunds) and the customer's utang right away.
- Taking a refund off utang is blocked when it is more than the customer owes; give it back in cash instead.
- Test: `tests/e2e/refund.e2e.mjs` (part of `npm run test:staging`).

## Sales history

- Dashboard → Recent sales → **See all** opens every sale on this phone, newest first, grouped by day with each day's count and total. Ranges: Today, Yesterday, 7 days, 30 days, All, or a picked day. Payment filter: Cash, GCash, Maya, Utang, Refunded. Search matches item names, customer names, reference numbers and amounts (`₱55`, `55.00`). 50 at a time, then **Show more**.
- Tapping a sale opens the same details as before, so old sales can be refunded from here.
- Cloud stores now keep every synced sale in the phone's store (no more 400-sale cap in `buildStore`); the calendar's day view lists every receipt for the day (no more 30 cap). The demo store still keeps its most recent 400 sales.
- Test: `tests/e2e/history.e2e.mjs` (part of `npm run test:staging`). It seeds 450 older sales, including 40 on one day 35 days ago.

## Reports and end-of-day summary

- Dashboard → Best sellers → **Reports** (owners and managers). Ranges: Today, Yesterday, 7 days, 30 days, This month, or a picked day.
- Totals: sales and est. profit (from the daily totals, so refunds count on the day they happen), expenses, and what is left after expenses.
- **Products:** every product sold in the range, net of returned items, ranked by sales, profit or quantity, with margin and how many days the stock lasts at that pace. Products with no cost are marked *No cost set* and count ₱0 profit, the same as the dashboard.
- **Not selling:** products in stock that sold nothing in the range, with the money tied up in them (stock × cost, or × price when there is no cost) and when each last sold.
- **End-of-day summary** (Dashboard → *End of day*, or the button in Reports; for a picked day or Yesterday it shows that day): sales, refunds, net sales, est. profit, expenses, left after expenses; money in by Cash, GCash, Maya, sold on utang and utang paid back; the cash drawer if it was closed that day (or is open today); top 5 items. **Share** sends it as plain text (the phone's share sheet, e.g. Messenger or Viber), in the app's language; **Copy** puts it on the clipboard.
- The phone's store now has `refunds` (`{ts, amt, method}`) for the summary.
- Fix: a restocked refund of an item with no cost now leaves est. profit alone (the sale counted ₱0 profit for it), instead of taking the full price off.
- Test: `tests/e2e/reports.e2e.mjs` (part of `npm run test:staging`).

## Hosting (Cloudflare Pages)

- Live: https://kahera.co (production data; https://kahera.pages.dev serves the same site). Cloudflare Pages project `kahera`, connected to github.com/robertazucena/kahera; every push to `main` deploys, other branches get preview copies on staging data.
- Variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (publishable) plus `NODE_VERSION=22`. Never a secret key or DB password.
- `public/_headers`: `sw.js` and the manifest never cached (so phones see updates), hashed assets cached for a year, basic security headers. Pages serves `index.html` for unknown paths on its own.
- Browser tests can run against a deployed preview: `APP_URL=https://<branch>.kahera.pages.dev/ node tests/e2e/refund.e2e.mjs` (previews use staging; never point tests at the production site).
- Vercel (kahera.vercel.app) was used for testing until 2026-12-12 and is deleted.

## Cleanup (2026-12-10)

- Creating a category, expense category, customer or supplier without optional
  columns now gets the column defaults (e.g. `sort` = 0) instead of NULL
  (migration `20261210000100`).
- Browser tests wait up to 45 s per step and save `tests/e2e/.out/failure-N.png`
  of every open page when something fails.

## Suppliers

- Restock tab → **Suppliers** (owners and managers): name, mobile number (Call / Text) and notes; how much was spent there this month and all time, the last purchase, what is usually bought there and its restocks. **Restock from here** opens the restock form with the supplier filled in. Removing a supplier archives it; its restocks stay.
- The restock form's **Supplier** box suggests saved suppliers; typing a new name adds it as a supplier when the restock is saved (works offline).
- `purchase.record` sends `supplier_id` only once the supplier is on the server, otherwise just `supplier_name`, so a supplier the server turns down (e.g. two phones adding the same name offline) can never make the restock fail.
- The server links restocks by name (migration `20261210000300`): a new restock with a name but no id gets the active supplier of that name; adding or renaming a supplier links unlinked restocks typed with that name (old or new). Restocks stay permanent apart from that one link.
- Reports → **Spending by supplier** for the chosen days.
- Test: `tests/e2e/suppliers.e2e.mjs` (part of `npm run test:staging`).

## Suppliers

- Restock tab → **Suppliers** (owners and managers): name, mobile number (Call / Text) and notes; how much was spent there this month and all time, the last purchase, what is usually bought there and its restocks. **Restock from here** opens the restock form with the supplier filled in. Removing a supplier archives it; its restocks stay.
- The restock form's **Supplier** box suggests saved suppliers; typing a new name adds it as a supplier when the restock is saved (works offline).
- `purchase.record` sends `supplier_id` only once the supplier is on the server, otherwise just `supplier_name`, so a supplier the server turns down (e.g. two phones adding the same name offline) can never make the restock fail.
- The server links restocks by name (migration `20261210000300`): a new restock with a name but no id gets the active supplier of that name; adding or renaming a supplier links unlinked restocks typed with that name (old or new). Restocks stay permanent apart from that one link. Restocks show the supplier's current name.
- Reports → **Spending by supplier** for the chosen days.
- Test: `tests/e2e/suppliers.e2e.mjs` (part of `npm run test:staging`).
