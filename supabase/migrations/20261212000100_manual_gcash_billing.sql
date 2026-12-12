-- MANUAL GCASH BILLING (until PayMongo).
--
-- 1. The owner picks a plan, sends the amount to Kahera's GCash, and submits the
--    GCash reference number: submit_manual_payment → a 'pending' payment row.
-- 2. A platform admin checks GCash and either approves (the plan is extended
--    from the later of now / the current end date) or rejects with a reason
--    ('failed'): admin_review_manual_payment.
--
-- * The reference number is stored in provider_payment_id, digits only. The same
--   number can't be used twice, except again after it was rejected.
-- * One pending payment per store at a time.
-- * Expired or paused stores can still submit (that's how they get back in).

alter table public.payment_transactions
  add column reviewed_by  uuid references auth.users (id) on delete set null,
  add column reviewed_at  timestamptz,
  add column review_note  text check (char_length(review_note) <= 300);

-- A rejected number may be submitted again (e.g. GCash hadn't shown it yet).
drop index public.payment_transactions_payment_uq;
create unique index payment_transactions_payment_uq on public.payment_transactions (provider, provider_payment_id)
  where provider_payment_id is not null and status <> 'failed';
create unique index payment_transactions_one_pending_uq on public.payment_transactions (store_id)
  where provider = 'manual' and status = 'pending';

-- Review columns may be filled in (status/settlement fields could already move).
create or replace function private.guard_payment_transaction()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_free text[] := array['status','paid_at','period_start','period_end','provider_payment_id','method','raw',
                         'reviewed_by','reviewed_at','review_note','updated_at','row_xid'];
begin
  if tg_op = 'DELETE' then
    perform private.fail('permanent_record', 'payment_transactions rows cannot be deleted', '42501');
  end if;
  if old.status = 'paid' and new.status not in ('paid', 'refunded') then
    perform private.fail('invalid_transition', 'a paid transaction can only become refunded', '42501');
  end if;
  if old.status = 'failed' and new.status <> 'failed' then
    perform private.fail('invalid_transition', 'a rejected payment stays rejected', '42501');
  end if;
  if (to_jsonb(new) - v_free) is distinct from (to_jsonb(old) - v_free) then
    perform private.fail('permanent_record', 'payment_transactions amount, store and plan cannot change', '42501');
  end if;
  return new;
end;
$$;

-- GCash reference numbers are 13 digits; allow 10–20 and ignore spaces/dashes.
create or replace function private.clean_reference(p_reference text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when r ~ '^[0-9]{10,20}$' then r end
  from (select regexp_replace(coalesce(p_reference, ''), '[\s-]', '', 'g') as r) x
$$;

create or replace function public.submit_manual_payment(p_store_id uuid, p_plan_id text, p_reference text)
returns public.payment_transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans;
  v_ref text := private.clean_reference(p_reference);
  v_tx public.payment_transactions;
begin
  perform private.require_role(p_store_id, 'owner');
  if not exists (select 1 from public.stores where id = p_store_id and archived_at is null) then
    perform private.fail('store_not_found', 'store not found', 'P0002');
  end if;
  select * into v_plan from public.plans where id = p_plan_id and not is_trial and is_active;
  if not found then
    perform private.fail('bad_plan', 'unknown paid plan', '22023');
  end if;
  if v_ref is null then
    perform private.fail('bad_reference', 'enter the GCash reference number', '22023');
  end if;
  if exists (select 1 from public.payment_transactions
             where store_id = p_store_id and provider = 'manual' and status = 'pending') then
    perform private.fail('payment_pending', 'a payment is already being checked', '23505');
  end if;
  if exists (select 1 from public.payment_transactions
             where provider = 'manual' and provider_payment_id = v_ref and status <> 'failed') then
    perform private.fail('reference_used', 'this reference number was already used', '23505');
  end if;
  insert into public.payment_transactions (store_id, plan_id, provider, provider_payment_id, method,
    amount_centavos, status, recorded_by)
  values (p_store_id, p_plan_id, 'manual', v_ref, 'gcash', v_plan.price_centavos, 'pending', v_uid)
  returning * into v_tx;
  perform private.audit(p_store_id, 'billing.payment_submitted', 'payment_transaction', v_tx.id,
    jsonb_build_object('plan', p_plan_id, 'amount_centavos', v_tx.amount_centavos));
  return v_tx;
end;
$$;

create or replace function public.admin_review_manual_payment(p_payment_id uuid, p_approve boolean, p_note text default null)
returns public.payment_transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_platform_admin();
  v_tx public.payment_transactions;
  v_period record;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  select * into v_tx from public.payment_transactions where id = p_payment_id for update;
  if not found or v_tx.provider <> 'manual' then
    perform private.fail('not_found', 'payment not found', 'P0002');
  end if;
  if v_tx.status <> 'pending' then
    perform private.fail('already_reviewed', 'this payment was already checked', '23505');
  end if;
  if p_approve then
    select * into v_period from private.extend_subscription(v_tx.store_id, v_tx.plan_id);
    update public.payment_transactions
    set status = 'paid', paid_at = now(), period_start = v_period.period_start, period_end = v_period.period_end,
        reviewed_by = v_uid, reviewed_at = now(), review_note = v_note
    where id = v_tx.id returning * into v_tx;
  else
    if v_note is null then
      perform private.fail('reason_required', 'say why the payment is rejected', '22023');
    end if;
    update public.payment_transactions
    set status = 'failed', reviewed_by = v_uid, reviewed_at = now(), review_note = v_note
    where id = v_tx.id returning * into v_tx;
  end if;
  perform private.audit(v_tx.store_id, case when p_approve then 'admin.payment_approved' else 'admin.payment_rejected' end,
    'payment_transaction', v_tx.id, jsonb_build_object('plan', v_tx.plan_id, 'note', v_note));
  return v_tx;
end;
$$;

-- Payments waiting to be checked, oldest first.
create or replace function public.admin_pending_payments()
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
        'id', pt.id, 'store_id', pt.store_id, 'store_name', s.name, 'store_code', s.code,
        'owner_email', u.email, 'plan_id', pt.plan_id, 'amount_centavos', pt.amount_centavos,
        'reference', pt.provider_payment_id, 'submitted_at', pt.created_at,
        'current_period_end', sub.current_period_end)
      order by pt.created_at), '[]'::jsonb)
    from public.payment_transactions pt
    join public.stores s on s.id = pt.store_id
    join auth.users u on u.id = s.owner_id
    left join public.subscriptions sub on sub.store_id = s.id
    where pt.provider = 'manual' and pt.status = 'pending');
