-- PURCHASING: suppliers, purchases (restocks), purchase_items.

create table public.suppliers (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references public.stores (id) on delete restrict,
  name         text not null check (char_length(btrim(name)) between 1 and 120),
  phone        text check (phone ~ '^\+?[0-9]{7,15}$'),
  notes        text check (char_length(notes) <= 500),
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  row_xid      xid8 not null default pg_current_xact_id(),
  unique (store_id, id)
);
create unique index suppliers_name_uq on public.suppliers (store_id, lower(btrim(name))) where archived_at is null;

create table public.purchases (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid not null references public.stores (id) on delete restrict,
  client_txn_id    uuid not null,
  supplier_id      uuid,
  supplier_name    text check (char_length(supplier_name) <= 120),  -- free text, as in the current app
  reference        text check (char_length(reference) <= 80),
  total_centavos   bigint not null check (total_centavos >= 0),
  paid_from        text not null default 'cash_drawer' check (paid_from in ('cash_drawer', 'owner_pocket', 'gcash', 'maya', 'bank', 'credit', 'other')),
  cash_session_id  uuid,
  device_id        uuid,
  received_by      uuid references auth.users (id) on delete set null,
  occurred_at      timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  row_xid          xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (store_id, client_txn_id),
  foreign key (store_id, supplier_id) references public.suppliers (store_id, id) on delete restrict,
  foreign key (store_id, cash_session_id) references public.cash_sessions (store_id, id) on delete restrict
);
create index purchases_store_time_idx on public.purchases (store_id, occurred_at desc);

create table public.purchase_items (
  id                   uuid primary key default gen_random_uuid(),
  store_id             uuid not null references public.stores (id) on delete restrict,
  purchase_id          uuid not null,
  product_id           uuid not null,
  qty                  numeric(12,3) not null check (qty > 0),
  unit_cost_centavos   bigint not null check (unit_cost_centavos >= 0),
  line_total_centavos  bigint not null check (line_total_centavos >= 0),
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  row_xid              xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (purchase_id, product_id),
  foreign key (store_id, purchase_id) references public.purchases (store_id, id) on delete restrict,
  foreign key (store_id, product_id) references public.products (store_id, id) on delete restrict,
  check (line_total_centavos = round(qty * unit_cost_centavos))
);

create trigger stamp before insert or update on public.suppliers      for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.purchases      for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.purchase_items for each row execute function private.stamp_row();

create trigger permanent before update or delete on public.purchases
  for each row execute function private.guard_permanent();
create trigger permanent before update or delete on public.purchase_items
  for each row execute function private.guard_permanent();
