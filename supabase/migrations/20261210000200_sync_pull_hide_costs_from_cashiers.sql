-- Cashiers' phones no longer receive costs: products.cost_centavos,
-- sale_items/stock_movements/purchase_items.unit_cost_centavos,
-- sales.cost_total_centavos and purchases.total_centavos are left out of
-- sync_pull for cashiers. The reply says which view it is ('full' or
-- 'cashier'); when that changes (a cashier is promoted, or demoted), the phone
-- throws away its copy and downloads the store again.
--
-- (Members can still read these columns through the REST API under RLS; the
-- screens and the phone's copy are what this closes. See docs/sync.md.)

create or replace function public.sync_pull(p_store_id uuid, p_cursor text default null, p_limit integer default 500)
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 500), 1), 1000);
  v_xid xid8 := '0';
  v_key text := '';
  v_horizon xid8 := pg_snapshot_xmin(pg_current_snapshot());
  v_sql text := '';
  v_tables text[] := array[
    'stores', 'store_settings', 'store_members', 'subscriptions', 'units', 'categories', 'products', 'inventory_balances',
    'stock_movements', 'customers', 'credit_accounts', 'credit_transactions', 'credit_payments',
    'sales', 'sale_items', 'sale_payments', 'refunds', 'refund_items', 'suppliers', 'purchases',
    'purchase_items', 'expense_categories', 'expenses', 'cash_sessions', 'cash_movements', 'devices'];
  t text;
  v_rows jsonb;
  v_count integer;
  v_last jsonb;
  -- Cashiers never receive what things cost.
  v_cashier boolean := private.member_role(p_store_id) = 'cashier';
begin
  if not private.is_member(p_store_id) then
    perform private.fail('forbidden', 'you do not have permission for this store', '42501');
  end if;
  if p_cursor is not null and p_cursor <> '' then
    v_xid := split_part(p_cursor, ':', 1)::xid8;
    v_key := substr(p_cursor, length(split_part(p_cursor, ':', 1)) + 2);
  end if;

  foreach t in array v_tables loop
    v_sql := v_sql || case when v_sql = '' then '' else ' union all ' end || format(
      'select %1$L::text as tbl, %1$L || '':'' || (%2$s)::text as k, x.row_xid,
         case when $5 then to_jsonb(x) - %4$L::text[] else to_jsonb(x) end as r
       from public.%1$I x where %3$s = $1 and x.row_xid < $4
         and (x.row_xid > $2 or (x.row_xid = $2 and %1$L || '':'' || (%2$s)::text > $3))',
      t,
      case t when 'inventory_balances' then 'x.product_id' when 'store_settings' then 'x.store_id' else 'x.id' end,
      case t when 'stores' then 'x.id' else 'x.store_id' end,
      case t when 'purchases' then '{total_centavos}' else '{cost_centavos,unit_cost_centavos,cost_total_centavos}' end);
  end loop;

  execute format(
    'select coalesce(jsonb_agg(jsonb_build_object(''table'', tbl, ''key'', k, ''xid'', row_xid::text, ''row'', r) order by row_xid, k), ''[]''::jsonb), count(*)
     from (select * from (%s) u order by row_xid, k limit %s) s', v_sql, v_limit + 1)
  into v_rows, v_count
  using p_store_id, v_xid, v_key, v_horizon, v_cashier;

  if v_count > v_limit then
    v_rows := v_rows - v_limit;
    v_last := v_rows -> (v_limit - 1);
    return jsonb_build_object(
      'changes', (select jsonb_agg(jsonb_build_object('table', e ->> 'table', 'row', e -> 'row')) from jsonb_array_elements(v_rows) e),
      'cursor', (v_last ->> 'xid') || ':' || (v_last ->> 'key'),
      'has_more', true,
      'view', case when v_cashier then 'cashier' else 'full' end);
  end if;
  return jsonb_build_object(
    'changes', coalesce((select jsonb_agg(jsonb_build_object('table', e ->> 'table', 'row', e -> 'row')) from jsonb_array_elements(v_rows) e), '[]'::jsonb),
    'cursor', v_horizon::text || ':',
    'has_more', false,
    'view', case when v_cashier then 'cashier' else 'full' end);
end;
$$;

grant execute on function public.sync_pull(uuid, text, integer) to authenticated;
