-- STORAGE: private buckets, one folder per store: <bucket>/<store_id>/<file>.
-- Members read; owners/managers upload and replace. Photos are compressed on
-- the device before upload (target ~600px WebP).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('product-images', 'product-images', false, 2097152, array['image/webp', 'image/jpeg', 'image/png']),
  ('store-photos',   'store-photos',   false, 2097152, array['image/webp', 'image/jpeg', 'image/png']),
  ('receipts',       'receipts',       false, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'application/pdf'])
on conflict (id) do nothing;

create policy kahera_member_read on storage.objects for select to authenticated
  using (
    bucket_id in ('product-images', 'store-photos', 'receipts')
    and (
      (bucket_id <> 'receipts' and private.is_member(private.try_uuid((storage.foldername(name))[1])))
      or (bucket_id = 'receipts' and private.has_role(private.try_uuid((storage.foldername(name))[1]), 'owner', 'manager'))
      or private.is_platform_admin()
    )
  );

create policy kahera_manager_insert on storage.objects for insert to authenticated
  with check (
    bucket_id in ('product-images', 'store-photos', 'receipts')
    and private.has_role(private.try_uuid((storage.foldername(name))[1]), 'owner', 'manager')
  );

create policy kahera_manager_update on storage.objects for update to authenticated
  using (
    bucket_id in ('product-images', 'store-photos')
    and private.has_role(private.try_uuid((storage.foldername(name))[1]), 'owner', 'manager')
  )
  with check (
    bucket_id in ('product-images', 'store-photos')
    and private.has_role(private.try_uuid((storage.foldername(name))[1]), 'owner', 'manager')
  );

create policy kahera_manager_delete on storage.objects for delete to authenticated
  using (
    bucket_id in ('product-images', 'store-photos')
    and private.has_role(private.try_uuid((storage.foldername(name))[1]), 'owner', 'manager')
  );
-- Receipts cannot be replaced or deleted: they back financial records.
