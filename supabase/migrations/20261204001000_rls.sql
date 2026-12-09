-- ROW LEVEL SECURITY + table privileges.
--
-- Model:
--   * anon: can read active plans. Nothing else.
--   * authenticated: SELECT what RLS allows. Direct INSERT/UPDATE only on
--     master data (catalog, customers, suppliers, expense categories) for
--     owners/managers, plus their own profile and store details. Every
--     financial or stock write goes through SECURITY DEFINER functions
--     (see 20261204001100_operations.sql) — there is no INSERT grant on them.
--   * Nobody but service_role can DELETE anything.
--   * Platform admins read every store; they change data only through admin_* functions.

alter table public.support_cases alter column opened_by set default auth.uid();

-- Explicit privileges (Supabase grants everything to anon/authenticated by default).
revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
revoke select on public.webhook_events from authenticated;
grant select on public.plans to anon;

grant insert, update on
  public.units, public.categories, public.products, public.customers,
  public.suppliers, public.expense_categories
to authenticated;
grant update (full_name, phone, locale) on public.profiles to authenticated;
grant update (name, owner_name, phone, barangay, city, photo_path) on public.stores to authenticated;
grant update (credit_limit_centavos, status) on public.credit_accounts to authenticated;
grant insert (store_id, subject, body, priority) on public.support_cases to authenticated;

grant all on all tables in schema public to service_role;

create or replace function private.shares_store(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.store_members a
    join public.store_members b on b.store_id = a.store_id
    where a.user_id = auth.uid() and a.status = 'active' and b.user_id = p_user_id
  )
$$;

-- Turn RLS on everywhere.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    -- ENABLE, not FORCE: the SECURITY DEFINER operations run as the table
    -- owner and must bypass RLS after doing their own permission checks.
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- Read: any active member of the store, or a platform admin.
do $$
declare t text;
begin
  foreach t in array array[
    'store_members', 'units', 'categories', 'products', 'inventory_balances', 'stock_movements',
    'customers', 'credit_accounts', 'credit_transactions', 'credit_payments',
    'sales', 'sale_items', 'sale_payments', 'refunds', 'refund_items',
    'suppliers', 'purchases', 'purchase_items', 'expense_categories',
    'cash_sessions', 'cash_movements', 'subscriptions', 'devices', 'sync_checkpoints'
  ] loop
    execute format(
      'create policy member_read on public.%I for select to authenticated
         using (private.is_member(store_id) or private.is_platform_admin())', t);
  end loop;
end $$;

-- Read: owners/managers only (money out, operational logs, support).
do $$
declare t text;
begin
  foreach t in array array['expenses', 'sync_operations', 'support_cases'] loop
    execute format(
      'create policy manager_read on public.%I for select to authenticated
         using (private.has_role(store_id, ''owner'', ''manager'') or private.is_platform_admin())', t);
  end loop;
end $$;

-- Read: owner only (billing and audit trail).
create policy owner_read on public.payment_transactions for select to authenticated
  using (private.has_role(store_id, 'owner') or private.is_platform_admin());
create policy owner_read on public.audit_logs for select to authenticated
  using ((store_id is not null and private.has_role(store_id, 'owner')) or private.is_platform_admin());

-- Master data: owners/managers create and edit. (No DELETE: archive with archived_at.)
do $$
declare t text;
begin
  foreach t in array array['units', 'categories', 'products', 'customers', 'suppliers', 'expense_categories'] loop
    execute format(
      'create policy manager_insert on public.%I for insert to authenticated
         with check (private.has_role(store_id, ''owner'', ''manager''))', t);
    execute format(
      'create policy manager_update on public.%I for update to authenticated
         using (private.has_role(store_id, ''owner'', ''manager''))
         with check (private.has_role(store_id, ''owner'', ''manager''))', t);
  end loop;
end $$;

create policy manager_update on public.credit_accounts for update to authenticated
  using (private.has_role(store_id, 'owner', 'manager'))
  with check (private.has_role(store_id, 'owner', 'manager'));

create policy manager_insert on public.support_cases for insert to authenticated
  with check (private.has_role(store_id, 'owner', 'manager') and opened_by = (select auth.uid()));

-- Stores.
create policy member_read on public.stores for select to authenticated
  using (private.is_member(id) or private.is_platform_admin());
create policy owner_update on public.stores for update to authenticated
  using (private.has_role(id, 'owner'))
  with check (private.has_role(id, 'owner'));

-- Profiles: yourself, people you work with, or a platform admin.
create policy profile_read on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.shares_store(id) or private.is_platform_admin());
create policy profile_update on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy self_read on public.platform_admins for select to authenticated
  using (user_id = (select auth.uid()) or private.is_platform_admin());

create policy public_read on public.plans for select to anon
  using (is_active);
create policy member_read on public.plans for select to authenticated
  using (is_active or private.is_platform_admin());

-- webhook_events: RLS on, no policy → service_role only.
