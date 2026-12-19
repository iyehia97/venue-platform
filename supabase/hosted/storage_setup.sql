-- One-off fix for hosted dev projects created before 2026-12-19: creates the storage buckets and policies
-- (the original check skipped them on hosted Supabase). Safe to re-run.
-- =============================================================================
-- Storage buckets & policies (Supabase Storage).
-- Path convention for venue media: <merchant_id>/<branch_id>/<file>
-- Path convention for avatars:     <user_id>/<file>
-- Skipped automatically when the storage schema is absent (plain Postgres tests).
-- =============================================================================
do $$
begin
  -- pg_namespace, not information_schema.schemata: the latter hides schemas the current role
  -- does not own (on hosted Supabase, storage is owned by supabase_storage_admin).
  if not exists (select 1 from pg_catalog.pg_namespace where nspname = 'storage') then
    raise notice 'storage schema not found, skipping storage setup';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values
    ('venue-media', 'venue-media', true, 5242880, array['image/jpeg', 'image/png', 'image/webp']),
    ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do nothing;

  -- Storage inserts with RETURNING, so uploaders also need SELECT on their own objects.
  -- (Public reads of the public buckets go through the CDN URL and need no policy.)
  execute 'drop policy if exists venue_media_read on storage.objects';
  execute $p$
    create policy venue_media_read on storage.objects for select to authenticated
      using (bucket_id = 'venue-media' and public.can_manage_branch(((storage.foldername(name))[2])::uuid))
  $p$;
  execute 'drop policy if exists avatars_read on storage.objects';
  execute $p$
    create policy avatars_read on storage.objects for select to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  $p$;
  execute 'drop policy if exists venue_media_write on storage.objects';
  execute $p$
    create policy venue_media_write on storage.objects for insert to authenticated
      with check (bucket_id = 'venue-media'
        and public.can_manage_branch(((storage.foldername(name))[2])::uuid)
        -- Qualify objects.name: inside this subquery a bare "name" would bind to branches.name.
        and exists (select 1 from public.branches b
                    where b.id = ((storage.foldername(objects.name))[2])::uuid
                      and b.merchant_id = ((storage.foldername(objects.name))[1])::uuid))
  $p$;
  execute 'drop policy if exists venue_media_modify on storage.objects';
  execute $p$
    create policy venue_media_modify on storage.objects for update to authenticated
      using (bucket_id = 'venue-media' and public.can_manage_branch(((storage.foldername(name))[2])::uuid))
  $p$;
  execute 'drop policy if exists venue_media_delete on storage.objects';
  execute $p$
    create policy venue_media_delete on storage.objects for delete to authenticated
      using (bucket_id = 'venue-media' and public.can_manage_branch(((storage.foldername(name))[2])::uuid))
  $p$;
  execute 'drop policy if exists avatars_write on storage.objects';
  execute $p$
    create policy avatars_write on storage.objects for insert to authenticated
      with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  $p$;
  execute 'drop policy if exists avatars_modify on storage.objects';
  execute $p$
    create policy avatars_modify on storage.objects for update to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  $p$;
  execute 'drop policy if exists avatars_delete on storage.objects';
  execute $p$
    create policy avatars_delete on storage.objects for delete to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  $p$;
end;
$$;

-- Default platform settings
insert into public.platform_settings (key, value, description) values
  ('reservation_rate_limit_per_hour', '5', 'Max reservation requests a customer can submit per hour'),
  ('max_pending_per_customer', '5', 'Max simultaneous pending requests per customer'),
  ('supported_locales', '["en", "ar"]', 'Supported UI languages'),
  ('default_country', '"EG"', 'Default country for new users and merchants')
on conflict (key) do nothing;
