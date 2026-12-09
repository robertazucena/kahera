-- PHASE 02: authentication-aware store management.
--   * stores: address, contact and business details; timezone fixed to Asia/Manila.
--   * store_settings: logo, product preferences, receipt settings (1 row per store).
--   * store_invitations: owners invite managers/cashiers by email; the invitee
--     accepts after signing in with that (verified) email.
--   * create_store(p jsonb) replaces the Phase 01 signature and requires a
--     verified email. add_store_member is removed (invitations replace it).

-- ---------------------------------------------------------------- default privileges
-- Supabase grants ALL on every new table/function in public to anon and
-- authenticated. Turn that off for objects created by the migration role, so
-- a future table is closed until a migration explicitly opens it.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public, anon, authenticated;

-- ---------------------------------------------------------------- stores

alter table public.stores
  add column address_line  text check (char_length(address_line) <= 200),
  add column province      text check (char_length(province) <= 120),
  add column postal_code   text check (postal_code ~ '^[0-9]{4}$'),
  add column email         text check (char_length(email) <= 254 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  add column business_name text check (char_length(business_name) <= 120),
  add column tin           text check (tin ~ '^[0-9]{3}-[0-9]{3}-[0-9]{3}(-[0-9]{3,5})?$'),
  add constraint stores_timezone_ph check (timezone = 'Asia/Manila');

grant update (address_line, province, postal_code, email, business_name, tin) on public.stores to authenticated;

-- ---------------------------------------------------------------- settings

create table public.store_settings (
  store_id               uuid primary key references public.stores (id) on delete restrict,
  logo_style             text not null default 'auto' check (logo_style in ('auto', 'initials', 'photo')),
  logo_variant           smallint not null default 0 check (logo_variant between 0 and 999),
  default_unit_code      text not null default 'pc' check (default_unit_code ~ '^[a-z][a-z0-9_]{0,11}$'),
  default_low_stock_qty  numeric(12,3) not null default 5 check (default_low_stock_qty >= 0),
  track_stock_default    boolean not null default true,
  receipt_header         text check (char_length(receipt_header) <= 200),
  receipt_footer         text default 'Salamat po! Balik po kayo.' check (char_length(receipt_footer) <= 200),
  receipt_show_address   boolean not null default true,
  receipt_show_contact   boolean not null default true,
  receipt_show_tin       boolean not null default false,
  receipt_show_cashier   boolean not null default false,
  receipt_paper          text not null default '58mm' check (receipt_paper in ('58mm', '80mm')),
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  row_xid                xid8 not null default pg_current_xact_id()
);

create trigger stamp before insert or update on public.store_settings
  for each row execute function private.stamp_row();

insert into public.store_settings (store_id) select id from public.stores on conflict do nothing;

alter table public.store_settings enable row level security;
revoke all on public.store_settings from anon, authenticated;
grant select on public.store_settings to authenticated;
grant update (
  logo_style, logo_variant, default_unit_code, default_low_stock_qty, track_stock_default,
  receipt_header, receipt_footer, receipt_show_address, receipt_show_contact, receipt_show_tin,
  receipt_show_cashier, receipt_paper
) on public.store_settings to authenticated;
grant all on public.store_settings to service_role;

create policy member_read on public.store_settings for select to authenticated
  using (private.is_member(store_id) or private.is_platform_admin());
create policy owner_update on public.store_settings for update to authenticated
  using (private.has_role(store_id, 'owner'))
  with check (private.has_role(store_id, 'owner'));

-- ---------------------------------------------------------------- invitations

create table public.store_invitations (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references public.stores (id) on delete restrict,
  email        text not null check (email = lower(btrim(email)) and char_length(email) <= 254
                                    and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role         text not null check (role in ('manager', 'cashier')),
  status       text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'revoked')),
  invited_by   uuid references auth.users (id) on delete set null,
  expires_at   timestamptz not null default now() + interval '7 days',
  accepted_by  uuid references auth.users (id) on delete set null,
  responded_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  row_xid      xid8 not null default pg_current_xact_id(),
  unique (store_id, id),
  check ((status = 'pending') = (responded_at is null))
);
create unique index store_invitations_one_pending on public.store_invitations (store_id, email) where status = 'pending';
create index store_invitations_email_idx on public.store_invitations (email) where status = 'pending';

