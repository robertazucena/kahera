-- AGENTS APPLY ON THE SITE (decided 2026-12-19, replaces "the admin adds every agent").
--
-- * Anyone with a confirmed email can become an agent: name, GCash number and
--   town, and their AG- code is ready at once. Nothing to approve: agents only
--   earn after a store's payment was checked, and withdrawals are sent by hand.
-- * The admin sees them in the Sales agents panel like any other agent (the note
--   says they applied on the site) and can switch one off.
-- * An agent can't put their own code on their own store. Otherwise every owner
--   could become an agent and take the commission off their own plan.

create or replace function public.apply_as_agent(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := private.require_verified_user();
  v_email text := lower(private.verified_email());
  v_active boolean;
  v_name text := btrim(coalesce(p ->> 'name', ''));
  v_city text := btrim(coalesce(p ->> 'city', ''));
  v_gcash text := regexp_replace(coalesce(p ->> 'payout_number', ''), '[^0-9]', '', 'g');
  v_code text;
  v_alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_tries integer := 0;
begin
  -- Already an agent (double tap, or added by the admin): keep what they have.
  select active into v_active from private.agents where lower(email) = v_email;
  if found then
    if not v_active then
      perform private.fail('agent_inactive', 'this agent account was switched off', '42501');
    end if;
    return public.my_agent();
  end if;

  if v_name = '' or char_length(v_name) > 120 then
    perform private.fail('full_name_required', 'enter your full name', '22023');
  end if;
  v_gcash := regexp_replace(v_gcash, '^(63|0)', '');
  if v_gcash !~ '^9[0-9]{9}$' then
    perform private.fail('bad_gcash', 'enter a 10-digit GCash number', '22023');
  end if;
  if v_city = '' or char_length(v_city) > 120 then
    perform private.fail('city_required', 'enter your city or municipality', '22023');
  end if;

  loop
    v_code := 'AG-';
    for i in 1..4 loop
      v_code := v_code || substr(v_alphabet, 1 + floor(random() * length(v_alphabet))::int, 1);
    end loop;
    -- A taken code tries again; a second request for the same email stops here.
    insert into private.agents (code, name, phone, email, payout_number, note, created_by)
    values (v_code, v_name, '0' || v_gcash, v_email, '0' || v_gcash, 'Applied on kahera.co. Town: ' || v_city, v_uid)
    on conflict do nothing;
    exit when found or private.my_agent_id() is not null;
    v_tries := v_tries + 1;
    if v_tries > 25 then
      perform private.fail('code_exhausted', 'could not generate an agent code, try again', '40001');
    end if;
  end loop;
  return public.my_agent();
end;
$$;

-- However the code got there (sign-up or set by the admin).
create or replace function private.check_own_agent_code()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.agent_id is not null and exists (
    select 1
    from private.agents a
    join public.stores s on s.id = new.store_id
    join auth.users u on u.id = s.owner_id
    where a.id = new.agent_id and lower(a.email) = lower(u.email)
  ) then
    perform private.fail('own_agent_code', 'you can''t use your own agent code for your own store', '22023');
  end if;
  return new;
end;
$$;

create trigger store_referrals_own_agent
  before insert or update of agent_id on private.store_referrals
  for each row execute function private.check_own_agent_code();

revoke all on function public.apply_as_agent(jsonb) from public, anon, authenticated;
revoke all on function private.check_own_agent_code() from public, anon, authenticated;
grant execute on function public.apply_as_agent(jsonb) to authenticated, service_role;
