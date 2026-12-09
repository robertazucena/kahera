-- Creating a category, expense category, customer or supplier without some
-- optional columns (e.g. `sort`) used to write NULL instead of the column
-- default, which broke NOT NULL columns like `sort`. Inserts now only name the
-- columns that were sent. Updates are unchanged (they already keep unsent
-- columns as they were).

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
    -- Only the columns the caller sent, so the rest get their defaults
    -- (e.g. sort = 0) instead of NULL. name is always included so a missing
    -- name still fails on its NOT NULL check.
    select array_agg(c) into v_cols from unnest(v_cols) c where c = 'name' or p ? c;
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

