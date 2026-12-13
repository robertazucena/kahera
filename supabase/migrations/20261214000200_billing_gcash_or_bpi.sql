-- Plan payments by GCash OR BPI (replaces Maya, 2026-12-14). Both are Kahera's
-- InstaPay QR codes, so owners can scan them from GCash, BPI or most bank apps.
-- Old Maya payment rows stay valid; new submissions accept gcash or bpi.
-- Reference formats: GCash receipts show 13 digits; BPI/InstaPay receipts may
-- mix letters and digits, so BPI accepts A-Z/0-9 (stored upper case).

alter table public.payment_transactions drop constraint payment_transactions_method_check;
alter table public.payment_transactions add constraint payment_transactions_method_check
  check (method in ('gcash', 'maya', 'bpi', 'card', 'cash', 'bank', 'other'));

create or replace function private.clean_reference(p_reference text, p_method text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
           when p_method = 'gcash' and r ~ '^[0-9]{10,20}$' then r
           when p_method in ('bpi', 'maya') and r ~ '^[A-Z0-9]{6,30}$' and r ~ '[0-9]' then r
         end
  from (select upper(regexp_replace(coalesce(p_reference, ''), '[\s-]', '', 'g')) as r) x
$$;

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
  if v_method not in ('gcash', 'bpi') then
    perform private.fail('bad_method', 'pay with GCash or BPI', '22023');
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

revoke all on function private.clean_reference(text, text) from public, anon, authenticated;
grant execute on function private.clean_reference(text, text) to service_role;
revoke all on function public.submit_manual_payment(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_manual_payment(uuid, text, text, text) to service_role, authenticated;
