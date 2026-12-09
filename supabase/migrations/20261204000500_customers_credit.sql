-- CUSTOMERS: customers, credit_accounts (utang), credit_payments, credit_transactions (ledger).

create table public.customers (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references public.stores (id) on delete restrict,
  name         text not null check (char_length(btrim(name)) between 1 and 120),
  phone        text check (phone ~ '^\+?[0-9]{7,15}$'),
  address      text check (char_length(address) <= 200),
  notes        text check (char_length(notes) <= 500),
  archived_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  row_xid      xid8 not null default pg_current_xact_id(),
  unique (store_id, id)
);
create index customers_store_name_idx on public.customers (store_id, lower(name)) where archived_at is null;

create table public.credit_accounts (
  id                     uuid primary key default gen_random_uuid(),
  store_id               uuid not null references public.stores (id) on delete restrict,
  customer_id            uuid not null,
  credit_limit_centavos  bigint check (credit_limit_centavos >= 0),  -- null = no limit
  balance_centavos       bigint not null default 0 check (balance_centavos >= 0),
  status                 text not null default 'open' check (status in ('open', 'frozen', 'closed')),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  row_xid                xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (store_id, customer_id),
  foreign key (store_id, customer_id) references public.customers (store_id, id) on delete restrict
);

create table public.credit_payments (
  id               uuid primary key default gen_random_uuid(),
  store_id         uuid not null references public.stores (id) on delete restrict,
  client_txn_id    uuid not null,
  account_id       uuid not null,
  amount_centavos  bigint not null check (amount_centavos between 1 and 100000000),
  method           text not null check (method in ('cash', 'gcash', 'maya', 'bank', 'other')),
  reference        text check (char_length(reference) <= 80),
  note             text check (char_length(note) <= 300),
  cash_session_id  uuid,
  device_id        uuid,
  received_by      uuid references auth.users (id) on delete set null,
  occurred_at      timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  row_xid          xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  unique (store_id, client_txn_id),
  foreign key (store_id, account_id) references public.credit_accounts (store_id, id) on delete restrict,
  foreign key (store_id, cash_session_id) references public.cash_sessions (store_id, id) on delete restrict
);

-- The utang ledger. balance = sum(delta_centavos). Never edited.
create table public.credit_transactions (
  id                 uuid primary key default gen_random_uuid(),
  store_id           uuid not null references public.stores (id) on delete restrict,
  account_id         uuid not null,
  kind               text not null check (kind in ('charge', 'payment', 'refund', 'adjustment')),
  delta_centavos     bigint not null check (delta_centavos <> 0),
  sale_id            uuid,       -- FK added in the sales migration
  refund_id          uuid,       -- FK added in the sales migration
  credit_payment_id  uuid,
  note               text check (char_length(note) <= 300),
  created_by         uuid references auth.users (id) on delete set null,
  occurred_at        timestamptz not null default now(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  row_xid            xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  foreign key (store_id, account_id) references public.credit_accounts (store_id, id) on delete restrict,
  foreign key (store_id, credit_payment_id) references public.credit_payments (store_id, id) on delete restrict,
  check (
    (kind = 'charge' and delta_centavos > 0 and sale_id is not null)
    or (kind = 'payment' and delta_centavos < 0 and credit_payment_id is not null)
    or (kind = 'refund' and delta_centavos < 0 and refund_id is not null)
    or (kind = 'adjustment' and note is not null)
  )
);
create index credit_transactions_account_idx on public.credit_transactions (store_id, account_id, occurred_at desc);

create trigger stamp before insert or update on public.customers           for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.credit_accounts     for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.credit_payments     for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.credit_transactions for each row execute function private.stamp_row();

create trigger permanent before update or delete on public.credit_payments
  for each row execute function private.guard_permanent();
create trigger permanent before update or delete on public.credit_transactions
  for each row execute function private.guard_permanent();

create or replace function private.apply_credit_transaction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.credit_accounts
  set balance_centavos = balance_centavos + new.delta_centavos
  where store_id = new.store_id and id = new.account_id;
  return new;
end;
$$;

create trigger apply_balance after insert on public.credit_transactions
  for each row execute function private.apply_credit_transaction();
