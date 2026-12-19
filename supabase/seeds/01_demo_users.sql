-- =============================================================================
-- LOCAL DEVELOPMENT ONLY: demo accounts.
-- Do NOT run against staging or production. The shared demo password below is
-- public knowledge and exists only so developers can sign in locally.
--
--   admin@demo.local     super admin
--   owner@demo.local     owner of "Nile Hospitality Group" (3 venues)
--   staff@demo.local     staff, assigned to "Nile Ember - Zamalek" only
--   owner2@demo.local    owner of "Night Owl Entertainment" (3 venues)
--   customer@demo.local  customer
--   Password for all:    DemoPass123!
-- =============================================================================

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
select u.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', u.email,
       crypt('DemoPass123!', gen_salt('bf')), now(),
       '{"provider": "email", "providers": ["email"]}'::jsonb,
       jsonb_build_object('full_name', u.full_name, 'locale', u.locale), now(), now()
from (values
  ('a0000000-0000-4000-8000-000000000001'::uuid, 'admin@demo.local',    'Platform Admin',   'en'),
  ('a0000000-0000-4000-8000-000000000002'::uuid, 'owner@demo.local',    'Karim Mansour',    'ar'),
  ('a0000000-0000-4000-8000-000000000003'::uuid, 'staff@demo.local',    'Mona Adel',        'ar'),
  ('a0000000-0000-4000-8000-000000000004'::uuid, 'owner2@demo.local',   'Sherif Nabil',     'en'),
  ('a0000000-0000-4000-8000-000000000005'::uuid, 'customer@demo.local', 'Salma Hassan',     'ar')
) as u(id, email, full_name, locale)
on conflict (id) do nothing;

-- Supabase Auth expects these token columns to be empty strings, not NULL,
-- for users inserted directly with SQL (otherwise sign-in fails with
-- "Database error querying schema").
update auth.users set
  confirmation_token = coalesce(confirmation_token, ''),
  recovery_token = coalesce(recovery_token, ''),
  email_change_token_new = coalesce(email_change_token_new, ''),
  email_change = coalesce(email_change, ''),
  email_change_token_current = coalesce(email_change_token_current, ''),
  phone_change = coalesce(phone_change, ''),
  phone_change_token = coalesce(phone_change_token, ''),
  reauthentication_token = coalesce(reauthentication_token, '')
where email like '%@demo.local';

insert into auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id::text, u.id,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
from auth.users u
where u.email like '%@demo.local'
  and not exists (select 1 from auth.identities i where i.user_id = u.id);

insert into public.platform_admins (user_id) values ('a0000000-0000-4000-8000-000000000001')
on conflict do nothing;

update public.profiles set phone = '+201000000005', country_code = 'EG'
where id = 'a0000000-0000-4000-8000-000000000005';
