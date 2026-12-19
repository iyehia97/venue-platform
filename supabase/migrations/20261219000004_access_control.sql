-- =============================================================================
-- Access control: helper functions, grants, Row Level Security policies.
--
-- Principles:
--  * Every table has RLS enabled. No table is writable without a policy.
--  * Reservations and their status are never written directly by clients;
--    all changes go through SECURITY DEFINER functions (next migration).
--  * Tenant isolation: merchant members only see their own merchant's data.
--    Staff only see branches they are assigned to.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER so they can read membership tables
-- without recursive RLS evaluation).
-- ---------------------------------------------------------------------------
create or replace function public.is_super_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.platform_admins where user_id = auth.uid());
$$;

create or replace function public.merchant_role_of(p_merchant_id uuid)
returns public.merchant_role
language sql stable security definer set search_path = ''
as $$
  select mu.role
  from public.merchant_users mu
  where mu.merchant_id = p_merchant_id and mu.user_id = auth.uid() and mu.is_active
  limit 1;
$$;

create or replace function public.is_merchant_member(p_merchant_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.merchant_role_of(p_merchant_id) is not null;
$$;

-- Owner or manager: may edit venues, menus, availability, staff (owner only for staff).
create or replace function public.is_merchant_manager(p_merchant_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.merchant_role_of(p_merchant_id) in ('owner', 'manager'), false);
$$;

create or replace function public.is_merchant_owner(p_merchant_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.merchant_role_of(p_merchant_id) = 'owner', false);
$$;

-- Can the current user operate reservations of this branch?
create or replace function public.can_operate_branch(p_branch_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.branches b
    join public.merchant_users mu
      on mu.merchant_id = b.merchant_id and mu.user_id = auth.uid() and mu.is_active
    where b.id = p_branch_id
      and (
        mu.role in ('owner', 'manager')
        or exists (
          select 1 from public.merchant_user_branches mub
          where mub.merchant_user_id = mu.id and mub.branch_id = b.id
        )
      )
  );
$$;

-- Can the current user edit this branch's configuration (venue, menu, availability)?
create or replace function public.can_manage_branch(p_branch_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.branches b
    where b.id = p_branch_id and public.is_merchant_manager(b.merchant_id)
  );
$$;

-- Is this branch visible to the public (customers and guests)?
create or replace function public.is_branch_public(p_branch_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.branches b
    join public.venue_brands vb on vb.id = b.brand_id
    join public.merchants m on m.id = b.merchant_id
    where b.id = p_branch_id
      and b.status = 'published'
      and vb.status = 'published'
      and m.status = 'approved'
  );
$$;

-- Generic audit helper used by privileged functions.
create or replace function public.write_audit(
  p_action text, p_entity_type text, p_entity_id text,
  p_merchant_id uuid default null, p_payload jsonb default '{}'::jsonb,
  p_actor_role public.actor_role default null
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.audit_logs (actor_id, actor_role, action, entity_type, entity_id, merchant_id, payload)
  values (
    auth.uid(),
    coalesce(p_actor_role,
      case when auth.uid() is null then 'system'::public.actor_role
           when public.is_super_admin() then 'admin'::public.actor_role
           when p_merchant_id is not null and public.is_merchant_member(p_merchant_id) then 'merchant'::public.actor_role
           else 'customer'::public.actor_role end),
    p_action, p_entity_type, p_entity_id, p_merchant_id, coalesce(p_payload, '{}'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- New auth user -> profile row
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, phone, locale)
  values (
    new.id,
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    case when new.raw_user_meta_data ->> 'locale' = 'ar' then 'ar' else 'en' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Guard privileged columns against non-admin edits.
-- ---------------------------------------------------------------------------
create or replace function public.guard_publish_status()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if public.is_super_admin() or auth.uid() is null then
    return new;
  end if;
  if (tg_op = 'INSERT' and new.status = 'suspended')
     or (tg_op = 'UPDATE' and (new.status = 'suspended') is distinct from (old.status = 'suspended')) then
    raise exception 'Only platform administrators can suspend or unsuspend venues'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
create trigger trg_brands_guard_status before insert or update of status on public.venue_brands
  for each row execute function public.guard_publish_status();
create trigger trg_branches_guard_status before insert or update of status on public.branches
  for each row execute function public.guard_publish_status();

-- Merchant members may not move a branch to another merchant via brand_id.
create or replace function public.guard_branch_brand_change()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.brand_id <> old.brand_id
     and (select merchant_id from public.venue_brands where id = new.brand_id) <> old.merchant_id then
    raise exception 'A branch cannot be moved to another merchant' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
create trigger trg_branches_guard_brand before update of brand_id on public.branches
  for each row execute function public.guard_branch_brand_change();

-- ---------------------------------------------------------------------------
-- Grants. Supabase grants broad table privileges to anon/authenticated by
-- default; we tighten them explicitly so RLS is never the only line of defense.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

-- Public read-only catalog
grant select on public.cities, public.areas, public.venue_categories, public.amenities to anon, authenticated;
grant select on public.venue_brands, public.branches, public.branch_images, public.branch_amenities,
  public.working_hours, public.reservation_policies, public.availability_rules,
  public.availability_exceptions, public.menu_categories, public.menu_items, public.reviews
  to anon, authenticated;

-- Authenticated users
grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_url, locale, country_code, notification_prefs) on public.profiles to authenticated;
grant select on public.platform_admins to authenticated;
grant insert, update, delete on public.cities, public.areas, public.venue_categories, public.amenities to authenticated;
grant select on public.merchants to authenticated;
grant update (legal_name, display_name, contact_email, contact_phone) on public.merchants to authenticated;
grant select, insert, update, delete on public.merchant_users, public.merchant_user_branches to authenticated;
grant insert, update, delete on public.venue_brands, public.branch_images, public.branch_amenities,
  public.working_hours, public.reservation_policies, public.availability_rules,
  public.availability_exceptions, public.menu_categories, public.menu_items to authenticated;
grant insert, delete on public.branches to authenticated;
grant update (brand_id, category_id, name, slug, description, city_id, area_id, address, latitude, longitude,
  phone, email, website, instagram, timezone, currency_code, price_level, avg_price_per_person, cuisines,
  cover_image_url, has_indoor_seating, has_outdoor_seating, is_family_friendly, dress_code, min_age,
  minimum_charge, status) on public.branches to authenticated;
grant select on public.reservations, public.reservation_status_history,
  public.reservation_modification_requests to authenticated;
grant select, insert, delete on public.favorites to authenticated;
grant select, insert on public.review_reports to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select, insert, update, delete on public.push_tokens to authenticated;
grant select on public.audit_logs to authenticated;
grant select, insert, update on public.platform_settings to authenticated;

grant execute on function public.is_super_admin(), public.merchant_role_of(uuid), public.is_merchant_member(uuid),
  public.is_merchant_manager(uuid), public.is_merchant_owner(uuid), public.can_operate_branch(uuid),
  public.can_manage_branch(uuid), public.is_branch_public(uuid)
  to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS everywhere
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.platform_admins enable row level security;
alter table public.cities enable row level security;
alter table public.areas enable row level security;
alter table public.venue_categories enable row level security;
alter table public.amenities enable row level security;
alter table public.merchants enable row level security;
alter table public.merchant_users enable row level security;
alter table public.venue_brands enable row level security;
alter table public.branches enable row level security;
alter table public.merchant_user_branches enable row level security;
alter table public.branch_images enable row level security;
alter table public.branch_amenities enable row level security;
alter table public.working_hours enable row level security;
alter table public.reservation_policies enable row level security;
alter table public.availability_rules enable row level security;
alter table public.availability_exceptions enable row level security;
alter table public.menu_categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.platform_settings enable row level security;
alter table public.reservations enable row level security;
alter table public.reservation_status_history enable row level security;
alter table public.reservation_modification_requests enable row level security;
alter table public.favorites enable row level security;
alter table public.reviews enable row level security;
alter table public.review_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.push_tokens enable row level security;
alter table public.audit_logs enable row level security;

-- ---------------------------------------------------------------------------
-- Policies
-- ---------------------------------------------------------------------------

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_super_admin());
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- platform_admins
create policy platform_admins_select on public.platform_admins for select to authenticated
  using (user_id = auth.uid() or public.is_super_admin());

-- catalog (public read, admin write)
create policy cities_read on public.cities for select to anon, authenticated using (is_active or public.is_super_admin());
create policy cities_admin on public.cities for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy areas_read on public.areas for select to anon, authenticated using (is_active or public.is_super_admin());
create policy areas_admin on public.areas for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy categories_read on public.venue_categories for select to anon, authenticated using (is_active or public.is_super_admin());
create policy categories_admin on public.venue_categories for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());
create policy amenities_read on public.amenities for select to anon, authenticated using (true);
create policy amenities_admin on public.amenities for all to authenticated using (public.is_super_admin()) with check (public.is_super_admin());

-- merchants: members and admins only; creation goes through register_merchant()
create policy merchants_select on public.merchants for select to authenticated
  using (public.is_merchant_member(id) or public.is_super_admin());
create policy merchants_update on public.merchants for update to authenticated
  using (public.is_merchant_owner(id) or public.is_super_admin())
  with check (public.is_merchant_owner(id) or public.is_super_admin());

-- merchant_users: members see their team; owners manage it
create policy merchant_users_select on public.merchant_users for select to authenticated
  using (user_id = auth.uid() or public.is_merchant_member(merchant_id) or public.is_super_admin());
create policy merchant_users_write on public.merchant_users for all to authenticated
  using (public.is_merchant_owner(merchant_id) or public.is_super_admin())
  with check (public.is_merchant_owner(merchant_id) or public.is_super_admin());

create policy mub_select on public.merchant_user_branches for select to authenticated
  using (exists (select 1 from public.merchant_users mu where mu.id = merchant_user_id
                 and (mu.user_id = auth.uid() or public.is_merchant_member(mu.merchant_id)))
         or public.is_super_admin());
create policy mub_write on public.merchant_user_branches for all to authenticated
  using (exists (select 1 from public.merchant_users mu join public.branches b on b.id = branch_id
                 where mu.id = merchant_user_id and b.merchant_id = mu.merchant_id
                   and public.is_merchant_owner(mu.merchant_id))
         or public.is_super_admin())
  with check (exists (select 1 from public.merchant_users mu join public.branches b on b.id = branch_id
                      where mu.id = merchant_user_id and b.merchant_id = mu.merchant_id
                        and public.is_merchant_owner(mu.merchant_id))
              or public.is_super_admin());

-- venue brands
create policy brands_select on public.venue_brands for select to anon, authenticated
  using (
    (status = 'published' and exists (select 1 from public.merchants m where m.id = merchant_id and m.status = 'approved'))
    or public.is_merchant_member(merchant_id) or public.is_super_admin()
  );
create policy brands_insert on public.venue_brands for insert to authenticated
  with check (public.is_merchant_manager(merchant_id) or public.is_super_admin());
create policy brands_update on public.venue_brands for update to authenticated
  using (public.is_merchant_manager(merchant_id) or public.is_super_admin())
  with check (public.is_merchant_manager(merchant_id) or public.is_super_admin());
create policy brands_delete on public.venue_brands for delete to authenticated
  using (public.is_merchant_owner(merchant_id) or public.is_super_admin());

-- branches
create policy branches_select on public.branches for select to anon, authenticated
  using (public.is_branch_public(id) or public.is_merchant_member(merchant_id) or public.is_super_admin());
create policy branches_insert on public.branches for insert to authenticated
  with check (
    exists (select 1 from public.venue_brands vb where vb.id = brand_id
            and (public.is_merchant_manager(vb.merchant_id) or public.is_super_admin()))
  );
create policy branches_update on public.branches for update to authenticated
  using (public.is_merchant_manager(merchant_id) or public.is_super_admin())
  with check (public.is_merchant_manager(merchant_id) or public.is_super_admin());
create policy branches_delete on public.branches for delete to authenticated
  using (public.is_merchant_owner(merchant_id) or public.is_super_admin());

-- branch child tables: public read when branch is public, managers write
do $$
declare
  t text;
begin
  foreach t in array array['branch_images', 'branch_amenities', 'working_hours', 'reservation_policies',
                           'availability_rules', 'availability_exceptions', 'menu_categories', 'menu_items']
  loop
    execute format($f$
      create policy %1$s_select on public.%1$I for select to anon, authenticated
        using (public.is_branch_public(branch_id) or public.can_operate_branch(branch_id) or public.is_super_admin());
      create policy %1$s_write on public.%1$I for all to authenticated
        using (public.can_manage_branch(branch_id) or public.is_super_admin())
        with check (public.can_manage_branch(branch_id) or public.is_super_admin());
    $f$, t);
  end loop;
end;
$$;

-- Hide inactive menu content from the public
drop policy menu_items_select on public.menu_items;
create policy menu_items_select on public.menu_items for select to anon, authenticated
  using ((is_active and public.is_branch_public(branch_id)) or public.can_operate_branch(branch_id) or public.is_super_admin());
drop policy menu_categories_select on public.menu_categories;
create policy menu_categories_select on public.menu_categories for select to anon, authenticated
  using ((is_active and public.is_branch_public(branch_id)) or public.can_operate_branch(branch_id) or public.is_super_admin());

-- menu item must belong to the same branch as its category
create or replace function public.check_menu_item_branch()
returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.menu_categories c where c.id = new.category_id and c.branch_id = new.branch_id) then
    raise exception 'Menu item category belongs to another branch' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;
