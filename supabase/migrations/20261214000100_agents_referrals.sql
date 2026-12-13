-- AGENTS AND REFERRALS (marketing, decided 2026-12-13).
--
-- * Agents sign stores up in person. Each agent has a code (AG-XXXX). A store
--   registered with that code belongs to the agent. Per store, the agent earns:
--   first sale ₱100 (monthly) or 40% = ₱996 (yearly); then 20% until the store has paid for
--   12 months (monthly first) or 24 months (yearly first); then 10% for as long as it pays.
--   Counted by days paid for, not by calendar, so paying early or late changes nothing.
--   Kahera pays agents by GCash, once a month, by hand.
-- * Owner referrals: a store's own code (KH-XXXX) is its referral code. When a
--   store registered with it makes its first payment, both stores get 30 free days.
-- * The sign-up source (?src= on the link, e.g. "flyer") is kept for tracking.
--
-- All of this lives in the private schema: only platform admins see it (through
-- the admin_* functions); owners see their own referrals through my_referrals.
-- Commissions and rewards are created by a trigger on payment_transactions, so
-- every way a payment becomes paid (owner GCash/Maya approved, admin-recorded,
-- PayMongo later) is covered.

create table private.agents (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique check (code ~ '^AG-[A-HJKMNP-Z2-9]{4}$'),
  name            text not null check (char_length(btrim(name)) between 1 and 120),
  phone           text check (phone ~ '^\+?[0-9]{7,15}$'),
  payout_number   text check (char_length(payout_number) <= 40),   -- GCash number for commissions
  note            text check (char_length(note) <= 300),
  active          boolean not null default true,
  created_by      uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table private.store_referrals (
  store_id           uuid primary key references public.stores (id) on delete restrict,
  agent_id           uuid references private.agents (id) on delete restrict,
  referrer_store_id  uuid references public.stores (id) on delete restrict,
  source             text check (char_length(source) <= 60),
  rewarded_at        timestamptz,            -- referral free month given (both stores)
  created_at         timestamptz not null default now(),
  check (agent_id is null or referrer_store_id is null),
  check (referrer_store_id is distinct from store_id)
);
create index store_referrals_agent_idx on private.store_referrals (agent_id) where agent_id is not null;
create index store_referrals_referrer_idx on private.store_referrals (referrer_store_id) where referrer_store_id is not null;

create table private.agent_payouts (
  id               uuid primary key default gen_random_uuid(),
  agent_id         uuid not null references private.agents (id) on delete restrict,
  amount_centavos  bigint not null check (amount_centavos > 0),
  reference        text check (char_length(reference) <= 60),
  paid_by          uuid references auth.users (id) on delete set null,
  paid_at          timestamptz not null default now()
);

create table private.agent_commissions (
  id               uuid primary key default gen_random_uuid(),
  agent_id         uuid not null references private.agents (id) on delete restrict,
  store_id         uuid not null references public.stores (id) on delete restrict,
  payment_id       uuid not null unique references public.payment_transactions (id) on delete restrict,
  kind             text not null check (kind in ('first', 'rate20', 'rate10')),
  paid_days        integer not null check (paid_days > 0),     -- days this payment bought (plan period)
  amount_centavos  bigint not null check (amount_centavos >= 0),
  payout_id        uuid references private.agent_payouts (id) on delete restrict,
  created_at       timestamptz not null default now()
);
create index agent_commissions_agent_idx on private.agent_commissions (agent_id);

-- Closed to app roles: only the security-definer functions below read or write these.
alter table private.agents enable row level security;
alter table private.store_referrals enable row level security;
alter table private.agent_payouts enable row level security;
alter table private.agent_commissions enable row level security;
revoke all on private.agents, private.store_referrals, private.agent_payouts, private.agent_commissions
  from public, anon, authenticated;



-- ---------------------------------------------------------------- codes

-- 'ag-7kq2', 'AG7KQ2', ' AG 7KQ2 ' → 'AG-7KQ2'. Null if it isn't shaped like a code.
create or replace function private.clean_ref_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when r ~ '^(AG|KH)[A-HJKMNP-Z2-9]{4}$' then substr(r, 1, 2) || '-' || substr(r, 3) end
  from (select upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')) as r) x
$$;

-- The sign-up source from the link (?src=flyer): short, lower case, letters/digits/-/_ only.
create or replace function private.clean_source(p_source text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(regexp_replace(lower(btrim(coalesce(p_source, ''))), '[^a-z0-9_-]', '', 'g'), 40), '')
$$;

-- Free days on top of whatever the store has (from today if it already ended).
create or replace function private.add_free_days(p_store_id uuid, p_days integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.subscriptions
  set current_period_end = greatest(now(), current_period_end) + p_days * interval '1 day',
      status = case when status in ('past_due', 'canceled') then 'active' else status end,
      canceled_at = null
  where store_id = p_store_id;
end;
$$;

-- Agent commission for one payment of one store.
--   p_days_before: days the store already paid for (earlier commissioned payments)
--   p_first_days:  days bought by the store's first payment (null = this is the first)
create or replace function private.agent_commission(p_amount bigint, p_days integer, p_days_before integer,
  p_first_days integer, out kind text, out amount_centavos bigint)
language sql
immutable
set search_path = ''
as $$
  select k,
         case k when 'first' then case when p_days >= 365 then round(p_amount * 0.40)::bigint else 10000 end
                when 'rate20' then round(p_amount * 0.20)::bigint
                else round(p_amount * 0.10)::bigint end
  from (select case
                 when p_first_days is null then 'first'
                 -- 20% until the store has paid for 12 months (monthly first sale) or 24 (yearly first sale)
                 when p_days_before < case when p_first_days >= 365 then 730 else 360 end then 'rate20'
                 else 'rate10'
               end as k) x
$$;

-- ---------------------------------------------------------------- create_store: + ref_code, source

create or replace function public.create_store(p jsonb)
returns public.stores
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_verified_user();
  v_store public.stores;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_tries integer := 0;
  v_logo text := coalesce(p ->> 'logo_style', 'auto');
  v_ref_raw text := nullif(btrim(coalesce(p ->> 'ref_code', '')), '');
  v_ref text := private.clean_ref_code(p ->> 'ref_code');
  v_source text := private.clean_source(p ->> 'source');
  v_agent uuid;
  v_referrer uuid;
  v_referrer_owner uuid;
begin
  if (select count(*) from public.stores where owner_id = v_uid and archived_at is null) >= 5 then
    perform private.fail('store_limit', 'an account can own at most 5 stores', '22023');
  end if;
  if coalesce(btrim(p ->> 'name'), '') = '' then
    perform private.fail('name_required', 'store name is required', '22023');
  end if;

  -- Agent or referral code (optional). A wrong code stops sign-up so it can be fixed.
  if v_ref_raw is not null then
    if v_ref like 'AG-%' then
      select id into v_agent from private.agents where code = v_ref and active;
    elsif v_ref like 'KH-%' then
      select id, owner_id into v_referrer, v_referrer_owner from public.stores where code = v_ref and archived_at is null;
      if v_referrer_owner = v_uid then
        perform private.fail('own_ref_code', 'you can''t use the code of your own store', '22023');
      end if;
    end if;
    if v_agent is null and v_referrer is null then
      perform private.fail('bad_ref_code', 'that agent or referral code doesn''t exist', '22023');
    end if;
  end if;

  loop
    v_code := 'KH-';
    for i in 1..4 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.stores where code = v_code);
    v_tries := v_tries + 1;
    if v_tries > 25 then
      perform private.fail('code_exhausted', 'could not generate a store code, try again', '40001');
    end if;
  end loop;

  insert into public.stores (
    code, name, owner_id, owner_name, phone, email, address_line, barangay, city, province, postal_code,
    business_name, tin)
  values (
    v_code, btrim(p ->> 'name'), v_uid,
    nullif(btrim(p ->> 'owner_name'), ''),
    nullif(regexp_replace(coalesce(p ->> 'phone', ''), '[^0-9+]', '', 'g'), ''),
    nullif(lower(btrim(p ->> 'email')), ''),
    nullif(btrim(p ->> 'address_line'), ''),
    nullif(btrim(p ->> 'barangay'), ''),
    nullif(btrim(p ->> 'city'), ''),
    nullif(btrim(p ->> 'province'), ''),
    nullif(btrim(p ->> 'postal_code'), ''),
    nullif(btrim(p ->> 'business_name'), ''),
    nullif(btrim(p ->> 'tin'), ''))
  returning * into v_store;

  insert into public.store_members (store_id, user_id, role) values (v_store.id, v_uid, 'owner');

  insert into public.store_settings (store_id, logo_style, logo_variant)
  values (v_store.id, case when v_logo in ('auto', 'initials', 'photo') then v_logo else 'auto' end,
          least(greatest(coalesce((p ->> 'logo_variant')::int, 0), 0), 999));

  insert into public.subscriptions (store_id, plan_id, status, current_period_start, current_period_end)
  select v_store.id, id, 'trialing', now(), now() + period_days * interval '1 day'
  from public.plans where id = 'trial';

  insert into public.units (store_id, code, name, allows_fraction, sort)
  select v_store.id, u.code, u.name, u.frac, u.ord
  from (values ('pc', 'Piece', false, 1), ('pack', 'Pack', false, 2), ('sachet', 'Sachet', false, 3),
               ('bottle', 'Bottle', false, 4), ('can', 'Can', false, 5), ('cup', 'Cup', false, 6),
               ('bar', 'Bar', false, 7), ('kg', 'Kilogram', true, 8), ('box', 'Box', false, 9))
       as u (code, name, frac, ord);

  insert into public.categories (store_id, name, sort)
  select v_store.id, c.name, c.ord
  from unnest(array['Noodles', 'Drinks', 'Coffee', 'Milk', 'Snacks', 'Candy', 'Bread', 'Canned',
                    'Staples', 'Condiments', 'Frozen', 'Toiletries', 'Household', 'Others'])
       with ordinality as c (name, ord);

  insert into public.expense_categories (store_id, name, sort)
  select v_store.id, c.name, c.ord
  from unnest(array['Rent', 'Electricity', 'Water', 'Transport', 'Supplies', 'Wages', 'Others'])
       with ordinality as c (name, ord);

  if v_agent is not null or v_referrer is not null or v_source is not null then
    insert into private.store_referrals (store_id, agent_id, referrer_store_id, source)
    values (v_store.id, v_agent, v_referrer, v_source);
  end if;

  perform private.audit(v_store.id, 'store.created', 'store', v_store.id,
    jsonb_build_object('code', v_code, 'ref_code', v_ref, 'source', v_source));
  return v_store;
end;
$$;

-- ---------------------------------------------------------------- when a payment becomes paid

create or replace function private.on_payment_paid()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref private.store_referrals;
  v_days integer;
  v_before integer;
  v_first integer;
  v_c record;
begin
  if new.status <> 'paid' or (tg_op = 'UPDATE' and old.status = 'paid') then
    return new;
  end if;
  select * into v_ref from private.store_referrals where store_id = new.store_id for update;
  if not found then
    return new;
  end if;

  -- Agent commission (see the header for the rule).
  if v_ref.agent_id is not null and exists (select 1 from private.agents where id = v_ref.agent_id and active) then
    select period_days into v_days from public.plans where id = new.plan_id;
    select coalesce(sum(paid_days), 0)::int,
           (array_agg(paid_days order by created_at) filter (where kind = 'first'))[1]
      into v_before, v_first
    from private.agent_commissions where agent_id = v_ref.agent_id and store_id = new.store_id;
    select * into v_c from private.agent_commission(new.amount_centavos, coalesce(v_days, 30), v_before, v_first);
    insert into private.agent_commissions (agent_id, store_id, payment_id, kind, paid_days, amount_centavos)
    values (v_ref.agent_id, new.store_id, new.id, v_c.kind, coalesce(v_days, 30), v_c.amount_centavos)
    on conflict (payment_id) do nothing;
  end if;

  -- Owner referral: the new store's first payment gives both stores 30 free days, once.
  if v_ref.referrer_store_id is not null and v_ref.rewarded_at is null then
    perform private.add_free_days(new.store_id, 30);
    if exists (select 1 from public.stores where id = v_ref.referrer_store_id and archived_at is null) then
      perform private.add_free_days(v_ref.referrer_store_id, 30);
    end if;
    update private.store_referrals set rewarded_at = now() where store_id = new.store_id;
    perform private.audit(new.store_id, 'referral.rewarded', 'store', new.store_id,
      jsonb_build_object('referrer_store_id', v_ref.referrer_store_id, 'days', 30));
  end if;
  return new;
end;
$$;

create trigger on_paid after insert or update of status on public.payment_transactions
  for each row execute function private.on_payment_paid();

-- ---------------------------------------------------------------- owner: my referrals

-- The store's referral code (its store code) and how it has done. Owners only.
create or replace function public.my_referrals(p_store_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_role(p_store_id, 'owner');
  return (
    select jsonb_build_object(
      'code', s.code,
      'joined', (select count(*) from private.store_referrals r where r.referrer_store_id = s.id),
      'rewarded', (select count(*) from private.store_referrals r where r.referrer_store_id = s.id and r.rewarded_at is not null))
    from public.stores s where s.id = p_store_id);
end;
$$;

-- ---------------------------------------------------------------- admin: agents

create or replace function public.admin_agents()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'code', a.code, 'name', a.name, 'phone', a.phone, 'payout_number', a.payout_number,
        'note', a.note, 'active', a.active, 'created_at', a.created_at,
        'earned_centavos', (select coalesce(sum(c.amount_centavos), 0) from private.agent_commissions c where c.agent_id = a.id),
        'owed_centavos', (select coalesce(sum(c.amount_centavos), 0) from private.agent_commissions c
                          where c.agent_id = a.id and c.payout_id is null),
        'last_payout', (select jsonb_build_object('amount_centavos', p.amount_centavos, 'reference', p.reference, 'paid_at', p.paid_at)
                        from private.agent_payouts p where p.agent_id = a.id order by p.paid_at desc limit 1),
        'stores', (select coalesce(jsonb_agg(jsonb_build_object(
                       'id', s.id, 'name', s.name, 'code', s.code, 'city', s.city, 'created_at', s.created_at,
                       'paid_count', (select count(*) from public.payment_transactions pt where pt.store_id = s.id and pt.status = 'paid'),
                       'earned_centavos', (select coalesce(sum(c.amount_centavos), 0) from private.agent_commissions c
                                           where c.agent_id = a.id and c.store_id = s.id),
                       'current_period_end', sub.current_period_end, 'plan_id', sub.plan_id)
                     order by s.created_at desc), '[]'::jsonb)
                   from private.store_referrals r
                   join public.stores s on s.id = r.store_id and s.archived_at is null
                   left join public.subscriptions sub on sub.store_id = s.id
                   where r.agent_id = a.id))
      order by a.active desc, a.created_at), '[]'::jsonb)
    from private.agents a);