end;
$$;

-- my_stores: owners also get their paid payments and their latest GCash
-- submission (RLS shows payment rows to owners only).
create or replace function public.my_stores()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'store', to_jsonb(s),
      'role', m.role,
      'settings', to_jsonb(st),
      'subscription', jsonb_build_object(
        'plan_id', sub.plan_id, 'status', sub.status,
        'current_period_start', sub.current_period_start, 'current_period_end', sub.current_period_end),
      'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                       'amount_centavos', pt.amount_centavos, 'method', pt.method, 'plan_id', pt.plan_id,
                       'paid_at', pt.paid_at, 'provider', pt.provider) order by pt.paid_at), '[]'::jsonb)
                   from public.payment_transactions pt where pt.store_id = s.id and pt.status = 'paid'),
      'payment_request', (select jsonb_build_object(
                       'id', pt.id, 'status', pt.status, 'plan_id', pt.plan_id, 'amount_centavos', pt.amount_centavos,
                       'reference', pt.provider_payment_id, 'submitted_at', pt.created_at,
                       'reviewed_at', pt.reviewed_at, 'note', pt.review_note)
                   from public.payment_transactions pt
                   -- owner submissions only (admin-recorded payments are never pending or reviewed)
                   where pt.store_id = s.id and pt.provider = 'manual'
                     and (pt.status = 'pending' or pt.reviewed_by is not null)
                   order by pt.created_at desc limit 1))
    order by s.created_at), '[]'::jsonb)
  from public.store_members m
  join public.stores s on s.id = m.store_id and s.archived_at is null
  left join public.store_settings st on st.store_id = s.id
  left join public.subscriptions sub on sub.store_id = s.id
  where m.user_id = auth.uid() and m.status = 'active'
$$;

-- ---------------------------------------------------------------- grants

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.proname in ('clean_reference', 'submit_manual_payment', 'admin_review_manual_payment',
                        'admin_pending_payments', 'my_stores')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

grant execute on function
  public.submit_manual_payment(uuid, text, text),
  public.admin_review_manual_payment(uuid, boolean, text),
  public.admin_pending_payments(),
  public.my_stores()
to authenticated;
