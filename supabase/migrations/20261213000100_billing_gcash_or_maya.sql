-- Plan payments by GCash OR Maya (still checked by hand until PayMongo).
-- The owner picks the wallet they paid Kahera with; the payment row records it
-- (method 'gcash' or 'maya') and the admin list shows it.
-- Reference formats: GCash receipts show 13 digits; Maya receipts show a
-- reference made of letters and digits, so Maya accepts A-Z/0-9 (stored upper case).

create or replace function private.clean_reference(p_reference text, p_method text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
           when p_method = 'gcash' and r ~ '^[0-9]{10,20}$' then r
           when p_method = 'maya' and r ~ '^[A-Z0-9]{6,24}$' and r ~ '[0-9]' then r
         end
  from (select upper(regexp_replace(coalesce(p_reference, ''), '[\s-]', '', 'g')) as r) x
$$;

drop function if exists public.submit_manual_payment(uuid, text, text);

create or replace function public.submit_manual_payment(p_store_id uuid, p_plan_id text, p_reference text,
  p_method text default 'gcash')
returns public.payment_transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans;
  v_method text := lower(coalesce(p_method, 'gcash'));
  v_ref text;
  v_tx public.payment_transactions;
begin
  perform private.require_role(p_store_id, 'owner');
  if v_method not in ('gcash', 'maya') then
    perform private.fail('bad_method', 'pay with GCash or Maya', '22023');
  end if;
  v_ref := private.clean_reference(p_reference, v_method);
  if not exists (select 1 from public.stores where id = p_store_id and archived_at is null) then
    perform private.fail('store_not_found', 'store not found', 'P0002');
  end if;
  select * into v_plan from public.plans where id = p_plan_id and not is_trial and is_active;
  if not found then
    perform private.fail('bad_plan', 'unknown paid plan', '22023');
  end if;
  if v_ref is null then
    perform private.fail('bad_reference', 'enter the reference number from your receipt', '22023');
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
  values (p_store_id, p_plan_id, 'manual', v_ref, v_method, v_plan.price_centavos, 'pending', v_uid)
  returning * into v_tx;
  perform private.audit(p_store_id, 'billing.payment_submitted', 'payment_transaction', v_tx.id,
    jsonb_build_object('plan', p_plan_id, 'amount_centavos', v_tx.amount_centavos, 'method', v_method));
  return v_tx;
end;
$$;

-- Admin list: add the wallet so the admin knows which app to check.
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
        'reference', pt.provider_payment_id, 'method', pt.method, 'submitted_at', pt.created_at,
        'current_period_end', sub.current_period_end)
      order by pt.created_at), '[]'::jsonb)
    from public.payment_transactions pt
    join public.stores s on s.id = pt.store_id
    join auth.users u on u.id = s.owner_id
    left join public.subscriptions sub on sub.store_id = s.id
    where pt.provider = 'manual' and pt.status = 'pending');
end;
$$;

revoke all on function private.clean_reference(text, text) from public, anon, authenticated;
grant execute on function private.clean_reference(text, text) to service_role;
revoke all on function public.submit_manual_payment(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_manual_payment(uuid, text, text, text) to service_role, authenticated;