create trigger stamp before insert or update on public.store_invitations
  for each row execute function private.stamp_row();

alter table public.store_invitations enable row level security;
revoke all on public.store_invitations from anon, authenticated;
grant select on public.store_invitations to authenticated;
grant all on public.store_invitations to service_role;
create policy owner_read on public.store_invitations for select to authenticated
  using (private.has_role(store_id, 'owner') or private.is_platform_admin());

-- ---------------------------------------------------------------- helpers

-- The signed-in user's email, only if it is verified. Server-side source of
-- truth (auth.users), never a client-supplied value.
create or replace function private.verified_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(email) from auth.users
  where id = auth.uid() and email is not null and email_confirmed_at is not null
$$;

create or replace function private.require_verified_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    perform private.fail('not_authenticated', 'sign in required', '28000');
  end if;
  if private.verified_email() is null then
    perform private.fail('email_not_verified', 'verify your email first', '42501');
  end if;
  return auth.uid();
end;
$$;

-- ---------------------------------------------------------------- create_store

drop function public.create_store(text, text, text, text, text);

create function public.create_store(p jsonb)
returns public.stores
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_verified_user();
  v_store public.stores;
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_tries integer := 0;
  v_logo text := coalesce(p ->> 'logo_style', 'auto');
begin
  if (select count(*) from public.stores where owner_id = v_uid and archived_at is null) >= 5 then
    perform private.fail('store_limit', 'an account can own at most 5 stores', '22023');
  end if;
  if coalesce(btrim(p ->> 'name'), '') = '' then
    perform private.fail('name_required', 'store name is required', '22023');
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

  insert into public.stores (
    code, name, owner_id, owner_name, phone, email, address_line, barangay, city, province, postal_code,
    business_name, tin)
  values (
    v_code, btrim(p ->> 'name'), v_uid,
    nullif(btrim(p ->> 'owner_name'), ''),
    nullif(regexp_replace(coalesce(p ->> 'phone', ''), '[^0-9+]', '', 'g'), ''),
    nullif(lower(btrim(p ->> 'email')), ''),
    nullif(btrim(p ->> 'address_line'), ''),
    nullif(btrim(p ->> 'barangay'), ''),
    nullif(btrim(p ->> 'city'), ''),
    nullif(btrim(p ->> 'province'), ''),
    nullif(btrim(p ->> 'postal_code'), ''),
    nullif(btrim(p ->> 'business_name'), ''),
    nullif(btrim(p ->> 'tin'), ''))
  returning * into v_store;

  insert into public.store_members (store_id, user_id, role) values (v_store.id, v_uid, 'owner');

  insert into public.store_settings (store_id, logo_style, logo_variant)
  values (v_store.id, case when v_logo in ('auto', 'initials', 'photo') then v_logo else 'auto' end,
          least(greatest(coalesce((p ->> 'logo_variant')::int, 0), 0), 999));

  insert into public.subscriptions (store_id, plan_id, status, current_period_start, current_period_end)
  select v_store.id, id, 'trialing', now(), now() + period_days * interval '1 day'
  from public.plans where id = 'trial';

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

-- ---------------------------------------------------------------- my stores

-- Everything the app needs to list and open the user's stores, in one call.
-- SECURITY INVOKER: RLS decides what is returned.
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
        'current_period_start', sub.current_period_start, 'current_period_end', sub.current_period_end))
    order by s.created_at), '[]'::jsonb)
  from public.store_members m
  join public.stores s on s.id = m.store_id and s.archived_at is null
  left join public.store_settings st on st.store_id = s.id
  left join public.subscriptions sub on sub.store_id = s.id
  where m.user_id = auth.uid() and m.status = 'active'
$$;

-- ---------------------------------------------------------------- members

drop function public.add_store_member(uuid, text, text);

