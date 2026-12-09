-- SUBSCRIPTIONS: plans, subscriptions, payment_transactions, webhook_events.
-- Clients can READ their own subscription and payments. Only the service role
-- (Edge Functions) and platform-admin RPCs write here.

create table public.plans (
  id              text primary key check (id ~ '^[a-z_]{2,20}$'),
  name            text not null,
  price_centavos  bigint not null check (price_centavos >= 0),
  period_days     integer not null check (period_days between 1 and 400),
  is_trial        boolean not null default false,
  is_active       boolean not null default true,
  sort            smallint not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  row_xid         xid8 not null default pg_current_xact_id()
);

insert into public.plans (id, name, price_centavos, period_days, is_trial, sort) values
  ('trial',   'Free trial', 0,      14,  true,  0),
  ('monthly', 'Monthly',    24900,  30,  false, 1),
  ('yearly',  'Yearly',     249000, 365, false, 2);

create table public.subscriptions (
  id                    uuid primary key default gen_random_uuid(),
  store_id              uuid not null unique references public.stores (id) on delete restrict,
  plan_id               text not null references public.plans (id),
  status                text not null check (status in ('trialing', 'active', 'past_due', 'canceled')),
  current_period_start  timestamptz not null,
  current_period_end    timestamptz not null,
  canceled_at           timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  row_xid               xid8 not null default pg_current_xact_id(),
  check (current_period_end > current_period_start)
);
create index subscriptions_end_idx on public.subscriptions (current_period_end);

create table public.payment_transactions (
  id                    uuid primary key default gen_random_uuid(),
  store_id              uuid not null references public.stores (id) on delete restrict,
  plan_id               text not null references public.plans (id),
  provider              text not null check (provider in ('paymongo', 'xendit', 'manual')),
  provider_checkout_id  text check (char_length(provider_checkout_id) <= 120),
  provider_payment_id   text check (char_length(provider_payment_id) <= 120),
  method                text check (method in ('gcash', 'maya', 'card', 'cash', 'bank', 'other')),
  amount_centavos       bigint not null check (amount_centavos > 0),
  currency              text not null default 'PHP' check (currency = 'PHP'),
  status                text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'expired', 'refunded')),
  period_start          timestamptz,
  period_end            timestamptz,
  paid_at               timestamptz,
  recorded_by           uuid references auth.users (id) on delete set null,
  raw                   jsonb,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  row_xid               xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  check ((status = 'paid') = (paid_at is not null)),
  check (status <> 'paid' or (period_start is not null and period_end is not null))
);
-- Duplicate provider ids are impossible: webhook retries cannot double-credit.
create unique index payment_transactions_checkout_uq on public.payment_transactions (provider, provider_checkout_id) where provider_checkout_id is not null;
create unique index payment_transactions_payment_uq on public.payment_transactions (provider, provider_payment_id) where provider_payment_id is not null;
create index payment_transactions_store_idx on public.payment_transactions (store_id, created_at desc);

-- Raw inbound webhooks, stored before processing. Platform-level (store_id is
-- filled in once the event is matched to a store).
create table public.webhook_events (
  id                uuid primary key default gen_random_uuid(),
  provider          text not null check (provider in ('paymongo', 'xendit')),
  event_id          text not null check (char_length(event_id) <= 120),
  event_type        text not null check (char_length(event_type) <= 80),
  store_id          uuid references public.stores (id) on delete restrict,
  signature_valid   boolean not null,
  payload           jsonb not null,
  received_at       timestamptz not null default now(),
  processed_at      timestamptz,
  processing_error  text,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  row_xid           xid8 not null default pg_current_xact_id(),
  unique (provider, event_id)
);

create trigger stamp before insert or update on public.plans                for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.subscriptions        for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.payment_transactions for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.webhook_events       for each row execute function private.stamp_row();

-- Payment rows: only status/settlement fields can move, and never back from 'paid'.
create or replace function private.guard_payment_transaction()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform private.fail('permanent_record', 'payment_transactions rows cannot be deleted', '42501');
  end if;
  if old.status = 'paid' and new.status not in ('paid', 'refunded') then
    perform private.fail('invalid_transition', 'a paid transaction can only become refunded', '42501');
  end if;
  if (to_jsonb(new) - array['status','paid_at','period_start','period_end','provider_payment_id','method','raw','updated_at','row_xid'])
     is distinct from
     (to_jsonb(old) - array['status','paid_at','period_start','period_end','provider_payment_id','method','raw','updated_at','row_xid']) then
    perform private.fail('permanent_record', 'payment_transactions amount, store and plan cannot change', '42501');
  end if;
  return new;
end;
$$;

create trigger permanent before update or delete on public.payment_transactions
  for each row execute function private.guard_payment_transaction();

-- Writes allowed? Store active, and the operation happened within the paid
-- period + 3 days grace. Offline operations that happened in time may still
-- sync for 7 more days after the grace ends.
create or replace function private.assert_store_writable(p_store_id uuid, p_occurred_at timestamptz default now())
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_end timestamptz;
begin
  select s.status, sub.current_period_end
  into v_status, v_end
  from public.stores s
  left join public.subscriptions sub on sub.store_id = s.id
  where s.id = p_store_id and s.archived_at is null;

  if not found then
    perform private.fail('store_not_found', 'store not found', 'P0002');
  end if;
  if v_status <> 'active' then
    perform private.fail('store_suspended', 'this store is paused', '42501');
  end if;
  if v_end is null then
    perform private.fail('subscription_expired', 'this store has no plan', '42501');
  end if;
  if now() <= v_end + interval '3 days' then
    return;
  end if;
  if p_occurred_at <= v_end + interval '3 days' and now() <= v_end + interval '10 days' then
    return;
  end if;
  perform private.fail('subscription_expired', 'the plan has expired; renew to keep recording', '42501');
end;
$$;