create trigger trg_menu_items_branch before insert or update of category_id, branch_id on public.menu_items
  for each row execute function public.check_menu_item_branch();

-- platform settings: admins only
create policy platform_settings_admin on public.platform_settings for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());

-- reservations: read-only for clients; customer sees own, operators see their branches
create policy reservations_select on public.reservations for select to authenticated
  using (customer_id = auth.uid() or public.can_operate_branch(branch_id) or public.is_super_admin());

create policy rsh_select on public.reservation_status_history for select to authenticated
  using (exists (select 1 from public.reservations r where r.id = reservation_id
                 and (r.customer_id = auth.uid() or public.can_operate_branch(r.branch_id) or public.is_super_admin())));

create policy rmr_select on public.reservation_modification_requests for select to authenticated
  using (exists (select 1 from public.reservations r where r.id = reservation_id
                 and (r.customer_id = auth.uid() or public.can_operate_branch(r.branch_id) or public.is_super_admin())));

-- favorites
create policy favorites_own on public.favorites for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.is_branch_public(branch_id));

-- reviews: published reviews of public branches are public
create policy reviews_select on public.reviews for select to anon, authenticated
  using ((status = 'published' and public.is_branch_public(branch_id))
         or customer_id = auth.uid() or public.can_operate_branch(branch_id) or public.is_super_admin());

create policy review_reports_insert on public.review_reports for insert to authenticated
  with check (reporter_id = auth.uid());
create policy review_reports_select on public.review_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_super_admin());

-- notifications
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- push tokens
create policy push_tokens_own on public.push_tokens for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- audit logs: admins see all, merchant owners see their merchant's entries
create policy audit_logs_select on public.audit_logs for select to authenticated
  using (public.is_super_admin() or (merchant_id is not null and public.is_merchant_owner(merchant_id)));