end;
$$;

-- Create (no id) or update an agent. p: { id?, name, phone?, payout_number?, note?, active? }
create or replace function public.admin_save_agent(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_platform_admin();
  v_agent private.agents;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_tries integer := 0;
  v_phone text := nullif(regexp_replace(coalesce(p ->> 'phone', ''), '[^0-9+]', '', 'g'), '');
begin
  if coalesce(btrim(p ->> 'name'), '') = '' then
    perform private.fail('agent_name_required', 'enter the agent''s name', '22023');
  end if;
  if nullif(p ->> 'id', '') is null then
    loop
      v_code := 'AG-';
      for i in 1..4 loop
        v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
      end loop;
      exit when not exists (select 1 from private.agents where code = v_code);
      v_tries := v_tries + 1;
      if v_tries > 25 then
        perform private.fail('code_exhausted', 'could not generate an agent code, try again', '40001');
      end if;
    end loop;
    insert into private.agents (code, name, phone, payout_number, note, created_by)
    values (v_code, btrim(p ->> 'name'), v_phone, nullif(btrim(p ->> 'payout_number'), ''),
            nullif(btrim(p ->> 'note'), ''), v_uid)
    returning * into v_agent;
  else
    update private.agents
    set name = btrim(p ->> 'name'), phone = v_phone,
        payout_number = nullif(btrim(p ->> 'payout_number'), ''), note = nullif(btrim(p ->> 'note'), ''),
        active = coalesce((p ->> 'active')::boolean, active), updated_at = now()
    where id = (p ->> 'id')::uuid
    returning * into v_agent;
    if not found then
      perform private.fail('not_found', 'agent not found', 'P0002');
    end if;
  end if;
  return to_jsonb(v_agent);
end;
$$;

-- Mark everything the agent is owed as paid (one GCash transfer).
create or replace function public.admin_pay_agent(p_agent_id uuid, p_reference text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_platform_admin();
  v_owed bigint;
  v_payout private.agent_payouts;
begin
  perform 1 from private.agents where id = p_agent_id for update;
  if not found then
    perform private.fail('not_found', 'agent not found', 'P0002');
  end if;
  select coalesce(sum(amount_centavos), 0) into v_owed
  from private.agent_commissions where agent_id = p_agent_id and payout_id is null;
  if v_owed <= 0 then
    perform private.fail('nothing_owed', 'this agent has nothing to be paid', '22023');
  end if;
  insert into private.agent_payouts (agent_id, amount_centavos, reference, paid_by)
  values (p_agent_id, v_owed, nullif(btrim(coalesce(p_reference, '')), ''), v_uid)
  returning * into v_payout;
  update private.agent_commissions set payout_id = v_payout.id where agent_id = p_agent_id and payout_id is null;
  return to_jsonb(v_payout);
end;
$$;

-- Fix a store's agent or referrer afterwards (the code was forgotten at sign-up),
-- only before anything was earned from it. Empty code = remove.
create or replace function public.admin_set_store_referral(p_store_id uuid, p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref text := private.clean_ref_code(p_code);
  v_agent uuid;
  v_referrer uuid;
  v_owner uuid;
begin
  perform private.require_platform_admin();
  select owner_id into v_owner from public.stores where id = p_store_id and archived_at is null;
  if not found then
    perform private.fail('store_not_found', 'store not found', 'P0002');
  end if;
  if exists (select 1 from private.agent_commissions where store_id = p_store_id)
     or exists (select 1 from private.store_referrals where store_id = p_store_id and rewarded_at is not null) then
    perform private.fail('already_earned', 'a commission or free month was already given for this store', '23505');
  end if;
  if nullif(btrim(coalesce(p_code, '')), '') is not null then
    if v_ref like 'AG-%' then
      select id into v_agent from private.agents where code = v_ref;
    elsif v_ref like 'KH-%' then
      select id into v_referrer from public.stores
      where code = v_ref and archived_at is null and id <> p_store_id and owner_id <> v_owner;
    end if;
    if v_agent is null and v_referrer is null then
      perform private.fail('bad_ref_code', 'that agent or referral code doesn''t exist', '22023');
    end if;
  end if;
  insert into private.store_referrals (store_id, agent_id, referrer_store_id)
  values (p_store_id, v_agent, v_referrer)
  on conflict (store_id) do update set agent_id = excluded.agent_id, referrer_store_id = excluded.referrer_store_id;
  perform private.audit(p_store_id, 'admin.referral_set', 'store', p_store_id, jsonb_build_object('code', v_ref));
  return jsonb_build_object('store_id', p_store_id, 'code', v_ref);
end;
$$;

-- Admin store list: + where each store came from.
create or replace function public.admin_list_stores()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'store', to_jsonb(s),
        'owner_email', u.email,
        'subscription', to_jsonb(sub),
        'member_count', (select count(*) from public.store_members m where m.store_id = s.id and m.status = 'active'),
        'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                         'amount_centavos', pt.amount_centavos, 'method', pt.method, 'plan_id', pt.plan_id,
                         'paid_at', pt.paid_at, 'provider', pt.provider) order by pt.paid_at desc), '[]'::jsonb)
                     from public.payment_transactions pt where pt.store_id = s.id and pt.status = 'paid'),
        'referral', (select jsonb_build_object(
                         'code', coalesce(a.code, rs.code), 'name', coalesce(a.name, rs.name),
                         'kind', case when a.id is not null then 'agent' when rs.id is not null then 'store' end,
                         'source', r.source, 'rewarded_at', r.rewarded_at)
                     from private.store_referrals r
                     left join private.agents a on a.id = r.agent_id
                     left join public.stores rs on rs.id = r.referrer_store_id
                     where r.store_id = s.id))
      order by s.created_at desc), '[]'::jsonb)
    from public.stores s
    join auth.users u on u.id = s.owner_id
    left join public.subscriptions sub on sub.store_id = s.id
    where s.archived_at is null);
end;
$$;

-- ---------------------------------------------------------------- grants

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.proname in ('clean_ref_code', 'clean_source', 'add_free_days', 'agent_commission', 'on_payment_paid',
                        'create_store', 'my_referrals', 'admin_agents', 'admin_save_agent', 'admin_pay_agent',
                        'admin_set_store_referral', 'admin_list_stores')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

grant execute on function
  public.create_store(jsonb),
  public.my_referrals(uuid),
  public.admin_agents(),
  public.admin_save_agent(jsonb),
  public.admin_pay_agent(uuid, text),
  public.admin_set_store_referral(uuid, text),
  public.admin_list_stores()
to authenticated;
