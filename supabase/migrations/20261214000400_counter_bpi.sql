-- BPI REPLACES MAYA AT THE COUNTER TOO (decided 2026-12-14).
-- Customers can now pay a store by BPI (the store's InstaPay QR, which most
-- bank apps and GCash can scan). 'bpi' is added wherever 'maya' was allowed:
-- sale payments, refunds, utang payments, and what restock and expenses were
-- paid from. 'maya' stays valid so older sales and records keep working; the
-- app no longer offers it.
-- Generated from the schema (every check and function that listed 'maya').

alter table public.credit_payments drop constraint credit_payments_method_check;
alter table public.credit_payments add constraint credit_payments_method_check CHECK ((method = ANY (ARRAY['cash'::text, 'gcash'::text, 'maya'::text, 'bpi'::text, 'bank'::text, 'other'::text])));
alter table public.expenses drop constraint expenses_paid_from_check;
alter table public.expenses add constraint expenses_paid_from_check CHECK ((paid_from = ANY (ARRAY['cash_drawer'::text, 'owner_pocket'::text, 'gcash'::text, 'maya'::text, 'bpi'::text, 'bank'::text, 'other'::text])));
alter table public.purchases drop constraint purchases_paid_from_check;
alter table public.purchases add constraint purchases_paid_from_check CHECK ((paid_from = ANY (ARRAY['cash_drawer'::text, 'owner_pocket'::text, 'gcash'::text, 'maya'::text, 'bpi'::text, 'bank'::text, 'credit'::text, 'other'::text])));
alter table public.refunds drop constraint refunds_method_check;
alter table public.refunds add constraint refunds_method_check CHECK ((method = ANY (ARRAY['cash'::text, 'gcash'::text, 'maya'::text, 'bpi'::text, 'card'::text, 'bank'::text, 'credit'::text])));
alter table public.sale_payments drop constraint sale_payments_method_check;
alter table public.sale_payments add constraint sale_payments_method_check CHECK ((method = ANY (ARRAY['cash'::text, 'gcash'::text, 'maya'::text, 'bpi'::text, 'card'::text, 'bank'::text, 'credit'::text])));

