-- AGENTS ASK FOR THEIR MONEY (decided 2026-12-13, replaces "pay agents once a month").
--
-- * An agent signs in to Kahera with the email the admin saved on their agent
--   record (same 6-digit email login as owners). They see what they earned,
--   their stores (plan and status) and past payouts.
-- * Whenever they have a balance they can ask to withdraw it. One open request
--   at a time. It shows in the admin dashboard; Kahera sends it by GCash within
--   24 to 48 hours (sooner when possible).
-- * Paying an agent (admin_pay_agent) pays everything owed at that moment and
--   closes the open request. The admin can still pay without a request.
-- * Commission rule, per store (clarified 2026-12-13): first payment ₱100 (Monthly)
--   or ₱996 (Yearly); then 20% through the store's 2nd year; 10% from its 3rd
--   year on. Monthly stores used to drop to 10% after 12 months.

alter table private.agents
  add column email text check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and char_length(email) <= 254);
create unique index agents_email_key on private.agents (lower(email)) where email is not null;

create table private.agent_withdrawals (
  id               uuid primary key default gen_random_uuid(),
  agent_id         uuid not null references private.agents (id) on delete restrict,
  amount_centavos  bigint not null check (amount_centavos > 0),     -- balance when asked
  status           text not null default 'requested' check (status in ('requested', 'paid', 'cancelled')),
  requested_by     uuid references auth.users (id) on delete set null,
  requested_at     timestamptz not null default now(),
  payout_id        uuid references private.agent_payouts (id) on delete restrict,
  closed_at        timestamptz
);
create unique index agent_withdrawals_one_open on private.agent_withdrawals (agent_id) where status = 'requested';
alter table private.agent_withdrawals enable row level security;
revoke all on private.agent_withdrawals from public, anon, authenticated;

-- 20% until the store has paid for 2 years: 24 monthly payments (720 days) or 2
-- yearly ones (730), so the line is 720 days already paid for. p_first_days is
-- kept for the signature (null still means this is the first payment).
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
                 when p_days_before < 720 then 'rate20'
                 else 'rate10'
               end as k) x
$$;

-- The agent record of the signed-in user (matched by their verified email), or null.
create or replace function private.my_agent_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select a.id
  from auth.users u
  join private.agents a on lower(a.email) = lower(u.email)
  where u.id = auth.uid() and u.email_confirmed_at is not null
$$;

-- One agent's stores, as the admin and the agent both see them.
create or replace function private.agent_stores(p_agent_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'name', s.name, 'code', s.code, 'city', s.city, 'created_at', s.created_at,
      'paid_count', (select count(*) from public.payment_transactions pt where pt.store_id = s.id and pt.status = 'paid'),
      'earned_centavos', (select coalesce(sum(c.amount_centavos), 0) from private.agent_commissions c
                          where c.agent_id = p_agent_id and c.store_id = s.id),
      'owed_centavos', (select coalesce(sum(c.amount_centavos), 0) from private.agent_commissions c
                        where c.agent_id = p_agent_id and c.store_id = s.id and c.payout_id is null),
      'plan_id', sub.plan_id, 'status', sub.status, 'current_period_end', sub.current_period_end)
    order by s.created_at desc), '[]'::jsonb)
  from private.store_referrals r
  join public.stores s on s.id = r.store_id and s.archived_at is null
  left join public.subscriptions sub on sub.store_id = s.id
  where r.agent_id = p_agent_id
$$;

