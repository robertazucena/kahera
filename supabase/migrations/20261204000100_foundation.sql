-- Kahera foundation: private schema and shared trigger/helper functions.
--
-- Conventions used by every later migration:
--   * UUID primary keys (gen_random_uuid() or client-generated for offline rows).
--   * Every store-scoped table has store_id and a UNIQUE (store_id, id) so child
--     tables can use composite foreign keys that make cross-store links impossible.
--   * Money is bigint centavos (₱1.00 = 100). Quantities are numeric(12,3) (kg).
--   * created_at / updated_at / row_xid are maintained by private.stamp_row().
--     row_xid (xid8) is the writing transaction id: the offline pull cursor.
--   * Financial and ledger rows are permanent: private.guard_permanent() blocks
--     DELETE and blocks UPDATE of anything except an explicit allow-list.

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- Raise a Kahera business error. The message starts with a stable machine code
-- ("kahera:<code>") so clients can map it to a translated message.
create or replace function private.fail(p_code text, p_message text, p_errcode text default 'P0001')
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'kahera:%: %', p_code, p_message using errcode = p_errcode;
end;
$$;

-- Timestamps + sync cursor on every insert/update. Keeps id, store_id and
-- created_at from ever changing.
create or replace function private.stamp_row()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_new jsonb;
  v_old jsonb;
begin
  if tg_op = 'UPDATE' then
    v_new := to_jsonb(new);
    v_old := to_jsonb(old);
    if v_new->'id' is distinct from v_old->'id'
       or v_new->'store_id' is distinct from v_old->'store_id' then
      perform private.fail('immutable_key', format('%s.id and store_id cannot change', tg_table_name), '42501');
    end if;
    new.created_at := old.created_at;
  else
    new.created_at := coalesce(new.created_at, now());
  end if;
  new.updated_at := now();
  new.row_xid := pg_current_xact_id();
  return new;
end;
$$;

-- Permanent records. TG_ARGV lists the only columns an UPDATE may change.
create or replace function private.guard_permanent()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_allowed text[] := coalesce(tg_argv::text[], '{}'::text[]) || array['updated_at', 'row_xid'];
begin
  if tg_op = 'DELETE' then
    perform private.fail('permanent_record', format('%s rows are permanent and cannot be deleted', tg_table_name), '42501');
  end if;
  if (to_jsonb(new) - v_allowed) is distinct from (to_jsonb(old) - v_allowed) then
    perform private.fail('permanent_record', format('%s rows cannot be edited', tg_table_name), '42501');
  end if;
  return new;
end;
$$;

-- Safe uuid parse (used by storage policies on user-supplied paths).
create or replace function private.try_uuid(p text)
returns uuid
language plpgsql
immutable
set search_path = ''
as $$
begin
  return p::uuid;
exception when others then
  return null;
end;
$$;

-- Checks an occurred_at timestamp sent by a device. Phones can be offline for
-- days, so the past window is generous; the future window covers clock drift.
create or replace function private.check_occurred_at(p_at timestamptz)
returns timestamptz
language plpgsql
stable
set search_path = ''
as $$
begin
  if p_at is null then
    return now();
  end if;
  if p_at > now() + interval '10 minutes' then
    perform private.fail('bad_timestamp', 'occurred_at is in the future', '22023');
  end if;
  if p_at < now() - interval '60 days' then
    perform private.fail('bad_timestamp', 'occurred_at is more than 60 days old', '22023');
  end if;
  return p_at;
end;
$$;
