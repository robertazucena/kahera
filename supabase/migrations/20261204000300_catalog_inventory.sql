-- PRODUCTS: units, categories, products.  INVENTORY: stock_movements (ledger),
-- inventory_balances (cache maintained by trigger).

create table public.units (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid not null references public.stores (id) on delete restrict,
  code             text not null check (code ~ '^[a-z][a-z0-9_]{0,11}$'),
  name             text not null check (char_length(btrim(name)) between 1 and 40),
  allows_fraction  boolean not null default false,
  sort             smallint not null default 0,
  archived_at      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  row_xid          xid8 not null default pg_current_xact_id(),
  unique (store_id, code),
  unique (store_id, id)
);

create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references public.stores (id) on delete restrict,
  name         text not null check (char_length(btrim(name)) between 1 and 40),
  sort         smallint not null default 0,
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  row_xid      xid8 not null default pg_current_xact_id(),
  unique (store_id, id)
);
create unique index categories_name_uq on public.categories (store_id, lower(btrim(name))) where archived_at is null;

create table public.products (
  id                uuid primary key default gen_random_uuid(),
  store_id          uuid not null references public.stores (id) on delete restrict,
  category_id       uuid,
  unit_id           uuid not null,
  name              text not null check (char_length(btrim(name)) between 1 and 120),
  sku               text check (char_length(sku) <= 40),
  barcode           text check (barcode ~ '^[0-9A-Za-z\-]{4,32}$'),
  price_centavos    bigint not null check (price_centavos between 0 and 100000000),
  cost_centavos     bigint not null default 0 check (cost_centavos between 0 and 100000000),
  low_stock_qty     numeric(12,3) not null default 5 check (low_stock_qty >= 0),
  track_stock       boolean not null default true,
  image_path        text check (char_length(image_path) <= 300),
  icon              text check (char_length(icon) <= 40),
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  row_xid           xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  foreign key (store_id, category_id) references public.categories (store_id, id) on delete restrict,
  foreign key (store_id, unit_id) references public.units (store_id, id) on delete restrict
);
create index products_store_idx on public.products (store_id) where archived_at is null;
create index products_category_idx on public.products (store_id, category_id);
create unique index products_barcode_uq on public.products (store_id, barcode) where barcode is not null and archived_at is null;

create table public.stock_movements (
  id                  uuid primary key default gen_random_uuid(),
  store_id            uuid not null references public.stores (id) on delete restrict,
  product_id          uuid not null,
  client_txn_id       uuid,
  qty_delta           numeric(12,3) not null check (qty_delta <> 0),
  reason              text not null check (reason in ('opening', 'sale', 'refund', 'purchase', 'adjustment', 'waste', 'count')),
  unit_cost_centavos  bigint check (unit_cost_centavos >= 0),
  source_type         text check (source_type in ('sale', 'refund', 'purchase')),
  source_id           uuid,
  note                text check (char_length(note) <= 300),
  device_id           uuid,
  created_by          uuid references auth.users (id) on delete set null,
  occurred_at         timestamptz not null default now(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  row_xid             xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  foreign key (store_id, product_id) references public.products (store_id, id) on delete restrict,
  check ((source_type is null) = (source_id is null))
);
create unique index stock_movements_txn_uq on public.stock_movements (store_id, client_txn_id) where client_txn_id is not null;
create index stock_movements_product_idx on public.stock_movements (store_id, product_id, occurred_at desc);
create index stock_movements_source_idx on public.stock_movements (source_type, source_id);

-- One row per product. on_hand may go negative: offline phones can sell stock
-- that was never recorded, and the ledger must keep the truth. The app shows
-- negatives as 0 and flags them for a stock count.
create table public.inventory_balances (
  store_id    uuid not null references public.stores (id) on delete restrict,
  product_id  uuid not null,
  on_hand     numeric(14,3) not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  row_xid     xid8 not null default pg_current_xact_id(),
  primary key (store_id, product_id),
  foreign key (store_id, product_id) references public.products (store_id, id) on delete restrict
);

create trigger stamp before insert or update on public.units              for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.categories         for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.products           for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.stock_movements    for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.inventory_balances for each row execute function private.stamp_row();

create trigger permanent before update or delete on public.stock_movements
  for each row execute function private.guard_permanent();

-- Balance follows the ledger, in the same transaction.
create or replace function private.apply_stock_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.inventory_balances (store_id, product_id, on_hand)
  values (new.store_id, new.product_id, new.qty_delta)
  on conflict (store_id, product_id)
  do update set on_hand = public.inventory_balances.on_hand + excluded.on_hand;
  return new;
end;
$$;

create trigger apply_balance after insert on public.stock_movements
  for each row execute function private.apply_stock_movement();

-- Every product gets a balance row so the app can read stock with one query.
create or replace function private.init_inventory_balance()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.inventory_balances (store_id, product_id, on_hand)
  values (new.store_id, new.id, 0)
  on conflict do nothing;
  return new;
end;
$$;

create trigger init_balance after insert on public.products
  for each row execute function private.init_inventory_balance();
