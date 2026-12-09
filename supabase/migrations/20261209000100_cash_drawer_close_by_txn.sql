-- Cash drawer: a drawer opened offline doesn't know its server id yet, so
-- closing it can name it by the client_txn_id it was opened with
-- (session_txn_id) instead of session_id. Otherwise unchanged.

create or replace function public.close_cash_session(p jsonb)
returns public.cash_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_uid uuid := private.require_role(v_store, 'owner', 'manager', 'cashier');
  v_session public.cash_sessions;
  v_expected bigint;
  v_counted bigint := private.cents(p, 'counted_cash_centavos');
begin
  select * into v_session from public.cash_sessions
  where store_id = v_store
    and (id = (p ->> 'session_id')::uuid
         or (p ->> 'session_id' is null and client_txn_id = (p ->> 'session_txn_id')::uuid))
  for update;
  if not found then
    perform private.fail('not_found', 'cash session not found', 'P0002');
  end if;
  if v_session.status = 'closed' then
    return v_session;  -- idempotent
  end if;
  if v_counted is null or v_counted < 0 then
    perform private.fail('bad_amount', 'counted cash is required', '22023');
  end if;
  select v_session.opening_float_centavos + coalesce(sum(amount_centavos), 0) into v_expected
  from public.cash_movements where store_id = v_store and session_id = v_session.id;

  update public.cash_sessions
  set status = 'closed', expected_cash_centavos = v_expected, counted_cash_centavos = v_counted,
      difference_centavos = v_counted - v_expected, closed_by = v_uid,
      closed_at = private.check_occurred_at((p ->> 'occurred_at')::timestamptz), close_note = p ->> 'note'
  where id = v_session.id
  returning * into v_session;

  if v_session.difference_centavos <> 0 then
    perform private.audit(v_store, 'cash.variance', 'cash_session', v_session.id,
      jsonb_build_object('expected', v_expected, 'counted', v_counted));
  end if;
  return v_session;
end;
$$;
