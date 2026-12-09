-- Refunds: a sale rung up offline doesn't know its sale_item ids yet, so a
-- refund line can name the item by its line_no (its place in the sale, from 1)
-- instead of sale_item_id. Otherwise unchanged.

create or replace function public.record_refund(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_uid uuid := private.require_role(v_store, 'owner', 'manager');
  v_txn uuid := private.require_txn_id(p);
  v_at timestamptz;
  v_sale public.sales;
  v_si public.sale_items;
  v_item jsonb;
  v_items jsonb := p -> 'items';
  v_lines jsonb := '[]'::jsonb;
  v_method text := coalesce(p ->> 'method', 'cash');
  v_restock boolean := coalesce((p ->> 'restock')::boolean, true);
  v_refund_id uuid := gen_random_uuid();
  v_qty numeric;
  v_line_amount bigint;
  v_lines_total bigint := 0;
  v_amount bigint;
  v_already bigint;
  v_full boolean;
  v_account public.credit_accounts;
  v_session uuid;
  v_existing public.refunds;
begin
  select * into v_existing from public.refunds where store_id = v_store and client_txn_id = v_txn;
  if found then
    return jsonb_build_object('refund_id', v_existing.id, 'duplicate', true, 'amount_centavos', v_existing.amount_centavos);
  end if;
  v_at := private.check_occurred_at((p ->> 'occurred_at')::timestamptz);
  perform private.assert_store_writable(v_store, v_at);
  if v_method not in ('cash', 'gcash', 'maya', 'card', 'bank', 'credit') then
    perform private.fail('bad_payment', 'unknown refund method', '22023');
  end if;
  if coalesce(btrim(p ->> 'reason'), '') = '' then
    perform private.fail('reason_required', 'a refund needs a reason', '22023');
  end if;

  select * into v_sale from public.sales where store_id = v_store and id = (p ->> 'sale_id')::uuid for update;
  if not found then
    perform private.fail('sale_not_found', 'sale not found', 'P0002');
  end if;
  if v_sale.status = 'refunded' then
    perform private.fail('already_refunded', 'this sale is already fully refunded', '22023');
  end if;

  -- No items listed = refund everything not yet refunded.
  if v_items is null or jsonb_typeof(v_items) <> 'array' or jsonb_array_length(v_items) = 0 then
    select coalesce(jsonb_agg(jsonb_build_object('sale_item_id', id, 'qty', qty - refunded_qty)), '[]'::jsonb)
    into v_items
    from public.sale_items where store_id = v_store and sale_id = v_sale.id and refunded_qty < qty;
  end if;

  -- Pass 1: validate every line and price it.
  for v_item in select * from jsonb_array_elements(v_items) loop
    select * into v_si from public.sale_items
    where store_id = v_store and sale_id = v_sale.id
      and (id = (v_item ->> 'sale_item_id')::uuid
           or (v_item ->> 'sale_item_id' is null and line_no = (v_item ->> 'line_no')::integer))
    for update;
    if not found then
      perform private.fail('sale_item_not_found', 'item is not part of this sale', 'P0002');
    end if;
    v_qty := (v_item ->> 'qty')::numeric;
    if v_qty is null or v_qty <= 0 then
      perform private.fail('bad_qty', 'refund quantities must be positive', '22023');
    end if;
    if v_qty > v_si.qty - v_si.refunded_qty then
      perform private.fail('over_refund', 'cannot refund more than was sold', '22023');
    end if;
    if v_si.refunded_qty + v_qty = v_si.qty then
      -- Last units of the line: return exactly what is left of it.
      select coalesce(sum(amount_centavos), 0) into v_already
      from public.refund_items where store_id = v_store and sale_item_id = v_si.id;
      v_line_amount := v_si.line_total_centavos - v_already;
    else
      v_line_amount := round(v_si.line_total_centavos * v_qty / v_si.qty)::bigint;
    end if;
    v_lines_total := v_lines_total + v_line_amount;
    v_lines := v_lines || jsonb_build_object('sale_item_id', v_si.id, 'product_id', v_si.product_id,
      'qty', v_qty, 'amount', v_line_amount, 'unit_cost', v_si.unit_cost_centavos);
  end loop;

  -- Is every unit of the sale refunded after this?
  select not exists (
    select 1 from public.sale_items si
    where si.store_id = v_store and si.sale_id = v_sale.id
      and si.qty - si.refunded_qty - coalesce((
        select sum((l ->> 'qty')::numeric) from jsonb_array_elements(v_lines) l
        where (l ->> 'sale_item_id')::uuid = si.id), 0) > 0)
  into v_full;

  -- A sale-level discount is shared out in proportion; a full refund returns
  -- exactly what is left so rounding never drifts.
  if v_full then
    v_amount := v_sale.total_centavos - v_sale.refunded_centavos;
  elsif v_sale.subtotal_centavos > 0 then
    v_amount := least(round(v_lines_total::numeric * v_sale.total_centavos / v_sale.subtotal_centavos)::bigint,
                      v_sale.total_centavos - v_sale.refunded_centavos);
  else
    v_amount := 0;
  end if;
  if v_amount <= 0 then
    perform private.fail('nothing_to_refund', 'the refund amount is zero', '22023');
  end if;

  if v_method = 'cash' then
    v_session := private.open_session_id(v_store);
  end if;

  -- Pass 2: write.
  insert into public.refunds (id, store_id, client_txn_id, sale_id, amount_centavos, method, restock, reason,
    cash_session_id, device_id, refunded_by, occurred_at)
  values (v_refund_id, v_store, v_txn, v_sale.id, v_amount, v_method, v_restock, btrim(p ->> 'reason'),
    v_session, (p ->> 'device_id')::uuid, v_uid, v_at);

  for v_item in select * from jsonb_array_elements(v_lines) loop
    insert into public.refund_items (store_id, refund_id, sale_item_id, qty, amount_centavos)
    values (v_store, v_refund_id, (v_item ->> 'sale_item_id')::uuid, (v_item ->> 'qty')::numeric, (v_item ->> 'amount')::bigint);
    update public.sale_items set refunded_qty = refunded_qty + (v_item ->> 'qty')::numeric
    where store_id = v_store and id = (v_item ->> 'sale_item_id')::uuid;
    if v_restock and exists (
        select 1 from public.products where store_id = v_store and id = (v_item ->> 'product_id')::uuid and track_stock) then
      insert into public.stock_movements (store_id, product_id, qty_delta, reason, unit_cost_centavos,
        source_type, source_id, created_by, device_id, occurred_at)
      values (v_store, (v_item ->> 'product_id')::uuid, (v_item ->> 'qty')::numeric, 'refund', (v_item ->> 'unit_cost')::bigint,
        'refund', v_refund_id, v_uid, (p ->> 'device_id')::uuid, v_at);
    end if;
  end loop;

  update public.sales
  set refunded_centavos = refunded_centavos + v_amount,
      status = case when refunded_centavos + v_amount = total_centavos then 'refunded' else 'partially_refunded' end
  where id = v_sale.id;

  if v_method = 'credit' then
    select * into v_account from public.credit_accounts
    where store_id = v_store and customer_id = v_sale.customer_id for update;
    if v_sale.customer_id is null or not found then
      perform private.fail('no_credit_account', 'this sale has no utang account to credit', '22023');
    end if;
    if v_amount > v_account.balance_centavos then
      perform private.fail('credit_balance_too_low', 'refund is larger than the customer''s utang; refund in cash instead', '22023');
    end if;
    insert into public.credit_transactions (store_id, account_id, kind, delta_centavos, refund_id, created_by, occurred_at)
    values (v_store, v_account.id, 'refund', -v_amount, v_refund_id, v_uid, v_at);
  elsif v_session is not null then
    insert into public.cash_movements (store_id, session_id, kind, amount_centavos, source_type, source_id, created_by, occurred_at)
    values (v_store, v_session, 'refund', -v_amount, 'refund', v_refund_id, v_uid, v_at);
  end if;

  perform private.audit(v_store, 'sale.refunded', 'refund', v_refund_id,
    jsonb_build_object('sale_id', v_sale.id, 'amount_centavos', v_amount, 'method', v_method));
  return jsonb_build_object('refund_id', v_refund_id, 'duplicate', false, 'amount_centavos', v_amount);
end;
$$;
