-- IDENTITY: profiles, stores, store_members, platform_admins + role helpers.

create table public.platform_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  granted_by  uuid references auth.users (id) on delete set null,
  note        text check (char_length(note) <= 200),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  row_xid     xid8 not null default pg_current_xact_id()
);

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text check (char_length(full_name) <= 120),
  phone       text check (phone ~ '^\+?[0-9]{7,15}$'),
  locale      text not null default 'fil' check (locale in ('fil', 'en')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  row_xid     xid8 not null default pg_current_xact_id()
);

create table public.stores (
  id                uuid primary key default gen_random_uuid(),
  -- Same alphabet the app uses: no I, L, O, 0, 1.
  code              text not null unique check (code ~ '^KH-[A-HJKMNP-Z2-9]{4}$'),
  name              text not null check (char_length(btrim(name)) between 1 and 80),
  owner_id          uuid not null references auth.users (id) on delete restrict,
  owner_name        text check (char_length(owner_name) <= 120),
  phone             text check (phone ~ '^\+?[0-9]{7,15}$'),
  barangay          text check (char_length(barangay) <= 120),
  city              text check (char_length(city) <= 120),
  photo_path        text check (char_length(photo_path) <= 300),
  timezone          text not null default 'Asia/Manila',
  currency          text not null default 'PHP' check (currency = 'PHP'),
  status            text not null default 'active' check (status in ('active', 'suspended', 'closed')),
  status_reason     text check (char_length(status_reason) <= 300),
  archived_at       timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  row_xid           xid8 not null default pg_current_xact_id()
);
create index stores_owner_idx on public.stores (owner_id);

create table public.store_members (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references public.stores (id) on delete restrict,
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        text not null check (role in ('owner', 'manager', 'cashier')),
  status      text not null default 'active' check (status in ('active', 'disabled')),
  invited_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  row_xid     xid8 not null default pg_current_xact_id(),
  unique (store_id, user_id),
  unique (store_id, id)
);
create unique index store_members_one_owner on public.store_members (store_id) where role = 'owner';
create index store_members_user_idx on public.store_members (user_id) where status = 'active';

create trigger stamp before insert or update on public.platform_admins for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.profiles        for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.stores          for each row execute function private.stamp_row();
create trigger stamp before insert or update on public.store_members   for each row execute function private.stamp_row();

-- Role helpers. SECURITY DEFINER so RLS policies can call them without
-- recursing into store_members' own policies.
create or replace function private.member_role(p_store_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.store_members m
  join public.stores s on s.id = m.store_id
  where m.store_id = p_store_id
    and m.user_id = auth.uid()
    and m.status = 'active'
    and s.archived_at is null
$$;

create or replace function private.is_member(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.member_role(p_store_id) is not null
$$;

create or replace function private.has_role(p_store_id uuid, variadic p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(private.member_role(p_store_id) = any (p_roles), false)
$$;

create or replace function private.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid())
$$;

-- A profile row for every new auth user.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
