-- FUNCTION PRIVILEGES. Postgres lets PUBLIC execute new functions by default
-- and Supabase grants anon too; lock everything down, then open what is needed.

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- Helpers RLS policies and triggers call as the signed-in user.
grant execute on function
  private.member_role(uuid),
  private.is_member(uuid),
  private.has_role(uuid, text[]),
  private.is_platform_admin(),
  private.shares_store(uuid),
  private.fail(text, text, text),
  private.try_uuid(text),
  private.stamp_row(),
  private.guard_permanent(),
  private.guard_payment_transaction()
to authenticated;

-- The app's API.
grant execute on function
  public.create_store(text, text, text, text, text),
  public.add_store_member(uuid, text, text),
  public.update_store_member(uuid, uuid, text, text),
  public.create_product(jsonb),
  public.update_product(jsonb),
  public.upsert_customer(jsonb),
  public.upsert_supplier(jsonb),
  public.upsert_category(jsonb),
  public.upsert_expense_category(jsonb),
  public.adjust_stock(jsonb),
  public.record_sale(jsonb),
  public.record_refund(jsonb),
  public.record_expense(jsonb),
  public.void_expense(uuid, uuid, text),
  public.record_credit_payment(jsonb),
  public.record_purchase(jsonb),
  public.open_cash_session(jsonb),
  public.close_cash_session(jsonb),
  public.record_cash_movement(jsonb),
  public.register_device(uuid, uuid, text, text, text),
  public.revoke_device(uuid, uuid),
  public.sync_push(uuid, uuid, jsonb),
  public.sync_pull(uuid, text, integer),
  public.sync_ack(uuid, uuid, text),
  public.admin_set_store_status(uuid, text, text),
  public.admin_record_manual_payment(uuid, text, text, text, bigint),
  public.admin_update_support_case(uuid, text, uuid)
to authenticated;

-- service_* functions stay service_role only (granted in the loop above).
