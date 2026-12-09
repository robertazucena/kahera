-- FINANCIAL: cash_sessions, cash_movements, expense_categories, expenses.

create table public.cash_sessions (
  id                       uuid primary key default gen_random_uuid(),
  store_id                 uuid not null references public.stores (id) on delete restrict,
  client_txn_id            uuid not null,
  device_id                uuid,
  status                   text not null default 'open' check (status in ('open', 'closed')),
  opening_float_centavos   bigint not null default 0 check (opening_float_centavos >= 0),
  expected_cash_centavos   bigint,
  counted_cash_centavos    bigint check (counted_cash_centavos >= 0),
  difference_centavos      bigint,
  opened_by                uuid references auth.users (id) on delete set null,
  opened_at                timestamptz not null default now(),
  closed_by                uuid references auth.users (id) on delete set null,
  closed_at                timestamptz,
  close_note               text check (char_length(close_note) <= 300),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  row_xid                  xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (store_id, client_txn_id),
  check (
    (status = 'open' and closed_at is null and counted_cash_centavos is null)
    or (status = 'closed' and closed_at is not null and counted_cash_centavos is not null
        and expected_cash_centavos is not null
        and difference_centavos = counted_cash_centavos - expected_cash_centavos)
  )
);
-- One open drawer per store.
create unique index cash_sessions_one_open on public.cash_sessions (store_id) where status = 'open';

create table public.cash_movements (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid not null references public.stores (id) on delete restrict,
  session_id       uuid not null,
  client_txn_id    uuid,
  kind             text not null check (kind in ('sale', 'refund', 'expense', 'credit_payment', 'purchase', 'pay_in', 'pay_out')),
  amount_centavos  bigint not null check (amount_centavos <> 0),
  source_type      text check (source_type in ('sale', 'refund', 'expense', 'credit_payment', 'purchase')),
  source_id        uuid,
  note             text check (char_length(note) <= 300),
  created_by       uuid references auth.users (id) on delete set null,
  occurred_at      timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  row_xid          xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  foreign key (store_id, session_id) references public.cash_sessions (store_id, id) on delete restrict,
  check ((source_type is null) = (source_id is null)),
  -- Money in is positive, money out is negative.
  check (
    (kind in ('sale', 'credit_payment', 'pay_in') and amount_centavos > 0)
    or (kind in ('refund', 'expense', 'purchase', 'pay_out') and amount_centavos < 0)
  )
);
create unique index cash_movements_txn_uq on public.cash_movements (store_id, client_txn_id) where client_txn_id is not null;
create index cash_movements_session_idx on public.cash_movements (store_id, session_id);

create table public.expense_categories (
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
create unique index expense_categories_name_uq on public.expense_categories (store_id, lower(btrim(name))) where archived_at is null;

create table public.expenses (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid not null references public.stores (id) on delete restrict,
  client_txn_id    uuid not null,
  category_id      uuid,
  amount_centavos  bigint not null check (amount_centavos between 1 and 100000000),
  paid_from        text not null default 'cash_drawer' check (paid_from in ('cash_drawer', 'owner_pocket', 'gcash', 'maya', 'bank', 'other')),
  payee            text check (char_length(payee) <= 120),
  note             text check (char_length(note) <= 300),
  receipt_path     text check (char_length(receipt_path) <= 300),
  cash_session_id  uuid,
  device_id        uuid,
  recorded_by      uuid references auth.users (id) on delete set null,
  occurred_at      timestamptz not null default now(),
  voided_at        timestamptz,
  voided_by        uuid references auth.users (id) on delete set null,
  void_reason      text check (char_length(void_reason) <= 300),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  row_xid          xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (store_id, client_txn_id),
  foreign key (store_id, category_id) references public.expense_categories (store_id, id) on delete restrict,
  foreign key (store_id, cash_session_id) references public.cash_sessions (store_id, id) on delete restrict,
  check ((voided_at is null) = (void_reason is null))
);
create index expenses_store_time_idx on public.expenses (store_id, occurred_at desc);

create trigger stamp before insert or update on public.cash_sessions      for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.cash_movements     for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.expense_categories for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.expenses           for each row execute function private.stamp_row();

create trigger permanent before update or delete on public.cash_movements
  for each row execute function private.guard_permanent();
create trigger permanent before update or delete on public.expenses
  for each row execute function private.guard_permanent('voided_at', 'voided_by', 'void_reason');
create trigger permanent before update or delete on public.cash_sessions
  for each row execute function private.guard_permanent(
    'status', 'expected_cash_centavos', 'counted_cash_centavos', 'difference_centavos',
    'closed_by', 'closed_at', 'close_note');
