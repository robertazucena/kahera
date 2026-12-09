-- SALES: sales, sale_items, sale_payments, refunds, refund_items.
-- A sale is never edited or deleted. Corrections are refunds.

create table public.sales (
  id                   uuid primary key default gen_random_uuid(),
  store_id             uuid not null references public.stores (id) on delete restrict,
  client_txn_id        uuid not null,
  device_id            uuid,
  cashier_id           uuid references auth.users (id) on delete set null,
  customer_id          uuid,
  cash_session_id      uuid,
  status               text not null default 'completed' check (status in ('completed', 'partially_refunded', 'refunded')),
  subtotal_centavos    bigint not null check (subtotal_centavos >= 0),
  discount_centavos    bigint not null default 0 check (discount_centavos >= 0),
  total_centavos       bigint not null check (total_centavos >= 0),
  paid_centavos        bigint not null check (paid_centavos >= 0),
  change_centavos      bigint not null default 0 check (change_centavos >= 0),
  cost_total_centavos  bigint not null default 0 check (cost_total_centavos >= 0),
  refunded_centavos    bigint not null default 0 check (refunded_centavos >= 0),
  note                 text check (char_length(note) <= 300),
  occurred_at          timestamptz not null default now(),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  row_xid              xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (store_id, client_txn_id),
  foreign key (store_id, customer_id) references public.customers (store_id, id) on delete restrict,
  foreign key (store_id, cash_session_id) references public.cash_sessions (store_id, id) on delete restrict,
  check (discount_centavos <= subtotal_centavos),
  check (total_centavos = subtotal_centavos - discount_centavos),
  check (paid_centavos - change_centavos = total_centavos),
  check (refunded_centavos <= total_centavos),
  check (
    (status = 'completed' and refunded_centavos = 0)
    or (status = 'partially_refunded' and refunded_centavos > 0 and refunded_centavos < total_centavos)
    or (status = 'refunded' and refunded_centavos = total_centavos)
  )
);
create index sales_store_time_idx on public.sales (store_id, occurred_at desc);
create index sales_customer_idx on public.sales (store_id, customer_id) where customer_id is not null;

create table public.sale_items (
  id                   uuid primary key default gen_random_uuid(),
  store_id             uuid not null references public.stores (id) on delete restrict,
  sale_id              uuid not null,
  line_no              smallint not null check (line_no between 1 and 500),
  product_id           uuid not null,
  name                 text not null check (char_length(name) between 1 and 120),  -- snapshot
  unit_code            text,                                                        -- snapshot
  qty                  numeric(12,3) not null check (qty > 0),
  unit_price_centavos  bigint not null check (unit_price_centavos >= 0),
  unit_cost_centavos   bigint not null default 0 check (unit_cost_centavos >= 0),
  discount_centavos    bigint not null default 0 check (discount_centavos >= 0),
  line_total_centavos  bigint not null check (line_total_centavos >= 0),
  refunded_qty         numeric(12,3) not null default 0 check (refunded_qty >= 0),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  row_xid              xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (sale_id, line_no),
  foreign key (store_id, sale_id) references public.sales (store_id, id) on delete restrict,
  foreign key (store_id, product_id) references public.products (store_id, id) on delete restrict,
  check (line_total_centavos = round(qty * unit_price_centavos) - discount_centavos),
  check (refunded_qty <= qty)
);
create index sale_items_product_idx on public.sale_items (store_id, product_id);

create table public.sale_payments (
  id                     uuid primary key default gen_random_uuid(),
  store_id               uuid not null references public.stores (id) on delete restrict,
  sale_id                uuid not null,
  method                 text not null check (method in ('cash', 'gcash', 'maya', 'card', 'bank', 'credit')),
  amount_centavos        bigint not null check (amount_centavos > 0),     -- applied to the total
  tendered_centavos      bigint check (tendered_centavos >= 0),          -- cash handed over
  reference              text check (char_length(reference) <= 80),
  credit_transaction_id  uuid,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  row_xid                xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  foreign key (store_id, sale_id) references public.sales (store_id, id) on delete restrict,
  foreign key (store_id, credit_transaction_id) references public.credit_transactions (store_id, id) on delete restrict,
  check (method = 'cash' or tendered_centavos is null),
  check (tendered_centavos is null or tendered_centavos >= amount_centavos),
  check ((method = 'credit') = (credit_transaction_id is not null))
);
create index sale_payments_sale_idx on public.sale_payments (store_id, sale_id);

create table public.refunds (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid not null references public.stores (id) on delete restrict,
  client_txn_id    uuid not null,
  sale_id          uuid not null,
  amount_centavos  bigint not null check (amount_centavos > 0),
  method           text not null check (method in ('cash', 'gcash', 'maya', 'card', 'bank', 'credit')),
  restock          boolean not null default true,
  reason           text not null check (char_length(btrim(reason)) between 1 and 300),
  cash_session_id  uuid,
  device_id        uuid,
  refunded_by      uuid references auth.users (id) on delete set null,
  occurred_at      timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  row_xid          xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (store_id, client_txn_id),
  foreign key (store_id, sale_id) references public.sales (store_id, id) on delete restrict,
  foreign key (store_id, cash_session_id) references public.cash_sessions (store_id, id) on delete restrict
);
create index refunds_sale_idx on public.refunds (store_id, sale_id);

create table public.refund_items (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid not null references public.stores (id) on delete restrict,
  refund_id        uuid not null,
  sale_item_id     uuid not null,
  qty              numeric(12,3) not null check (qty > 0),
  amount_centavos  bigint not null check (amount_centavos >= 0),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  row_xid          xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (refund_id, sale_item_id),
  foreign key (store_id, refund_id) references public.refunds (store_id, id) on delete restrict,
  foreign key (store_id, sale_item_id) references public.sale_items (store_id, id) on delete restrict
);

alter table public.credit_transactions
  add foreign key (store_id, sale_id) references public.sales (store_id, id) on delete restrict,
  add foreign key (store_id, refund_id) references public.refunds (store_id, id) on delete restrict;

create trigger stamp before insert or update on public.sales         for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.sale_items    for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.sale_payments for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.refunds       for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.refund_items  for each row execute function private.stamp_row();

create trigger permanent before update or delete on public.sales
  for each row execute function private.guard_permanent('status', 'refunded_centavos');
create trigger permanent before update or delete on public.sale_items
  for each row execute function private.guard_permanent('refunded_qty');
create trigger permanent before update or delete on public.sale_payments
  for each row execute function private.guard_permanent();
create trigger permanent before update or delete on public.refunds
  for each row execute function private.guard_permanent();
create trigger permanent before update or delete on public.refund_items
  for each row execute function private.guard_permanent();