create or replace function public.list_store_members(p_store_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_role(p_store_id, 'owner', 'manager');
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'role', m.role, 'status', m.status, 'joined_at', m.created_at,
        'full_name', pr.full_name, 'email', u.email)
      order by (m.role = 'owner') desc, m.created_at), '[]'::jsonb)
    from public.store_members m
    join auth.users u on u.id = m.user_id
    left join public.profiles pr on pr.id = m.user_id
    where m.store_id = p_store_id);
end;
$$;

create or replace function public.leave_store(p_store_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_role(p_store_id, 'manager', 'cashier');
begin
  update public.store_members set status = 'disabled' where store_id = p_store_id and user_id = v_uid;
  perform private.audit(p_store_id, 'member.left', 'store_member', null, jsonb_build_object('user_id', v_uid));
end;
$$;

-- ---------------------------------------------------------------- invitations

create or replace function public.invite_store_member(p_store_id uuid, p_email text, p_role text)
returns public.store_invitations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_role(p_store_id, 'owner');
  v_email text := lower(btrim(p_email));
  v_inv public.store_invitations;
begin
  perform private.assert_store_writable(p_store_id);
  if p_role not in ('manager', 'cashier') then
    perform private.fail('bad_role', 'role must be manager or cashier', '22023');
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    perform private.fail('bad_email', 'enter a valid email address', '22023');
  end if;
  if exists (
      select 1 from public.store_members m join auth.users u on u.id = m.user_id
      where m.store_id = p_store_id and m.status = 'active' and lower(u.email) = v_email) then
    perform private.fail('already_member', 'that person is already a member of this store', '23505');
  end if;
  if (select count(*) from public.store_invitations where store_id = p_store_id and status = 'pending') >= 20 then
    perform private.fail('too_many_invitations', 'at most 20 pending invitations per store', '22023');
  end if;

  -- Inviting again refreshes the role and the 7-day window.
  update public.store_invitations
  set role = p_role, expires_at = now() + interval '7 days', invited_by = v_uid
  where store_id = p_store_id and email = v_email and status = 'pending'
  returning * into v_inv;
  if not found then
    insert into public.store_invitations (store_id, email, role, invited_by)
    values (p_store_id, v_email, p_role, v_uid)
    returning * into v_inv;
  end if;

  perform private.audit(p_store_id, 'member.invited', 'store_invitation', v_inv.id,
    jsonb_build_object('email', v_email, 'role', p_role));
  return v_inv;
end;
$$;

create or replace function public.revoke_store_invitation(p_invitation_id uuid)
returns public.store_invitations
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.store_invitations;
begin
  select * into v_inv from public.store_invitations where id = p_invitation_id for update;
  if not found then
    perform private.fail('not_found', 'invitation not found', 'P0002');
  end if;
  perform private.require_role(v_inv.store_id, 'owner');
  if v_inv.status = 'pending' then
    update public.store_invitations set status = 'revoked', responded_at = now()
    where id = v_inv.id returning * into v_inv;
    perform private.audit(v_inv.store_id, 'member.invite_revoked', 'store_invitation', v_inv.id);
  end if;
  return v_inv;
end;
$$;

-- Pending invitations for the signed-in user's verified email.
create or replace function public.my_invitations()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', i.id, 'role', i.role, 'expires_at', i.expires_at,
      'store_name', s.name, 'store_code', s.code, 'invited_by_name', pr.full_name)
    order by i.created_at desc), '[]'::jsonb)
  from public.store_invitations i
  join public.stores s on s.id = i.store_id and s.archived_at is null
  left join public.profiles pr on pr.id = i.invited_by
  where i.status = 'pending' and i.expires_at > now()
    and i.email = private.verified_email()
$$;

