-- Restocks find their supplier by name. Owners often type where they bought
-- something ("Puregold") before saving it as a supplier, or save a new supplier
-- and a restock while offline, so the restock arrives with only the name.
--
-- * A new restock with a supplier name but no supplier_id gets the active
--   supplier of that name (case and spaces ignored).
-- * Adding a supplier, or renaming one, links every unlinked restock whose typed
--   name matches (the new name, or the old one on a rename).
--
-- Restocks stay permanent except for that link: the guard now allows
-- supplier_id to go from empty to set, and nothing else. Users cannot write to
-- purchases directly (only through operations), so only this code sets it.

create or replace function private.guard_purchase()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    perform private.fail('permanent_record', 'purchases rows are permanent and cannot be deleted', '42501');
  end if;
  if (to_jsonb(new) - array['updated_at', 'row_xid', 'supplier_id']) is distinct from (to_jsonb(old) - array['updated_at', 'row_xid', 'supplier_id'])
     or (old.supplier_id is not null and new.supplier_id is distinct from old.supplier_id) then
    perform private.fail('permanent_record', 'purchases rows cannot be edited', '42501');
  end if;
  return new;
end;
$$;

drop trigger permanent on public.purchases;
create trigger permanent before update or delete on public.purchases
  for each row execute function private.guard_purchase();

create or replace function private.purchase_find_supplier()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.supplier_id is null and nullif(btrim(new.supplier_name), '') is not null then
    select s.id into new.supplier_id
    from public.suppliers s
    where s.store_id = new.store_id and s.archived_at is null
      and lower(btrim(s.name)) = lower(btrim(new.supplier_name))
    limit 1;
  end if;
  return new;
end;
$$;

create trigger find_supplier before insert on public.purchases
  for each row execute function private.purchase_find_supplier();

create or replace function private.supplier_link_purchases()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.archived_at is not null then
    return null;
  end if;
  update public.purchases p
  set supplier_id = new.id
  where p.store_id = new.store_id and p.supplier_id is null
    and lower(btrim(p.supplier_name)) in (
      lower(btrim(new.name)),
      case when tg_op = 'UPDATE' then lower(btrim(old.name)) end);
  return null;
end;
$$;

create trigger link_purchases after insert or update of name, archived_at on public.suppliers
  for each row execute function private.supplier_link_purchases();

revoke all on function private.guard_purchase(), private.purchase_find_supplier(), private.supplier_link_purchases() from public, anon, authenticated;