CREATE OR REPLACE FUNCTION public.record_refund(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  if v_method not in ('cash', 'gcash', 'maya', 'bpi', 'card', 'bank', 'credit') then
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
$function$
;

CREATE OR REPLACE FUNCTION public.record_sale(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_uid uuid := private.require_role(v_store, 'owner', 'manager', 'cashier');
  v_txn uuid := private.require_txn_id(p);
  v_existing public.sales;
  v_at timestamptz;
  v_sale_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  v_customer uuid := (p ->> 'customer_id')::uuid;
  v_session uuid;
  v_items jsonb := p -> 'items';
  v_payments jsonb := p -> 'payments';
  v_item jsonb;
  v_pay jsonb;
  v_n integer;
  v_prod record;
  v_qty numeric;
  v_price bigint;
  v_disc bigint;
  v_line bigint;
  v_subtotal bigint := 0;
  v_cost_total bigint := 0;
  v_discount bigint := private.cents(p, 'discount_centavos', 0);
  v_total bigint;
  v_paid bigint := 0;
  v_change bigint := 0;
  v_applied bigint := 0;
  v_cash_applied bigint := 0;
  v_credit_amount bigint := 0;
  v_account public.credit_accounts;
  v_credit_txn uuid;
  v_amount bigint;
  v_tendered bigint;
begin
  select * into v_existing from public.sales where store_id = v_store and client_txn_id = v_txn;
  if found then
    return jsonb_build_object('sale_id', v_existing.id, 'duplicate', true,
      'total_centavos', v_existing.total_centavos, 'change_centavos', v_existing.change_centavos);
  end if;

  v_at := private.check_occurred_at((p ->> 'occurred_at')::timestamptz);
  perform private.assert_store_writable(v_store, v_at);

  if jsonb_typeof(v_items) is distinct from 'array' or jsonb_array_length(v_items) = 0 then
    perform private.fail('empty_sale', 'a sale needs at least one item', '22023');
  end if;
  if jsonb_array_length(v_items) > 500 then
    perform private.fail('too_many_items', 'a sale can have at most 500 lines', '22023');
  end if;
  if v_customer is not null and not exists (
      select 1 from public.customers where store_id = v_store and id = v_customer) then
    perform private.fail('customer_not_found', 'customer not found', 'P0002');
  end if;

  -- Pass 1: validate lines and compute totals. Prices come from the device
  -- (the price shown at the counter, possibly offline); cost always comes from
  -- the server so profit figures cannot be manipulated.
  for v_item in select * from jsonb_array_elements(v_items) loop
    select pr.id, pr.cost_centavos, pr.price_centavos, u.allows_fraction
    into v_prod
    from public.products pr join public.units u on u.store_id = pr.store_id and u.id = pr.unit_id
    where pr.store_id = v_store and pr.id = (v_item ->> 'product_id')::uuid;
    if not found then
      perform private.fail('product_not_found', 'a product in the sale was not found', 'P0002');
    end if;
    v_qty := (v_item ->> 'qty')::numeric;
    if v_qty is null or v_qty <= 0 or v_qty <> round(v_qty, 3) then
      perform private.fail('bad_qty', 'quantities must be positive, up to 3 decimals', '22023');
    end if;
    if not v_prod.allows_fraction and v_qty <> trunc(v_qty) then
      perform private.fail('bad_qty', 'this unit is sold in whole numbers', '22023');
    end if;
    v_price := private.cents(v_item, 'unit_price_centavos', v_prod.price_centavos);
    v_disc := private.cents(v_item, 'discount_centavos', 0);
    if v_price < 0 or v_disc < 0 then
      perform private.fail('bad_amount', 'prices and discounts cannot be negative', '22023');
    end if;
    v_line := round(v_qty * v_price)::bigint - v_disc;
    if v_line < 0 then
      perform private.fail('bad_amount', 'a line discount is larger than the line', '22023');
    end if;
    v_subtotal := v_subtotal + v_line;
    v_cost_total := v_cost_total + round(v_qty * v_prod.cost_centavos)::bigint;
  end loop;

  if v_discount < 0 or v_discount > v_subtotal then
    perform private.fail('bad_amount', 'the discount is larger than the subtotal', '22023');
  end if;
  v_total := v_subtotal - v_discount;

  -- Payments. Omitted = one cash payment for the total.
  if v_payments is null or jsonb_typeof(v_payments) <> 'array' or jsonb_array_length(v_payments) = 0 then
    v_payments := case when v_total = 0 then '[]'::jsonb else jsonb_build_array(jsonb_build_object(
      'method', 'cash', 'amount_centavos', v_total,
      'tendered_centavos', coalesce(private.cents(p, 'cash_tendered_centavos'), v_total))) end;
  end if;
  if (select count(*) from jsonb_array_elements(v_payments) e where e ->> 'method' = 'cash') > 1
     or (select count(*) from jsonb_array_elements(v_payments) e where e ->> 'method' = 'credit') > 1 then
    perform private.fail('bad_payment', 'at most one cash and one credit payment per sale', '22023');
  end if;
  for v_pay in select * from jsonb_array_elements(v_payments) loop
    v_amount := private.cents(v_pay, 'amount_centavos');
    if v_amount is null or v_amount <= 0 then
      perform private.fail('bad_payment', 'payment amounts must be positive', '22023');
    end if;
    if v_pay ->> 'method' not in ('cash', 'gcash', 'maya', 'bpi', 'card', 'bank', 'credit') then
      perform private.fail('bad_payment', 'unknown payment method', '22023');
    end if;
    v_applied := v_applied + v_amount;
    if v_pay ->> 'method' = 'cash' then
      v_tendered := coalesce(private.cents(v_pay, 'tendered_centavos'), v_amount);
      if v_tendered < v_amount then
        perform private.fail('insufficient_cash', 'cash received is less than the amount due', '22023');
      end if;
      v_cash_applied := v_amount;
      v_paid := v_paid + v_tendered;
      v_change := v_tendered - v_amount;
    else
      v_paid := v_paid + v_amount;
      if v_pay ->> 'method' = 'credit' then
        v_credit_amount := v_amount;
      end if;
    end if;
  end loop;
  if v_applied <> v_total then
    perform private.fail('payment_mismatch', format('payments (%s) must equal the total (%s)', v_applied, v_total), '22023');
  end if;

  -- Utang: needs a customer, an open account and room under the limit.
  if v_credit_amount > 0 then
    if v_customer is null then
      perform private.fail('customer_required', 'utang needs a customer', '22023');
    end if;
    insert into public.credit_accounts (store_id, customer_id) values (v_store, v_customer)
    on conflict (store_id, customer_id) do nothing;
    select * into v_account from public.credit_accounts
    where store_id = v_store and customer_id = v_customer for update;
    if v_account.status <> 'open' then
      perform private.fail('credit_frozen', 'this customer''s utang account is not open', '42501');
    end if;
    if v_account.credit_limit_centavos is not null
       and v_account.balance_centavos + v_credit_amount > v_account.credit_limit_centavos then
      perform private.fail('credit_limit_exceeded', 'this would go over the customer''s utang limit', '22023');
    end if;
  end if;

  v_session := private.open_session_id(v_store);

  begin
    insert into public.sales (
      id, store_id, client_txn_id, device_id, cashier_id, customer_id, cash_session_id,
      subtotal_centavos, discount_centavos, total_centavos, paid_centavos, change_centavos,
      cost_total_centavos, note, occurred_at)
    values (
      v_sale_id, v_store, v_txn, (p ->> 'device_id')::uuid, v_uid, v_customer,
      case when v_cash_applied > 0 then v_session end,
      v_subtotal, v_discount, v_total, v_paid, v_change, v_cost_total, p ->> 'note', v_at);
  exception when unique_violation then
    -- A concurrent retry of the same sale won the race.
    select * into v_existing from public.sales where store_id = v_store and client_txn_id = v_txn;
    if found then
      return jsonb_build_object('sale_id', v_existing.id, 'duplicate', true,
        'total_centavos', v_existing.total_centavos, 'change_centavos', v_existing.change_centavos);
    end if;
    raise;
  end;

  -- Pass 2: lines and stock.
  for v_item, v_n in select e, o from jsonb_array_elements(v_items) with ordinality as x (e, o) loop
    select pr.id, pr.name, pr.cost_centavos, pr.price_centavos, pr.track_stock, u.code as unit_code
    into v_prod
    from public.products pr join public.units u on u.store_id = pr.store_id and u.id = pr.unit_id
    where pr.store_id = v_store and pr.id = (v_item ->> 'product_id')::uuid;
    v_qty := (v_item ->> 'qty')::numeric;
    v_price := private.cents(v_item, 'unit_price_centavos', v_prod.price_centavos);
    v_disc := private.cents(v_item, 'discount_centavos', 0);

    insert into public.sale_items (
      store_id, sale_id, line_no, product_id, name, unit_code, qty,
      unit_price_centavos, unit_cost_centavos, discount_centavos, line_total_centavos)
    values (
      v_store, v_sale_id, v_n, v_prod.id, coalesce(nullif(btrim(v_item ->> 'name'), ''), v_prod.name), v_prod.unit_code, v_qty,
      v_price, v_prod.cost_centavos, v_disc, round(v_qty * v_price)::bigint - v_disc);

    if v_prod.track_stock then
      insert into public.stock_movements (store_id, product_id, qty_delta, reason, unit_cost_centavos,
        source_type, source_id, created_by, device_id, occurred_at)
      values (v_store, v_prod.id, -v_qty, 'sale', v_prod.cost_centavos, 'sale', v_sale_id, v_uid,
        (p ->> 'device_id')::uuid, v_at);
    end if;
  end loop;

  for v_pay in select * from jsonb_array_elements(v_payments) loop
    v_amount := private.cents(v_pay, 'amount_centavos');
    v_credit_txn := null;
    if v_pay ->> 'method' = 'credit' then
      insert into public.credit_transactions (store_id, account_id, kind, delta_centavos, sale_id, created_by, occurred_at)
      values (v_store, v_account.id, 'charge', v_amount, v_sale_id, v_uid, v_at)
      returning id into v_credit_txn;
    end if;
    insert into public.sale_payments (store_id, sale_id, method, amount_centavos, tendered_centavos, reference, credit_transaction_id)
    values (v_store, v_sale_id, v_pay ->> 'method', v_amount,
      case when v_pay ->> 'method' = 'cash' then coalesce(private.cents(v_pay, 'tendered_centavos'), v_amount) end,
      v_pay ->> 'reference', v_credit_txn);
  end loop;

  if v_cash_applied > 0 and v_session is not null then
    insert into public.cash_movements (store_id, session_id, kind, amount_centavos, source_type, source_id, created_by, occurred_at)
    values (v_store, v_session, 'sale', v_cash_applied, 'sale', v_sale_id, v_uid, v_at);
  end if;

  return jsonb_build_object('sale_id', v_sale_id, 'duplicate', false,
    'total_centavos', v_total, 'change_centavos', v_change);
end;
$function$
;

