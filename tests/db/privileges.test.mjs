// Privilege audit: an allow-list of everything anon/authenticated may touch.
// Fails if any migration (now or later) opens a table or function by accident,
// e.g. through Supabase's default grants on new objects.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from './harness.mjs';

let db;
before(async () => { db = await createDb(); });

const MASTER = ['categories', 'customers', 'expense_categories', 'products', 'suppliers', 'units'];

test('every public table has row level security enabled', async () => {
  const rows = await db.sql(`select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
                             where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`);
  assert.deepEqual(rows.map((r) => r.relname), []);
});

test('anon: SELECT on plans, nothing else', async () => {
  const rows = await db.sql(`select table_name, privilege_type from information_schema.role_table_grants
                             where grantee = 'anon' and table_schema = 'public' order by 1, 2`);
  assert.deepEqual(rows.map((r) => `${r.table_name}:${r.privilege_type}`), ['plans:SELECT']);
  const cols = await db.sql(`select distinct table_name from information_schema.column_privileges
                             where grantee = 'anon' and table_schema = 'public' and table_name <> 'plans'`);
  assert.deepEqual(cols, []);
});

test('authenticated: table privileges match the allow-list', async () => {
  const rows = await db.sql(`select table_name, privilege_type from information_schema.role_table_grants
                             where grantee = 'authenticated' and table_schema = 'public' and privilege_type <> 'SELECT'
                             order by 1, 2`);
  const expected = MASTER.flatMap((t) => [`${t}:INSERT`, `${t}:UPDATE`]).sort();
  assert.deepEqual(rows.map((r) => `${r.table_name}:${r.privilege_type}`).sort(), expected);
  const noSelect = await db.sql(`select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
                                 where n.nspname = 'public' and c.relkind = 'r'
                                   and not has_table_privilege('authenticated', c.oid, 'SELECT')`);
  assert.deepEqual(noSelect.map((r) => r.relname), ['webhook_events']);
});

test('authenticated: column-level write grants match the allow-list', async () => {
  const rows = await db.sql(`select table_name, privilege_type, string_agg(column_name, ',' order by column_name) cols
                             from information_schema.column_privileges
                             where grantee = 'authenticated' and table_schema = 'public' and privilege_type in ('INSERT', 'UPDATE')
                               and table_name <> all ($1)
                             group by 1, 2 order by 1, 2`, [MASTER]);
  assert.deepEqual(rows.map((r) => `${r.table_name}:${r.privilege_type}:${r.cols}`), [
    'credit_accounts:UPDATE:credit_limit_centavos,status',
    'profiles:UPDATE:full_name,locale,phone',
    'store_settings:UPDATE:default_low_stock_qty,default_unit_code,logo_style,logo_variant,receipt_footer,receipt_header,receipt_paper,receipt_show_address,receipt_show_cashier,receipt_show_contact,receipt_show_tin,track_stock_default',
    'stores:UPDATE:address_line,barangay,business_name,city,email,name,owner_name,phone,photo_path,postal_code,province,tin',
    'support_cases:INSERT:body,priority,store_id,subject',
  ]);
});

test('functions: anon executes none; authenticated only the app API', async () => {
  const anon = await db.sql(`select p.oid::regprocedure::text f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                             where n.nspname in ('public', 'private') and has_function_privilege('anon', p.oid, 'execute')`);
  assert.deepEqual(anon, []);
  const auth = await db.sql(`select n.nspname || '.' || p.proname f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                             where n.nspname in ('public', 'private') and has_function_privilege('authenticated', p.oid, 'execute')
                             order by 1`);
  assert.deepEqual(auth.map((r) => r.f), [
    'private.fail', 'private.guard_payment_transaction', 'private.guard_permanent', 'private.has_role',
    'private.is_member', 'private.is_platform_admin', 'private.member_role', 'private.shares_store',
    'private.stamp_row', 'private.try_uuid',
    'public.adjust_stock', 'public.admin_agents', 'public.admin_list_stores', 'public.admin_pay_agent', 'public.admin_pending_payments', 'public.admin_record_manual_payment',
    'public.admin_review_manual_payment', 'public.admin_save_agent', 'public.admin_set_store_referral', 'public.admin_set_store_status',
    'public.admin_update_support_case', 'public.agent_request_withdrawal', 'public.apply_as_agent', 'public.close_cash_session', 'public.create_product', 'public.create_store',
    'public.invite_store_member', 'public.leave_store', 'public.list_store_members', 'public.my_agent', 'public.my_invitations',
    'public.my_referrals', 'public.my_stores', 'public.open_cash_session', 'public.record_cash_movement', 'public.record_credit_payment',
    'public.record_expense', 'public.record_purchase', 'public.record_refund', 'public.record_sale',
    'public.register_device', 'public.respond_to_invitation', 'public.revoke_device', 'public.revoke_store_invitation',
    'public.submit_manual_payment', 'public.sync_ack', 'public.sync_pull', 'public.sync_push', 'public.update_product', 'public.update_store_member',
    'public.upsert_category', 'public.upsert_customer', 'public.upsert_expense_category', 'public.upsert_supplier',
    'public.void_expense',
  ]);
});

test('a table created by a future migration is closed by default', async () => {
  await db.sql(`create table public.zz_future (id int)`);
  const [r] = await db.sql(`select has_table_privilege('anon', 'public.zz_future', 'select') a,
                                   has_table_privilege('authenticated', 'public.zz_future', 'insert') b`);
  assert.deepEqual([r.a, r.b], [false, false]);
  await db.sql(`drop table public.zz_future`);
});