-- Accept or decline. Only the person whose VERIFIED email was invited can
-- respond; knowing the invitation id is not enough.
create or replace function public.respond_to_invitation(p_invitation_id uuid, p_accept boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_verified_user();
  v_inv public.store_invitations;
  v_member public.store_members;
begin
  select * into v_inv from public.store_invitations where id = p_invitation_id for update;
  if not found or v_inv.email <> private.verified_email() then
    perform private.fail('invitation_not_found', 'this invitation is not for your account', 'P0002');
  end if;
  if v_inv.status <> 'pending' then
    perform private.fail('invitation_closed', 'this invitation was already used or cancelled', '22023');
  end if;
  if v_inv.expires_at <= now() then
    perform private.fail('invitation_expired', 'this invitation has expired; ask the owner to send a new one', '22023');
  end if;

  if not p_accept then
    update public.store_invitations set status = 'declined', responded_at = now(), accepted_by = null where id = v_inv.id;
    return jsonb_build_object('store_id', v_inv.store_id, 'status', 'declined');
  end if;

  perform private.assert_store_writable(v_inv.store_id);
  select * into v_member from public.store_members where store_id = v_inv.store_id and user_id = v_uid for update;
  if found then
    if v_member.role = 'owner' then
      perform private.fail('already_member', 'you already own this store', '23505');
    end if;
    update public.store_members set role = v_inv.role, status = 'active', invited_by = v_inv.invited_by
    where id = v_member.id;
  else
    insert into public.store_members (store_id, user_id, role, invited_by)
    values (v_inv.store_id, v_uid, v_inv.role, v_inv.invited_by);
  end if;
  update public.store_invitations set status = 'accepted', responded_at = now(), accepted_by = v_uid where id = v_inv.id;
  perform private.audit(v_inv.store_id, 'member.joined', 'store_invitation', v_inv.id,
    jsonb_build_object('user_id', v_uid, 'role', v_inv.role));
  return jsonb_build_object('store_id', v_inv.store_id, 'status', 'accepted', 'role', v_inv.role);
end;
$$;

-- ---------------------------------------------------------------- platform admin

create or replace function public.admin_list_stores()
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
        'store', to_jsonb(s),
        'owner_email', u.email,
        'subscription', to_jsonb(sub),
        'member_count', (select count(*) from public.store_members m where m.store_id = s.id and m.status = 'active'),
        'payments', (select coalesce(jsonb_agg(jsonb_build_object(
                         'amount_centavos', pt.amount_centavos, 'method', pt.method, 'plan_id', pt.plan_id,
                         'paid_at', pt.paid_at, 'provider', pt.provider) order by pt.paid_at desc), '[]'::jsonb)
                     from public.payment_transactions pt where pt.store_id = s.id and pt.status = 'paid'))
      order by s.created_at desc), '[]'::jsonb)
    from public.stores s
    join auth.users u on u.id = s.owner_id
    left join public.subscriptions sub on sub.store_id = s.id
    where s.archived_at is null);
end;
$$;

-- ---------------------------------------------------------------- sync_pull: add store_settings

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
      case t when 'inventory_balances' then 'x.product_id' when 'store_settings' then 'x.store_id' else 'x.id' end,
      case t when 'stores' then 'x.id' else 'x.store_id' end);
  end loop;

  execute format(
    'select coalesce(jsonb_agg(jsonb_build_object(''table'', tbl, ''key'', k, ''xid'', row_xid::text, ''row'', r) order by row_xid, k), ''[]''::jsonb), count(*)
     from (select * from (%s) u order by row_xid, k limit %s) s', v_sql, v_limit + 1)
  into v_rows, v_count
  using p_store_id, v_xid, v_key, v_horizon;

  if v_count > v_limit then
    v_rows := v_rows - v_limit;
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

-- ---------------------------------------------------------------- grants

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private')
      and p.proname in ('verified_email', 'require_verified_user', 'create_store', 'my_stores', 'list_store_members',
                        'leave_store', 'invite_store_member', 'revoke_store_invitation', 'my_invitations',
                        'respond_to_invitation', 'admin_list_stores', 'sync_pull')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

grant execute on function
  public.create_store(jsonb),
  public.my_stores(),
  public.list_store_members(uuid),
  public.leave_store(uuid),
  public.invite_store_member(uuid, text, text),
  public.revoke_store_invitation(uuid),
  public.my_invitations(),
  public.respond_to_invitation(uuid, boolean),
  public.admin_list_stores(),
  public.sync_pull(uuid, text, integer)
to authenticated;
