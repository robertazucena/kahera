-- SECURE OPERATIONS (RPC). Every function here:
--   1. requires a signed-in user and the right store role,
--   2. checks the store is active and paid (for writes),
--   3. validates input and does all its writes in ONE transaction,
--   4. is idempotent: client_txn_id (or a client-generated id) makes a retry
--      return the first result instead of writing twice.
-- They are SECURITY DEFINER with an empty search_path; every name is qualified.

-- ---------------------------------------------------------------- helpers

create or replace function private.require_role(p_store_id uuid, variadic p_roles text[])
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    perform private.fail('not_authenticated', 'sign in required', '28000');
  end if;
  if p_store_id is null or not private.has_role(p_store_id, variadic p_roles) then
    perform private.fail('forbidden', 'you do not have permission for this store', '42501');
  end if;
  return v_uid;
end;
$$;

create or replace function private.open_session_id(p_store_id uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.cash_sessions where store_id = p_store_id and status = 'open'
$$;

create or replace function private.require_txn_id(p jsonb)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p ->> 'client_txn_id' is null then
    perform private.fail('missing_client_txn_id', 'client_txn_id is required', '22023');
  end if;
  return (p ->> 'client_txn_id')::uuid;
end;
$$;

create or replace function private.cents(p jsonb, p_key text, p_default bigint default null)
returns bigint
language plpgsql
immutable
set search_path = ''
as $$
declare
  v numeric;
begin
  if p ->> p_key is null then
    return p_default;
  end if;
  v := (p ->> p_key)::numeric;
  if v <> trunc(v) then
    perform private.fail('bad_amount', format('%s must be whole centavos', p_key), '22023');
  end if;
  return v::bigint;
end;
$$;

create or replace function private.extend_subscription(p_store_id uuid, p_plan_id text, out period_start timestamptz, out period_end timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.subscriptions;
  v_days integer;
begin
  select period_days into v_days from public.plans where id = p_plan_id and not is_trial;
  if v_days is null then
    perform private.fail('bad_plan', 'unknown paid plan', '22023');
  end if;
  select * into v_sub from public.subscriptions where store_id = p_store_id for update;
  if not found then
    perform private.fail('no_subscription', 'store has no subscription row', 'P0002');
  end if;
  period_start := greatest(now(), v_sub.current_period_end);
  period_end := period_start + v_days * interval '1 day';
  update public.subscriptions
  set plan_id = p_plan_id,
      status = 'active',
      current_period_start = least(v_sub.current_period_start, period_start),
      current_period_end = period_end,
      canceled_at = null
  where id = v_sub.id;
end;
$$;

-- ---------------------------------------------------------------- stores & members

create or replace function public.create_store(
  p_name text,
  p_owner_name text default null,
  p_phone text default null,
  p_barangay text default null,
  p_city text default null)
returns public.stores
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_store public.stores;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_tries integer := 0;
begin
  if v_uid is null then
    perform private.fail('not_authenticated', 'sign in required', '28000');
  end if;
  if (select count(*) from public.stores where owner_id = v_uid and archived_at is null) >= 5 then
    perform private.fail('store_limit', 'an account can own at most 5 stores', '22023');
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

  insert into public.stores (code, name, owner_id, owner_name, phone, barangay, city)
  values (
    v_code, btrim(p_name), v_uid,
    nullif(btrim(p_owner_name), ''),
    nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g'), ''),
    nullif(btrim(p_barangay), ''),
    nullif(btrim(p_city), ''))
  returning * into v_store;

  insert into public.store_members (store_id, user_id, role) values (v_store.id, v_uid, 'owner');

  insert into public.subscriptions (store_id, plan_id, status, current_period_start, current_period_end)
  select v_store.id, id, 'trialing', now(), now() + period_days * interval '1 day'
  from public.plans where id = 'trial';

  -- Defaults match the current app.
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

  perform private.audit(v_store.id, 'store.created', 'store', v_store.id, jsonb_build_object('code', v_code));
  return v_store;
end;
$$;

create or replace function public.add_store_member(p_store_id uuid, p_email text, p_role text)
returns public.store_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_role(p_store_id, 'owner');
  v_user uuid;
  v_member public.store_members;
begin
  if p_role not in ('manager', 'cashier') then
    perform private.fail('bad_role', 'role must be manager or cashier', '22023');
  end if;
  perform private.assert_store_writable(p_store_id);
  select id into v_user from auth.users where lower(email) = lower(btrim(p_email));
  if v_user is null then
    perform private.fail('user_not_found', 'no Kahera account uses that email yet', 'P0002');
  end if;

  select * into v_member from public.store_members where store_id = p_store_id and user_id = v_user;
  if found then
    if v_member.role = 'owner' then
      perform private.fail('already_member', 'that account already owns this store', '23505');
    end if;
    if v_member.status = 'active' then
      perform private.fail('already_member', 'that account is already a member', '23505');
    end if;
    update public.store_members set status = 'active', role = p_role, invited_by = v_uid
    where id = v_member.id returning * into v_member;
  else
    insert into public.store_members (store_id, user_id, role, invited_by)
    values (p_store_id, v_user, p_role, v_uid)
    returning * into v_member;
  end if;

  perform private.audit(p_store_id, 'member.added', 'store_member', v_member.id,
    jsonb_build_object('user_id', v_user, 'role', p_role));
  return v_member;
end;
$$;

create or replace function public.update_store_member(
  p_store_id uuid, p_user_id uuid, p_role text default null, p_status text default null)
returns public.store_members
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.store_members;
begin
  perform private.require_role(p_store_id, 'owner');
  select * into v_member from public.store_members where store_id = p_store_id and user_id = p_user_id for update;
  if not found then
    perform private.fail('not_found', 'member not found', 'P0002');
  end if;
  if v_member.role = 'owner' then
    perform private.fail('owner_locked', 'the owner''s membership cannot be changed', '42501');
  end if;
  if p_role is not null and p_role not in ('manager', 'cashier') then
    perform private.fail('bad_role', 'role must be manager or cashier', '22023');
  end if;
  update public.store_members
  set role = coalesce(p_role, role), status = coalesce(p_status, status)
  where id = v_member.id
  returning * into v_member;
  perform private.audit(p_store_id, 'member.updated', 'store_member', v_member.id,
    jsonb_build_object('role', v_member.role, 'status', v_member.status));
  return v_member;
end;
$$;

-- ---------------------------------------------------------------- catalog

create or replace function public.create_product(p jsonb)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_uid uuid := private.require_role(v_store, 'owner', 'manager');
  v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  v_product public.products;
  v_unit uuid;
  v_qty numeric := coalesce((p ->> 'opening_qty')::numeric, 0);
begin
  select * into v_product from public.products where id = v_id;
  if found then
    if v_product.store_id <> v_store then
      perform private.fail('id_conflict', 'that product id belongs to another store', '23505');
    end if;
    return v_product;  -- idempotent replay
  end if;
  perform private.assert_store_writable(v_store);

  v_unit := (p ->> 'unit_id')::uuid;
  if v_unit is null then
    select id into v_unit from public.units
    where store_id = v_store and code = coalesce(p ->> 'unit_code', 'pc') and archived_at is null;
    if v_unit is null then
      perform private.fail('unit_not_found', 'unknown unit', 'P0002');
    end if;
  end if;
  if v_qty < 0 then
    perform private.fail('bad_qty', 'opening_qty cannot be negative', '22023');
  end if;

  insert into public.products (
    id, store_id, category_id, unit_id, name, sku, barcode, price_centavos, cost_centavos,
    low_stock_qty, track_stock, image_path, icon)
  values (
    v_id, v_store, (p ->> 'category_id')::uuid, v_unit, btrim(p ->> 'name'),
    nullif(btrim(p ->> 'sku'), ''), nullif(btrim(p ->> 'barcode'), ''),
    private.cents(p, 'price_centavos'), private.cents(p, 'cost_centavos', 0),
    coalesce((p ->> 'low_stock_qty')::numeric, 5), coalesce((p ->> 'track_stock')::boolean, true),
    p ->> 'image_path', p ->> 'icon')
  returning * into v_product;

  if v_qty > 0 then
    insert into public.stock_movements (store_id, product_id, qty_delta, reason, unit_cost_centavos, created_by, device_id, occurred_at)
    values (v_store, v_id, v_qty, 'opening', v_product.cost_centavos, v_uid, (p ->> 'device_id')::uuid,
            private.check_occurred_at((p ->> 'occurred_at')::timestamptz));
  end if;
  return v_product;
end;
$$;

create or replace function public.update_product(p jsonb)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_id uuid := (p ->> 'id')::uuid;
  v_old public.products;
  v_new public.products;
begin
  perform private.require_role(v_store, 'owner', 'manager');
  perform private.assert_store_writable(v_store);
  select * into v_old from public.products where store_id = v_store and id = v_id for update;
  if not found then
    perform private.fail('not_found', 'product not found', 'P0002');
  end if;

  update public.products set
    name           = case when p ? 'name' then btrim(p ->> 'name') else name end,
    category_id    = case when p ? 'category_id' then (p ->> 'category_id')::uuid else category_id end,
    unit_id        = case when p ? 'unit_id' then (p ->> 'unit_id')::uuid else unit_id end,
    sku            = case when p ? 'sku' then nullif(btrim(p ->> 'sku'), '') else sku end,
    barcode        = case when p ? 'barcode' then nullif(btrim(p ->> 'barcode'), '') else barcode end,
    price_centavos = case when p ? 'price_centavos' then private.cents(p, 'price_centavos') else price_centavos end,
    cost_centavos  = case when p ? 'cost_centavos' then private.cents(p, 'cost_centavos') else cost_centavos end,
    low_stock_qty  = case when p ? 'low_stock_qty' then (p ->> 'low_stock_qty')::numeric else low_stock_qty end,
    track_stock    = case when p ? 'track_stock' then (p ->> 'track_stock')::boolean else track_stock end,
    image_path     = case when p ? 'image_path' then p ->> 'image_path' else image_path end,
    icon           = case when p ? 'icon' then p ->> 'icon' else icon end,
    archived_at    = case when p ? 'archived'
                          then case when (p ->> 'archived')::boolean then coalesce(archived_at, now()) else null end
                          else archived_at end
  where id = v_id
  returning * into v_new;

  if v_new.price_centavos <> v_old.price_centavos then
    perform private.audit(v_store, 'product.price_changed', 'product', v_id,
      jsonb_build_object('from', v_old.price_centavos, 'to', v_new.price_centavos));
  end if;
  return v_new;
end;
$$;

-- Generic upsert for simple master data used by offline sync. Columns are a
-- fixed allow-list per table; store_id comes from the caller, never the row.
create or replace function private.upsert_master(p_table text, p jsonb, p_roles text[])
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_id uuid := coalesce((p ->> 'id')::uuid, gen_random_uuid());
  v_cols text[];
  v_existing uuid;
  v_row jsonb;
  v_set text;
begin
  perform private.require_role(v_store, variadic p_roles);
  perform private.assert_store_writable(v_store);
  v_cols := case p_table
    when 'customers' then array['name', 'phone', 'address', 'notes']
    when 'suppliers' then array['name', 'phone', 'notes']
    when 'categories' then array['name', 'sort']
    when 'expense_categories' then array['name', 'sort']
  end;
  if v_cols is null then
    perform private.fail('bad_table', 'unsupported table', '22023');
  end if;

  execute format('select store_id from public.%I where id = $1', p_table) into v_existing using v_id;
  if v_existing is not null and v_existing <> v_store then
    perform private.fail('id_conflict', 'that id belongs to another store', '23505');
  end if;

  if v_existing is null then
    execute format(
      'insert into public.%1$I (id, store_id, %2$s) select $1, $2, %2$s from jsonb_populate_record(null::public.%1$I, $3) returning to_jsonb(%1$I.*)',
      p_table, array_to_string(v_cols, ', '))
    into v_row using v_id, v_store, p;
  else
    select string_agg(format('%1$I = case when $2 ? %2$L then r.%1$I else t.%1$I end', c, c), ', ')
    into v_set from unnest(v_cols || array['archived_at']) c;
    execute format(
      'update public.%1$I t set %2$s from jsonb_populate_record(null::public.%1$I, $2) r where t.id = $1 returning to_jsonb(t.*)',
      p_table, v_set)
    into v_row using v_id, (p - 'archived_at') || case when p ? 'archived'
                                     then jsonb_build_object('archived_at', case when (p ->> 'archived')::boolean then now() end)
                                     else '{}'::jsonb end;
  end if;
  return v_row;
end;
$$;

create or replace function public.upsert_customer(p jsonb)
returns jsonb language sql security definer set search_path = ''
as $$ select private.upsert_master('customers', p, array['owner', 'manager', 'cashier']) $$;

create or replace function public.upsert_supplier(p jsonb)
returns jsonb language sql security definer set search_path = ''
as $$ select private.upsert_master('suppliers', p, array['owner', 'manager']) $$;

create or replace function public.upsert_category(p jsonb)
returns jsonb language sql security definer set search_path = ''
as $$ select private.upsert_master('categories', p, array['owner', 'manager']) $$;

create or replace function public.upsert_expense_category(p jsonb)
returns jsonb language sql security definer set search_path = ''
as $$ select private.upsert_master('expense_categories', p, array['owner', 'manager']) $$;

-- ---------------------------------------------------------------- inventory

create or replace function public.adjust_stock(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_uid uuid := private.require_role(v_store, 'owner', 'manager');
  v_txn uuid := private.require_txn_id(p);
  v_product uuid := (p ->> 'product_id')::uuid;
  v_reason text := coalesce(p ->> 'reason', 'adjustment');
  v_at timestamptz;
  v_delta numeric;
  v_on_hand numeric;
  v_move uuid;
begin
  select id into v_move from public.stock_movements where store_id = v_store and client_txn_id = v_txn;
  if found then
    select on_hand into v_on_hand from public.inventory_balances where store_id = v_store and product_id = v_product;
    return jsonb_build_object('movement_id', v_move, 'on_hand', v_on_hand, 'duplicate', true);
  end if;
  v_at := private.check_occurred_at((p ->> 'occurred_at')::timestamptz);
  perform private.assert_store_writable(v_store, v_at);
  if v_reason not in ('adjustment', 'waste', 'count') then
    perform private.fail('bad_reason', 'reason must be adjustment, waste or count', '22023');
  end if;
  if not exists (select 1 from public.products where store_id = v_store and id = v_product) then
    perform private.fail('product_not_found', 'product not found', 'P0002');
  end if;

  select on_hand into v_on_hand from public.inventory_balances
  where store_id = v_store and product_id = v_product for update;

  if v_reason = 'count' then
    v_delta := (p ->> 'counted_qty')::numeric - coalesce(v_on_hand, 0);
  else
    v_delta := (p ->> 'qty_delta')::numeric;
    if v_reason = 'waste' and v_delta > 0 then
      v_delta := -v_delta;
    end if;
  end if;
  if v_delta is null then
    perform private.fail('bad_qty', 'qty_delta or counted_qty is required', '22023');
  end if;

  if v_delta <> 0 then
    insert into public.stock_movements (store_id, product_id, client_txn_id, qty_delta, reason, note, created_by, device_id, occurred_at)
    values (v_store, v_product, v_txn, v_delta, v_reason, p ->> 'note', v_uid, (p ->> 'device_id')::uuid, v_at)
    returning id into v_move;
    perform private.audit(v_store, 'stock.adjusted', 'product', v_product,
      jsonb_build_object('delta', v_delta, 'reason', v_reason));
  end if;

  select on_hand into v_on_hand from public.inventory_balances where store_id = v_store and product_id = v_product;
  return jsonb_build_object('movement_id', v_move, 'on_hand', v_on_hand, 'duplicate', false);
end;
$$;

-- ---------------------------------------------------------------- sales

create or replace function public.record_sale(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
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
    if v_pay ->> 'method' not in ('cash', 'gcash', 'maya', 'card', 'bank', 'credit') then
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
$$;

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
    where store_id = v_store and id = (v_item ->> 'sale_item_id')::uuid and sale_id = v_sale.id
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

-- ---------------------------------------------------------------- expenses

create or replace function public.record_expense(p jsonb)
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
  v_id uuid;
  v_amount bigint := private.cents(p, 'amount_centavos');
  v_paid_from text := coalesce(p ->> 'paid_from', 'cash_drawer');
  v_session uuid;
begin
  select id into v_id from public.expenses where store_id = v_store and client_txn_id = v_txn;
  if found then
    return jsonb_build_object('expense_id', v_id, 'duplicate', true);
  end if;
  v_at := private.check_occurred_at((p ->> 'occurred_at')::timestamptz);
  perform private.assert_store_writable(v_store, v_at);
  if v_paid_from = 'cash_drawer' then
    v_session := private.open_session_id(v_store);
  end if;

  insert into public.expenses (store_id, client_txn_id, category_id, amount_centavos, paid_from, payee, note,
    receipt_path, cash_session_id, device_id, recorded_by, occurred_at)
  values (v_store, v_txn, (p ->> 'category_id')::uuid, v_amount, v_paid_from, p ->> 'payee', p ->> 'note',
    p ->> 'receipt_path', v_session, (p ->> 'device_id')::uuid, v_uid, v_at)
  returning id into v_id;

  if v_session is not null then
    insert into public.cash_movements (store_id, session_id, kind, amount_centavos, source_type, source_id, created_by, occurred_at)
    values (v_store, v_session, 'expense', -v_amount, 'expense', v_id, v_uid, v_at);
  end if;
  return jsonb_build_object('expense_id', v_id, 'duplicate', false);
end;
$$;

create or replace function public.void_expense(p_store_id uuid, p_expense_id uuid, p_reason text)
returns public.expenses
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_role(p_store_id, 'owner');
  v_exp public.expenses;
  v_session uuid;
begin
  if coalesce(btrim(p_reason), '') = '' then
    perform private.fail('reason_required', 'voiding needs a reason', '22023');
  end if;
  select * into v_exp from public.expenses where store_id = p_store_id and id = p_expense_id for update;
  if not found then
    perform private.fail('not_found', 'expense not found', 'P0002');
  end if;
  if v_exp.voided_at is not null then
    return v_exp;  -- idempotent
  end if;
  update public.expenses set voided_at = now(), voided_by = v_uid, void_reason = btrim(p_reason)
  where id = v_exp.id returning * into v_exp;

  -- Money taken from a drawer that is still open goes back in.
  v_session := private.open_session_id(p_store_id);
  if v_exp.cash_session_id is not null and v_exp.cash_session_id = v_session then
    insert into public.cash_movements (store_id, session_id, kind, amount_centavos, note, created_by)
    values (p_store_id, v_session, 'pay_in', v_exp.amount_centavos, 'Expense voided', v_uid);
  end if;
  perform private.audit(p_store_id, 'expense.voided', 'expense', v_exp.id,
    jsonb_build_object('amount_centavos', v_exp.amount_centavos, 'reason', v_exp.void_reason));
  return v_exp;
end;
$$;

-- ---------------------------------------------------------------- utang payments

create or replace function public.record_credit_payment(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_uid uuid := private.require_role(v_store, 'owner', 'manager', 'cashier');
  v_txn uuid := private.require_txn_id(p);
  v_at timestamptz;
  v_amount bigint := private.cents(p, 'amount_centavos');
  v_method text := coalesce(p ->> 'method', 'cash');
  v_account public.credit_accounts;
  v_payment uuid;
  v_session uuid;
begin
  select id into v_payment from public.credit_payments where store_id = v_store and client_txn_id = v_txn;
  if found then
    select a.* into v_account from public.credit_accounts a join public.credit_payments cp on cp.account_id = a.id where cp.id = v_payment;
    return jsonb_build_object('credit_payment_id', v_payment, 'balance_centavos', v_account.balance_centavos, 'duplicate', true);
  end if;
  v_at := private.check_occurred_at((p ->> 'occurred_at')::timestamptz);
  perform private.assert_store_writable(v_store, v_at);

  select * into v_account from public.credit_accounts
  where store_id = v_store and customer_id = (p ->> 'customer_id')::uuid for update;
  if not found then
    perform private.fail('no_credit_account', 'this customer has no utang', 'P0002');
  end if;
  if v_amount is null or v_amount <= 0 then
    perform private.fail('bad_amount', 'amount must be positive', '22023');
  end if;
  if v_amount > v_account.balance_centavos then
    perform private.fail('overpayment', 'payment is more than the utang balance', '22023');
  end if;
  if v_method = 'cash' then
    v_session := private.open_session_id(v_store);
  end if;

  insert into public.credit_payments (store_id, client_txn_id, account_id, amount_centavos, method, reference, note,
    cash_session_id, device_id, received_by, occurred_at)
  values (v_store, v_txn, v_account.id, v_amount, v_method, p ->> 'reference', p ->> 'note',
    v_session, (p ->> 'device_id')::uuid, v_uid, v_at)
  returning id into v_payment;

  insert into public.credit_transactions (store_id, account_id, kind, delta_centavos, credit_payment_id, created_by, occurred_at)
  values (v_store, v_account.id, 'payment', -v_amount, v_payment, v_uid, v_at);

  if v_session is not null then
    insert into public.cash_movements (store_id, session_id, kind, amount_centavos, source_type, source_id, created_by, occurred_at)
    values (v_store, v_session, 'credit_payment', v_amount, 'credit_payment', v_payment, v_uid, v_at);
  end if;

  return jsonb_build_object('credit_payment_id', v_payment, 'duplicate', false,
    'balance_centavos', v_account.balance_centavos - v_amount);
end;
$$;

-- ---------------------------------------------------------------- purchases

create or replace function public.record_purchase(p jsonb)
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
  v_id uuid := gen_random_uuid();
  v_item jsonb;
  v_qty numeric;
  v_cost bigint;
  v_total bigint := 0;
  v_paid_from text := coalesce(p ->> 'paid_from', 'cash_drawer');
  v_session uuid;
  v_existing uuid;
begin
  select id into v_existing from public.purchases where store_id = v_store and client_txn_id = v_txn;
  if found then
    return jsonb_build_object('purchase_id', v_existing, 'duplicate', true);
  end if;
  v_at := private.check_occurred_at((p ->> 'occurred_at')::timestamptz);
  perform private.assert_store_writable(v_store, v_at);
  if jsonb_typeof(p -> 'items') is distinct from 'array' or jsonb_array_length(p -> 'items') = 0 then
    perform private.fail('empty_purchase', 'a restock needs at least one item', '22023');
  end if;

  for v_item in select * from jsonb_array_elements(p -> 'items') loop
    v_qty := (v_item ->> 'qty')::numeric;
    v_cost := private.cents(v_item, 'unit_cost_centavos', 0);
    if v_qty is null or v_qty <= 0 or v_cost < 0 then
      perform private.fail('bad_qty', 'quantities must be positive and costs not negative', '22023');
    end if;
    v_total := v_total + round(v_qty * v_cost)::bigint;
  end loop;

  if v_paid_from = 'cash_drawer' and v_total > 0 then
    v_session := private.open_session_id(v_store);
  end if;

  insert into public.purchases (id, store_id, client_txn_id, supplier_id, supplier_name, reference, total_centavos,
    paid_from, cash_session_id, device_id, received_by, occurred_at)
  values (v_id, v_store, v_txn, (p ->> 'supplier_id')::uuid, nullif(btrim(p ->> 'supplier_name'), ''), p ->> 'reference',
    v_total, v_paid_from, v_session, (p ->> 'device_id')::uuid, v_uid, v_at);

  for v_item in select * from jsonb_array_elements(p -> 'items') loop
    v_qty := (v_item ->> 'qty')::numeric;
    v_cost := private.cents(v_item, 'unit_cost_centavos', 0);
    insert into public.purchase_items (store_id, purchase_id, product_id, qty, unit_cost_centavos, line_total_centavos)
    values (v_store, v_id, (v_item ->> 'product_id')::uuid, v_qty, v_cost, round(v_qty * v_cost)::bigint);
    insert into public.stock_movements (store_id, product_id, qty_delta, reason, unit_cost_centavos,
      source_type, source_id, created_by, device_id, occurred_at)
    values (v_store, (v_item ->> 'product_id')::uuid, v_qty, 'purchase', v_cost, 'purchase', v_id, v_uid,
      (p ->> 'device_id')::uuid, v_at);
    if v_cost > 0 then
      update public.products set cost_centavos = v_cost where store_id = v_store and id = (v_item ->> 'product_id')::uuid;
    end if;
  end loop;

  if v_session is not null then
    insert into public.cash_movements (store_id, session_id, kind, amount_centavos, source_type, source_id, created_by, occurred_at)
    values (v_store, v_session, 'purchase', -v_total, 'purchase', v_id, v_uid, v_at);
  end if;

  return jsonb_build_object('purchase_id', v_id, 'duplicate', false, 'total_centavos', v_total);
end;
$$;

-- ---------------------------------------------------------------- cash drawer

create or replace function public.open_cash_session(p jsonb)
returns public.cash_sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_uid uuid := private.require_role(v_store, 'owner', 'manager', 'cashier');
  v_txn uuid := private.require_txn_id(p);
  v_session public.cash_sessions;
begin
  select * into v_session from public.cash_sessions where store_id = v_store and client_txn_id = v_txn;
  if found then
    return v_session;
  end if;
  perform private.assert_store_writable(v_store);
  if private.open_session_id(v_store) is not null then
    perform private.fail('session_open', 'a cash drawer session is already open', '23505');
  end if;
  insert into public.cash_sessions (store_id, client_txn_id, device_id, opening_float_centavos, opened_by, opened_at)
  values (v_store, v_txn, (p ->> 'device_id')::uuid, private.cents(p, 'opening_float_centavos', 0), v_uid,
    private.check_occurred_at((p ->> 'occurred_at')::timestamptz))
  returning * into v_session;
  return v_session;
end;
$$;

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
  where store_id = v_store and id = (p ->> 'session_id')::uuid for update;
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

create or replace function public.record_cash_movement(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store uuid := (p ->> 'store_id')::uuid;
  v_uid uuid := private.require_role(v_store, 'owner', 'manager');
  v_txn uuid := private.require_txn_id(p);
  v_kind text := p ->> 'kind';
  v_amount bigint := private.cents(p, 'amount_centavos');
  v_session uuid;
  v_id uuid;
begin
  select id into v_id from public.cash_movements where store_id = v_store and client_txn_id = v_txn;
  if found then
    return jsonb_build_object('cash_movement_id', v_id, 'duplicate', true);
  end if;
  perform private.assert_store_writable(v_store);
  if v_kind not in ('pay_in', 'pay_out') or v_amount is null or v_amount <= 0 then
    perform private.fail('bad_amount', 'kind must be pay_in or pay_out with a positive amount', '22023');
  end if;
  v_session := private.open_session_id(v_store);
  if v_session is null then
    perform private.fail('no_open_session', 'open the cash drawer first', '22023');
  end if;
  insert into public.cash_movements (store_id, session_id, client_txn_id, kind, amount_centavos, note, created_by, occurred_at)
  values (v_store, v_session, v_txn, v_kind, case when v_kind = 'pay_out' then -v_amount else v_amount end,
    p ->> 'note', v_uid, private.check_occurred_at((p ->> 'occurred_at')::timestamptz))
  returning id into v_id;
  return jsonb_build_object('cash_movement_id', v_id, 'duplicate', false);
end;
$$;

-- ---------------------------------------------------------------- offline sync

create or replace function public.register_device(
  p_store_id uuid, p_device_id uuid, p_name text default null, p_platform text default null, p_app_version text default null)
returns public.devices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_role(p_store_id, 'owner', 'manager', 'cashier');
  v_device public.devices;
begin
  select * into v_device from public.devices where id = p_device_id;
  if found and v_device.store_id <> p_store_id then
    perform private.fail('id_conflict', 'device id belongs to another store', '23505');
  end if;
  if found and v_device.revoked_at is not null then
    perform private.fail('device_revoked', 'this device was signed out by the owner', '42501');
  end if;
  insert into public.devices (id, store_id, user_id, name, platform, app_version, last_seen_at)
  values (p_device_id, p_store_id, v_uid, p_name, p_platform, p_app_version, now())
  on conflict (id) do update
    set user_id = excluded.user_id,
        name = coalesce(excluded.name, public.devices.name),
        platform = coalesce(excluded.platform, public.devices.platform),
        app_version = coalesce(excluded.app_version, public.devices.app_version),
        last_seen_at = now()
  returning * into v_device;
  return v_device;
end;
$$;

create or replace function public.revoke_device(p_store_id uuid, p_device_id uuid)
returns public.devices
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device public.devices;
begin
  perform private.require_role(p_store_id, 'owner');
  update public.devices set revoked_at = coalesce(revoked_at, now())
  where store_id = p_store_id and id = p_device_id
  returning * into v_device;
  if not found then
    perform private.fail('not_found', 'device not found', 'P0002');
  end if;
  perform private.audit(p_store_id, 'device.revoked', 'device', p_device_id);
  return v_device;
end;
$$;

create or replace function private.dispatch_op(p_type text, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  return case p_type
    when 'sale.record'             then public.record_sale(p)
    when 'refund.record'           then public.record_refund(p)
    when 'expense.record'          then public.record_expense(p)
    when 'expense.void'            then to_jsonb(public.void_expense((p ->> 'store_id')::uuid, (p ->> 'expense_id')::uuid, p ->> 'reason'))
    when 'credit_payment.record'   then public.record_credit_payment(p)
    when 'purchase.record'         then public.record_purchase(p)
    when 'stock.adjust'            then public.adjust_stock(p)
    when 'product.create'          then to_jsonb(public.create_product(p))
    when 'product.update'          then to_jsonb(public.update_product(p))
    when 'customer.upsert'         then public.upsert_customer(p)
    when 'supplier.upsert'         then public.upsert_supplier(p)
    when 'category.upsert'         then public.upsert_category(p)
    when 'expense_category.upsert' then public.upsert_expense_category(p)
    when 'cash_session.open'       then to_jsonb(public.open_cash_session(p))
    when 'cash_session.close'      then to_jsonb(public.close_cash_session(p))
    when 'cash.movement'           then public.record_cash_movement(p)
    else null
  end;
end;
$$;

-- Apply a batch of queued offline operations. Each op runs in its own
-- sub-transaction: one bad op is rejected without undoing the others.
-- Results: applied | rejected (permanent, won't change on retry) | retry (try later).
create or replace function public.sync_push(p_store_id uuid, p_device_id uuid, p_ops jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_role(p_store_id, 'owner', 'manager', 'cashier');
  v_op jsonb;
  v_op_id uuid;
  v_type text;
  v_payload jsonb;
  v_prev public.sync_operations;
  v_result jsonb;
  v_results jsonb := '[]'::jsonb;
  v_msg text;
  v_state text;
  v_code text;
begin
  if not exists (select 1 from public.devices where store_id = p_store_id and id = p_device_id and revoked_at is null) then
    perform private.fail('device_not_registered', 'register this device first', '42501');
  end if;
  if jsonb_typeof(p_ops) <> 'array' or jsonb_array_length(p_ops) > 200 then
    perform private.fail('bad_batch', 'ops must be an array of at most 200', '22023');
  end if;
  update public.devices set last_seen_at = now() where id = p_device_id;

  for v_op in select * from jsonb_array_elements(p_ops) loop
    v_op_id := (v_op ->> 'client_op_id')::uuid;
    v_type := v_op ->> 'type';
    -- store_id and device_id always come from the call, never from the payload.
    v_payload := coalesce(v_op -> 'payload', '{}'::jsonb)
                 || jsonb_build_object('store_id', p_store_id, 'device_id', p_device_id);

    select * into v_prev from public.sync_operations where store_id = p_store_id and client_op_id = v_op_id;
    if found then
      v_results := v_results || jsonb_build_object('client_op_id', v_op_id, 'status', v_prev.status,
        'duplicate', true, 'result', v_prev.result, 'error_code', v_prev.error_code);
      continue;
    end if;

    begin
      v_result := private.dispatch_op(v_type, v_payload);
      if v_result is null then
        perform private.fail('unknown_op', format('unknown operation type %s', v_type), '22023');
      end if;
      insert into public.sync_operations (store_id, device_id, client_op_id, op_type, payload, status, result, created_by)
      values (p_store_id, p_device_id, v_op_id, v_type, v_payload, 'applied', v_result, v_uid);
      v_results := v_results || jsonb_build_object('client_op_id', v_op_id, 'status', 'applied', 'duplicate', false, 'result', v_result);
    exception when others then
      get stacked diagnostics v_msg = message_text, v_state = returned_sqlstate;
      v_code := coalesce(substring(v_msg from '^kahera:([a-z_]+):'), v_state);
      if v_code in ('subscription_expired', 'store_suspended', 'not_authenticated')
         or v_state in ('40001', '40P01', '55P03', '57014') then
        v_results := v_results || jsonb_build_object('client_op_id', v_op_id, 'status', 'retry', 'error_code', v_code, 'error_message', v_msg);
      else
        insert into public.sync_operations (store_id, device_id, client_op_id, op_type, payload, status, error_code, error_message, created_by)
        values (p_store_id, p_device_id, v_op_id, coalesce(v_type, 'unknown'), v_payload, 'rejected', v_code, v_msg, v_uid);
        v_results := v_results || jsonb_build_object('client_op_id', v_op_id, 'status', 'rejected', 'duplicate', false, 'error_code', v_code, 'error_message', v_msg);
      end if;
    end;
  end loop;

  return jsonb_build_object('results', v_results);
end;
$$;

-- Pull changes since a cursor. SECURITY INVOKER: RLS decides what each role sees.
-- Cursor = "<xid8>:<table>:<id>". Only rows written by transactions older than
-- every in-flight transaction are returned, so a slow transaction can never be
-- skipped: the cursor never passes a write that is not yet committed.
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
    'stores', 'store_members', 'subscriptions', 'units', 'categories', 'products', 'inventory_balances',
    'stock_movements', 'customers', 'credit_accounts', 'credit_transactions', 'credit_payments',
    'sales', 'sale_items', 'sale_payments', 'refunds', 'refund_items', 'suppliers', 'purchases',
    'purchase_items', 'expense_categories', 'expenses', 'cash_sessions', 'cash_movements', 'devices'];
  t text;
  v_rows jsonb;
  v_count integer;
  v_last jsonb;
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
      'select %1$L::text as tbl, %1$L || '':'' || (%2$s)::text as k, x.row_xid, to_jsonb(x) as r
       from public.%1$I x where %3$s = $1 and x.row_xid < $4
         and (x.row_xid > $2 or (x.row_xid = $2 and %1$L || '':'' || (%2$s)::text > $3))',
      t,
      case t when 'inventory_balances' then 'x.product_id' else 'x.id' end,
      case t when 'stores' then 'x.id' else 'x.store_id' end);
  end loop;

  execute format(
    'select coalesce(jsonb_agg(jsonb_build_object(''table'', tbl, ''key'', k, ''xid'', row_xid::text, ''row'', r) order by row_xid, k), ''[]''::jsonb), count(*)
     from (select * from (%s) u order by row_xid, k limit %s) s', v_sql, v_limit + 1)
  into v_rows, v_count
  using p_store_id, v_xid, v_key, v_horizon;

  if v_count > v_limit then
    v_rows := v_rows - v_limit;  -- drop the extra probe row
    v_last := v_rows -> (v_limit - 1);
    return jsonb_build_object(
      'changes', (select jsonb_agg(jsonb_build_object('table', e ->> 'table', 'row', e -> 'row')) from jsonb_array_elements(v_rows) e),
      'cursor', (v_last ->> 'xid') || ':' || (v_last ->> 'key'),
      'has_more', true);
  end if;
  return jsonb_build_object(
    'changes', coalesce((select jsonb_agg(jsonb_build_object('table', e ->> 'table', 'row', e -> 'row')) from jsonb_array_elements(v_rows) e), '[]'::jsonb),
    'cursor', v_horizon::text || ':',
    'has_more', false);
end;
$$;

create or replace function public.sync_ack(p_store_id uuid, p_device_id uuid, p_cursor text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.require_role(p_store_id, 'owner', 'manager', 'cashier');
  insert into public.sync_checkpoints (store_id, device_id, cursor, pulled_at)
  values (p_store_id, p_device_id, p_cursor, now())
  on conflict (store_id, device_id) do update set cursor = excluded.cursor, pulled_at = now();
end;
$$;

-- ---------------------------------------------------------------- platform admin

create or replace function private.require_platform_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_platform_admin() then
    perform private.fail('forbidden', 'platform admins only', '42501');
  end if;
  return auth.uid();
end;
$$;

create or replace function public.admin_set_store_status(p_store_id uuid, p_status text, p_reason text default null)
returns public.stores
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_store public.stores;
begin
  perform private.require_platform_admin();
  if p_status not in ('active', 'suspended', 'closed') then
    perform private.fail('bad_status', 'status must be active, suspended or closed', '22023');
  end if;
  update public.stores set status = p_status, status_reason = nullif(btrim(p_reason), '')
  where id = p_store_id returning * into v_store;
  if not found then
    perform private.fail('not_found', 'store not found', 'P0002');
  end if;
  perform private.audit(p_store_id, 'admin.store_status', 'store', p_store_id,
    jsonb_build_object('status', p_status, 'reason', p_reason));
  return v_store;
end;
$$;

create or replace function public.admin_record_manual_payment(
  p_store_id uuid, p_plan_id text, p_method text, p_reference text default null, p_amount_centavos bigint default null)
returns public.payment_transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_platform_admin();
  v_plan public.plans;
  v_period record;
  v_tx public.payment_transactions;
begin
  select * into v_plan from public.plans where id = p_plan_id and not is_trial and is_active;
  if not found then
    perform private.fail('bad_plan', 'unknown paid plan', '22023');
  end if;
  select * into v_period from private.extend_subscription(p_store_id, p_plan_id);
  insert into public.payment_transactions (store_id, plan_id, provider, provider_payment_id, method, amount_centavos,
    status, period_start, period_end, paid_at, recorded_by)
  values (p_store_id, p_plan_id, 'manual', nullif(btrim(p_reference), ''), p_method,
    coalesce(p_amount_centavos, v_plan.price_centavos), 'paid', v_period.period_start, v_period.period_end, now(), v_uid)
  returning * into v_tx;
  perform private.audit(p_store_id, 'admin.manual_payment', 'payment_transaction', v_tx.id,
    jsonb_build_object('plan', p_plan_id, 'amount_centavos', v_tx.amount_centavos, 'method', p_method));
  return v_tx;
end;
$$;

create or replace function public.admin_update_support_case(p_case_id uuid, p_status text, p_assigned_to uuid default null)
returns public.support_cases
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_case public.support_cases;
begin
  perform private.require_platform_admin();
  update public.support_cases
  set status = p_status,
      assigned_to = coalesce(p_assigned_to, assigned_to),
      resolved_at = case when p_status in ('resolved', 'closed') then coalesce(resolved_at, now()) else null end
  where id = p_case_id returning * into v_case;
  if not found then
    perform private.fail('not_found', 'support case not found', 'P0002');
  end if;
  return v_case;
end;
$$;

-- ---------------------------------------------------------------- service role (Edge Functions)

-- Called by the create-checkout Edge Function after the gateway returns a checkout id.
create or replace function public.service_create_payment(
  p_store_id uuid, p_plan_id text, p_provider text, p_checkout_id text)
returns public.payment_transactions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan public.plans;
  v_tx public.payment_transactions;
begin
  select * into v_plan from public.plans where id = p_plan_id and not is_trial and is_active;
  if not found then
    perform private.fail('bad_plan', 'unknown paid plan', '22023');
  end if;
  insert into public.payment_transactions (store_id, plan_id, provider, provider_checkout_id, amount_centavos, status)
  values (p_store_id, p_plan_id, p_provider, p_checkout_id, v_plan.price_centavos, 'pending')
  on conflict (provider, provider_checkout_id) where provider_checkout_id is not null do nothing
  returning * into v_tx;
  if v_tx.id is null then
    select * into v_tx from public.payment_transactions where provider = p_provider and provider_checkout_id = p_checkout_id;
  end if;
  return v_tx;
end;
$$;

-- Called by the payment-webhook Edge Function AFTER it verified the signature
-- and re-fetched the payment from the provider. Idempotent.
create or replace function public.service_apply_payment(
  p_provider text, p_checkout_id text, p_payment_id text, p_method text, p_amount_centavos bigint, p_raw jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tx public.payment_transactions;
  v_period record;
begin
  select * into v_tx from public.payment_transactions
  where provider = p_provider and provider_checkout_id = p_checkout_id for update;
  if not found then
    perform private.fail('payment_not_found', 'no pending payment for that checkout', 'P0002');
  end if;
  if v_tx.status = 'paid' then
    return jsonb_build_object('payment_transaction_id', v_tx.id, 'status', 'paid', 'duplicate', true);
  end if;
  if p_amount_centavos <> v_tx.amount_centavos then
    update public.payment_transactions set status = 'failed', raw = p_raw where id = v_tx.id;
    perform private.audit(v_tx.store_id, 'billing.amount_mismatch', 'payment_transaction', v_tx.id,
      jsonb_build_object('expected', v_tx.amount_centavos, 'received', p_amount_centavos));
    return jsonb_build_object('payment_transaction_id', v_tx.id, 'status', 'failed', 'duplicate', false);
  end if;

  select * into v_period from private.extend_subscription(v_tx.store_id, v_tx.plan_id);
  update public.payment_transactions
  set status = 'paid', paid_at = now(), provider_payment_id = p_payment_id, method = p_method, raw = p_raw,
      period_start = v_period.period_start, period_end = v_period.period_end
  where id = v_tx.id;
  perform private.audit(v_tx.store_id, 'billing.paid', 'payment_transaction', v_tx.id,
    jsonb_build_object('plan', v_tx.plan_id, 'period_end', v_period.period_end));
  return jsonb_build_object('payment_transaction_id', v_tx.id, 'status', 'paid', 'duplicate', false,
    'period_end', v_period.period_end);
end;
$$;

-- Daily job: mark lapsed subscriptions.
create or replace function public.service_mark_past_due()
returns integer
language sql
security definer
set search_path = ''
as $$
  with u as (
    update public.subscriptions set status = 'past_due'
    where status in ('trialing', 'active') and current_period_end < now()
    returning 1)
  select count(*)::integer from u
$$;
