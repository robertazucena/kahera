-- OFFLINE: devices, sync_operations, sync_checkpoints.  ADMIN: audit_logs, support_cases.

create table public.devices (
  id            uuid primary key,  -- generated on the device, kept in IndexedDB
  store_id      uuid not null references public.stores (id) on delete restrict,
  user_id       uuid not null references auth.users (id) on delete cascade,
  name          text check (char_length(name) <= 80),
  platform      text check (char_length(platform) <= 80),
  app_version   text check (char_length(app_version) <= 40),
  last_seen_at  timestamptz not null default now(),
  revoked_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  row_xid       xid8 not null default pg_current_xact_id(),
  unique (store_id, id)
);

-- Every operation a device pushes, applied or not. (store_id, client_op_id)
-- makes replays harmless: a repeat returns the first result.
create table public.sync_operations (
  id             uuid primary key default gen_random_uuid(),
  store_id       uuid not null references public.stores (id) on delete restrict,
  device_id      uuid not null,
  client_op_id   uuid not null,
  op_type        text not null check (char_length(op_type) <= 40),
  payload        jsonb not null,
  status         text not null check (status in ('applied', 'rejected')),
  result         jsonb,
  error_code     text,
  error_message  text,
  created_by     uuid references auth.users (id) on delete set null,
  received_at    timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  row_xid        xid8 not null default pg_current_xact_id(),
  unique (store_id, client_op_id),
  foreign key (store_id, device_id) references public.devices (store_id, id) on delete restrict
);
create index sync_operations_device_idx on public.sync_operations (store_id, device_id, received_at desc);

create table public.sync_checkpoints (
  store_id     uuid not null references public.stores (id) on delete restrict,
  device_id    uuid not null,
  cursor       text not null,
  pulled_at    timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  row_xid      xid8 not null default pg_current_xact_id(),
  primary key (store_id, device_id),
  foreign key (store_id, device_id) references public.devices (store_id, id) on delete restrict
);

create table public.audit_logs (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid references public.stores (id) on delete restrict,  -- null = platform event
  actor_id     uuid references auth.users (id) on delete set null,
  action       text not null check (action ~ '^[a-z_]+\.[a-z_]+$'),
  entity_type  text,
  entity_id    uuid,
  data         jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  row_xid      xid8 not null default pg_current_xact_id()
);
create index audit_logs_store_idx on public.audit_logs (store_id, created_at desc);

create table public.support_cases (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references public.stores (id) on delete restrict,
  opened_by    uuid references auth.users (id) on delete set null,
  subject      text not null check (char_length(btrim(subject)) between 3 and 120),
  body         text not null check (char_length(btrim(body)) between 1 and 4000),
  status       text not null default 'open' check (status in ('open', 'pending', 'resolved', 'closed')),
  priority     text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  assigned_to  uuid references auth.users (id) on delete set null,
  resolved_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  row_xid      xid8 not null default pg_current_xact_id(),
  unique (store_id, id)
);
create index support_cases_status_idx on public.support_cases (status, created_at desc);

create trigger stamp before insert or update on public.devices          for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.sync_operations  for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.sync_checkpoints for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.audit_logs       for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.support_cases    for each row execute function private.stamp_row();

create trigger permanent before update or delete on public.audit_logs
  for each row execute function private.guard_permanent();
create trigger permanent before update or delete on public.sync_operations
  for each row execute function private.guard_permanent();

create or replace function private.audit(
  p_store_id uuid, p_action text, p_entity_type text, p_entity_id uuid, p_data jsonb default '{}'::jsonb)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (store_id, actor_id, action, entity_type, entity_id, data)
  values (p_store_id, auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_data, '{}'::jsonb));
$$;
