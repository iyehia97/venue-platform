-- Test helpers (test database only)
create schema if not exists tests;
grant usage on schema tests to anon, authenticated;

create or replace function tests.ok(p_cond boolean, p_msg text)
returns void language plpgsql as $$
begin
  if p_cond is distinct from true then
    raise exception 'FAIL: %', p_msg;
  end if;
  raise notice 'ok - %', p_msg;
end;
$$;

-- Assert that executing p_sql raises an error whose message equals p_code
-- (application errors) or whose SQLSTATE equals p_code (e.g. 42501).
create or replace function tests.throws(p_sql text, p_code text, p_msg text)
returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm = p_code or sqlstate = p_code then
      raise notice 'ok - % (raised %)', p_msg, p_code;
      return;
    end if;
    raise exception 'FAIL: % - expected %, got % (%)', p_msg, p_code, sqlerrm, sqlstate;
  end;
  raise exception 'FAIL: % - expected error %, but none was raised', p_msg, p_code;
end;
$$;

create or replace function tests.login(p_user uuid)
returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), false);
  perform set_config('role', case when p_user is null then 'anon' else 'authenticated' end, false);
end;
$$;

-- A future local date (Cairo) that is not a Monday, so every sample venue is open.
create or replace function tests.d(p_offset int default 3)
returns date language sql stable as $$
  select case when extract(dow from (now() at time zone 'Africa/Cairo')::date + p_offset) = 1
              then (now() at time zone 'Africa/Cairo')::date + p_offset + 1
              else (now() at time zone 'Africa/Cairo')::date + p_offset end;
$$;

create or replace function tests.new_user(p_email text, p_name text)
returns uuid language plpgsql as $$
declare v uuid;
begin
  insert into auth.users (email, raw_user_meta_data) values (p_email, jsonb_build_object('full_name', p_name))
  returning id into v;
  return v;
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;
