-- Storage policies: only managers of a branch may upload its media (path <merchant>/<branch>/<file>).
\set ON_ERROR_STOP 1
do $$
declare
  v_owner uuid := (select id from auth.users where email = 'owner@demo.local');
  v_staff uuid := (select id from auth.users where email = 'staff@demo.local');
  v_owner2 uuid := (select id from auth.users where email = 'owner2@demo.local');
  v_customer uuid := (select id from auth.users where email = 'customer@demo.local');
  v_branch uuid := 'b4000000-0000-4000-8000-000000000001';
  v_merchant uuid := (select merchant_id from public.branches where id = 'b4000000-0000-4000-8000-000000000001');
  v_path text := v_merchant || '/' || v_branch || '/photo.png';
  v_sql text := format('insert into storage.objects (bucket_id, name) values (%L, %L) returning id', 'venue-media', v_merchant || '/' || v_branch || '/photo.png');
begin
  perform tests.ok((select count(*) from storage.buckets where id in ('venue-media', 'avatars')) = 2, 'storage buckets created');

  perform tests.login(v_staff);
  perform tests.throws(v_sql, '42501', 'staff cannot upload venue media');
  perform tests.login(v_owner2);
  perform tests.throws(v_sql, '42501', 'other merchant cannot upload venue media');
  perform tests.login(v_customer);
  perform tests.throws(v_sql, '42501', 'customer cannot upload venue media');

  perform tests.login(v_owner);
  execute v_sql;  -- INSERT ... RETURNING needs both the insert and the select policy
  perform tests.ok(exists (select 1 from storage.objects where name = v_path), 'owner uploads venue media');
  perform tests.throws(format('insert into storage.objects (bucket_id, name) values (%L, %L) returning id',
    'venue-media', gen_random_uuid() || '/' || v_branch || '/x.png'), '42501', 'path must name the branch''s own merchant');
  delete from storage.objects where name = v_path;
  perform tests.ok(not exists (select 1 from storage.objects where name = v_path), 'owner deletes venue media');

  perform tests.login(v_customer);
  execute format('insert into storage.objects (bucket_id, name) values (%L, %L) returning id', 'avatars', v_customer || '/me.png');
  perform tests.ok(true, 'user uploads own avatar');
  perform tests.throws(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'avatars', v_owner || '/me.png'),
    '42501', 'user cannot upload another user''s avatar');
  perform tests.login(null);
  reset role;
  raise notice 'STORAGE TESTS PASSED';
end;
$$;