create or replace function private.agent_open_withdrawal(p_agent_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('id', w.id, 'amount_centavos', w.amount_centavos, 'requested_at', w.requested_at)
  from private.agent_withdrawals w where w.agent_id = p_agent_id and w.status = 'requested'
$$;

-- ---------------------------------------------------------------- agent: my earnings

-- Null when the signed-in user is not an agent.
create or replace function public.my_agent()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_id uuid := private.my_agent_id();
begin
  if v_id is null then
    return null;
  end if;
  return (
    select jsonb_build_object(
      'id', a.id, 'code', a.code, 'name', a.name, 'payout_number', a.payout_number, 'active', a.active,
      'earned_centavos', (select coalesce(sum(c.amount_centavos), 0) from private.agent_commissions c where c.agent_id = a.id),
      'owed_centavos', (select coalesce(sum(c.amount_centavos), 0) from private.agent_commissions c
                        where c.agent_id = a.id and c.payout_id is null),
      'paid_out_centavos', (select coalesce(sum(p.amount_centavos), 0) from private.agent_payouts p where p.agent_id = a.id),
      'withdrawal', private.agent_open_withdrawal(a.id),
      'payouts', (select coalesce(jsonb_agg(jsonb_build_object(
                      'amount_centavos', p.amount_centavos, 'reference', p.reference, 'paid_at', p.paid_at)
                    order by p.paid_at desc), '[]'::jsonb)
                  from (select * from private.agent_payouts where agent_id = a.id order by paid_at desc limit 20) p),
      'stores', private.agent_stores(a.id))
    from private.agents a where a.id = v_id);
end;
$$;

-- Ask Kahera to send everything owed now. One open request at a time.
create or replace function public.agent_request_withdrawal()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := private.my_agent_id();
  v_owed bigint;
  v_w private.agent_withdrawals;
begin
  if v_id is null then
    perform private.fail('not_agent', 'this account is not a Kahera agent', '42501');
  end if;
  perform 1 from private.agents where id = v_id for update;
  if exists (select 1 from private.agent_withdrawals where agent_id = v_id and status = 'requested') then
    perform private.fail('withdrawal_open', 'you already asked; Kahera is sending it', '23505');
  end if;
  select coalesce(sum(amount_centavos), 0) into v_owed
  from private.agent_commissions where agent_id = v_id and payout_id is null;
  if v_owed <= 0 then
    perform private.fail('nothing_owed', 'there is nothing to withdraw yet', '22023');
  end if;
  insert into private.agent_withdrawals (agent_id, amount_centavos, requested_by)
  values (v_id, v_owed, auth.uid())
  returning * into v_w;
  return to_jsonb(v_w);
end;
$$;

-- ---------------------------------------------------------------- admin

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
        'id', a.id, 'code', a.code, 'name', a.name, 'phone', a.phone, 'email', a.email,
        'payout_number', a.payout_number, 'note', a.note, 'active', a.active, 'created_at', a.created_at,
        'earned_centavos', (select coalesce(sum(c.amount_centavos), 0) from private.agent_commissions c where c.agent_id = a.id),
        'owed_centavos', (select coalesce(sum(c.amount_centavos), 0) from private.agent_commissions c
                          where c.agent_id = a.id and c.payout_id is null),
        'paid_out_centavos', (select coalesce(sum(p.amount_centavos), 0) from private.agent_payouts p where p.agent_id = a.id),
        'withdrawal', private.agent_open_withdrawal(a.id),
        'last_payout', (select jsonb_build_object('amount_centavos', p.amount_centavos, 'reference', p.reference, 'paid_at', p.paid_at)
                        from private.agent_payouts p where p.agent_id = a.id order by p.paid_at desc limit 1),
        'stores', private.agent_stores(a.id))
      order by a.active desc, a.created_at), '[]'::jsonb)
    from private.agents a);
end;
$$;

-- Create (no id) or update an agent. p: { id?, name, phone?, email?, payout_number?, note?, active? }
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
  v_email text := nullif(lower(btrim(coalesce(p ->> 'email', ''))), '');
begin
  if coalesce(btrim(p ->> 'name'), '') = '' then
    perform private.fail('agent_name_required', 'enter the agent''s name', '22023');
  end if;
  if v_email is not null and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    perform private.fail('bad_email', 'that email doesn''t look right', '22023');
  end if;
  if v_email is not null and exists (select 1 from private.agents where lower(email) = v_email
                                     and id is distinct from nullif(p ->> 'id', '')::uuid) then
    perform private.fail('email_taken', 'another agent already uses that email', '23505');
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
    insert into private.agents (code, name, phone, email, payout_number, note, created_by)
    values (v_code, btrim(p ->> 'name'), v_phone, v_email, nullif(btrim(p ->> 'payout_number'), ''),
            nullif(btrim(p ->> 'note'), ''), v_uid)
    returning * into v_agent;
  else
    update private.agents
    set name = btrim(p ->> 'name'), phone = v_phone, email = v_email,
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

-- Mark everything the agent is owed as paid (one GCash transfer); closes their open request.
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
  update private.agent_withdrawals set status = 'paid', payout_id = v_payout.id, closed_at = now()
  where agent_id = p_agent_id and status = 'requested';
  return to_jsonb(v_payout);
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
      and p.proname in ('agent_commission', 'my_agent_id', 'agent_stores', 'agent_open_withdrawal', 'my_agent', 'agent_request_withdrawal',
                        'admin_agents', 'admin_save_agent', 'admin_pay_agent')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

grant execute on function
  public.my_agent(),
  public.agent_request_withdrawal(),
  public.admin_agents(),
  public.admin_save_agent(jsonb),
  public.admin_pay_agent(uuid, text)
to authenticated;
