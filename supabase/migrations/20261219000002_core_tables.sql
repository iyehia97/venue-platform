-- =============================================================================
-- Core tables: users, merchants, venues, branches, catalog, menus, availability
-- Hierarchy: Platform -> Merchant -> Venue Brand -> Branch
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
create table public.profiles (
  id                uuid primary key references auth.users (id) on delete cascade,
  full_name         text check (char_length(full_name) <= 120),
  phone             text check (phone is null or phone ~ '^\+?[0-9 ]{6,20}$'),
  avatar_url        text,
  locale            text not null default 'en' check (locale in ('en', 'ar')),
  country_code      char(2),
  notification_prefs jsonb not null default '{"push": true, "reservation_updates": true, "reminders": true, "marketing": false}'::jsonb,
  status            public.account_status not null default 'active',
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- Super admins (platform staff). Kept separate from profiles so a customer can
-- never elevate themselves by updating their own profile row.
create table public.platform_admins (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id)
);

-- ---------------------------------------------------------------------------
-- Geography & catalog
-- ---------------------------------------------------------------------------
create table public.cities (
  id            uuid primary key default gen_random_uuid(),
  country_code  char(2) not null,
  name_en       text not null,
  name_ar       text not null,
  timezone      text not null default 'Africa/Cairo',
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  unique (country_code, name_en)
);

create table public.areas (
  id          uuid primary key default gen_random_uuid(),
  city_id     uuid not null references public.cities (id) on delete cascade,
  name_en     text not null,
  name_ar     text not null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (city_id, name_en)
);

create table public.venue_categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_en     text not null,
  name_ar     text not null,
  icon        text,
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create trigger trg_venue_categories_updated before update on public.venue_categories
  for each row execute function public.set_updated_at();

create table public.amenities (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name_en     text not null,
  name_ar     text not null,
  icon        text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Merchants
-- ---------------------------------------------------------------------------
create table public.merchants (
  id              uuid primary key default gen_random_uuid(),
  legal_name      text not null check (char_length(legal_name) between 2 and 200),
  display_name    text not null check (char_length(display_name) between 2 and 120),
  contact_email   citext,
  contact_phone   text,
  country_code    char(2) not null default 'EG',
  status          public.merchant_status not null default 'pending',
  status_reason   text,
  approved_at     timestamptz,
  approved_by     uuid references auth.users (id),
  created_by      uuid references auth.users (id),
  -- Reserved for future monetization (subscriptions / commission). Not billed.
  plan_code       text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create trigger trg_merchants_updated before update on public.merchants
  for each row execute function public.set_updated_at();

create table public.merchant_users (
  id          uuid primary key default gen_random_uuid(),
  merchant_id uuid not null references public.merchants (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        public.merchant_role not null default 'staff',
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (merchant_id, user_id)
);
create index idx_merchant_users_user on public.merchant_users (user_id) where is_active;
create trigger trg_merchant_users_updated before update on public.merchant_users
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Venue brands & branches
-- ---------------------------------------------------------------------------
create table public.venue_brands (
  id            uuid primary key default gen_random_uuid(),
  merchant_id   uuid not null references public.merchants (id) on delete cascade,
  name          text not null check (char_length(name) between 2 and 120),
  description   text,
  logo_url      text,
  category_id   uuid not null references public.venue_categories (id),
  cuisines      text[] not null default '{}',
  status        public.publish_status not null default 'draft',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index idx_venue_brands_merchant on public.venue_brands (merchant_id);
create trigger trg_venue_brands_updated before update on public.venue_brands
  for each row execute function public.set_updated_at();

create table public.branches (
  id                    uuid primary key default gen_random_uuid(),
  brand_id              uuid not null references public.venue_brands (id) on delete cascade,
  -- Denormalized from the brand for fast tenant checks; kept in sync by trigger.
  merchant_id           uuid not null references public.merchants (id) on delete cascade,
  category_id           uuid not null references public.venue_categories (id),
  name                  text not null check (char_length(name) between 2 and 160),
  slug                  text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description           text,
  city_id               uuid references public.cities (id),
  area_id               uuid references public.areas (id),
  address               text,
  latitude              double precision check (latitude between -90 and 90),
  longitude             double precision check (longitude between -180 and 180),
  phone                 text,
  email                 citext,
  website               text,
  instagram             text,
  timezone              text not null default 'Africa/Cairo',
  currency_code         char(3) not null default 'EGP',
  price_level           smallint check (price_level between 1 and 4),
  avg_price_per_person  numeric(12, 2) check (avg_price_per_person >= 0),
  cuisines              text[] not null default '{}',
  cover_image_url       text,
  has_indoor_seating    boolean not null default true,
  has_outdoor_seating   boolean not null default false,
  is_family_friendly    boolean not null default false,
  dress_code            text,
  min_age               smallint check (min_age between 0 and 25),
  minimum_charge        numeric(12, 2) check (minimum_charge >= 0),
  status                public.publish_status not null default 'draft',
  is_featured           boolean not null default false,
  featured_until        timestamptz,
  rating_avg            numeric(3, 2) not null default 0,
  rating_count          int not null default 0,
  popularity_score      int not null default 0,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index idx_branches_brand on public.branches (brand_id);
create index idx_branches_merchant on public.branches (merchant_id);
create index idx_branches_public on public.branches (status, category_id, city_id, area_id);
create index idx_branches_geo on public.branches (latitude, longitude);
create index idx_branches_featured on public.branches (is_featured) where is_featured;
create index idx_branches_name_search on public.branches using gin (to_tsvector('simple', name || ' ' || coalesce(description, '')));
create trigger trg_branches_updated before update on public.branches
  for each row execute function public.set_updated_at();

create or replace function public.sync_branch_merchant()
returns trigger
language plpgsql
as $$
begin
  select merchant_id into new.merchant_id from public.venue_brands where id = new.brand_id;
  if new.merchant_id is null then
    raise exception 'Brand % not found', new.brand_id using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;
create trigger trg_branches_sync_merchant before insert or update of brand_id on public.branches
  for each row execute function public.sync_branch_merchant();

-- Staff assignment to specific branches. Owners and managers see all branches
-- of their merchant; staff only see branches listed here.
create table public.merchant_user_branches (
  merchant_user_id uuid not null references public.merchant_users (id) on delete cascade,
  branch_id        uuid not null references public.branches (id) on delete cascade,
  created_at       timestamptz not null default now(),
  primary key (merchant_user_id, branch_id)
);
create index idx_mub_branch on public.merchant_user_branches (branch_id);

create table public.branch_images (
  id            uuid primary key default gen_random_uuid(),
  branch_id     uuid not null references public.branches (id) on delete cascade,
  url           text not null,
  caption       text,
  sort_order    int not null default 0,
  created_at    timestamptz not null default now()
);
create index idx_branch_images_branch on public.branch_images (branch_id, sort_order);

create table public.branch_amenities (
  branch_id   uuid not null references public.branches (id) on delete cascade,
  amenity_id  uuid not null references public.amenities (id) on delete cascade,
  primary key (branch_id, amenity_id)
);
create index idx_branch_amenities_amenity on public.branch_amenities (amenity_id);

-- Opening hours. Several ranges per day are allowed (e.g. lunch + dinner).
-- day_of_week: 0 = Sunday ... 6 = Saturday. closes_at <= opens_at means the
-- range crosses midnight (e.g. 20:00 -> 03:00).
create table public.working_hours (
  id            uuid primary key default gen_random_uuid(),
  branch_id     uuid not null references public.branches (id) on delete cascade,
  day_of_week   smallint not null check (day_of_week between 0 and 6),
  opens_at      time not null,
  closes_at     time not null,
  created_at    timestamptz not null default now()
);
create index idx_working_hours_branch on public.working_hours (branch_id, day_of_week);

-- ---------------------------------------------------------------------------
-- Reservation configuration
-- ---------------------------------------------------------------------------
create table public.reservation_policies (
  branch_id                     uuid primary key references public.branches (id) on delete cascade,
  accepts_reservations          boolean not null default true,
  min_party_size                smallint not null default 1 check (min_party_size >= 1),
  max_party_size                smallint not null default 10 check (max_party_size >= 1),
  default_duration_minutes      smallint not null default 120 check (default_duration_minutes between 15 and 720),
  min_advance_minutes           int not null default 60 check (min_advance_minutes >= 0),
  max_advance_days              int not null default 30 check (max_advance_days between 1 and 365),
  -- Customer can cancel an approved reservation up to N minutes before start.
  cancellation_cutoff_minutes   int not null default 120 check (cancellation_cutoff_minutes >= 0),
  allow_customer_modification   boolean not null default true,
  modification_cutoff_minutes   int not null default 180 check (modification_cutoff_minutes >= 0),
  -- Pending requests not answered N minutes before start become "expired".
  pending_expiry_minutes        int not null default 30 check (pending_expiry_minutes >= 0),
  -- Minutes after start before staff may mark an approved reservation as no-show.
  no_show_grace_minutes         int not null default 30 check (no_show_grace_minutes >= 0),
  reservation_policy_en         text,
  reservation_policy_ar         text,
  cancellation_policy_en        text,
  cancellation_policy_ar        text,
  created_at                    timestamptz not null default now(),
  updated_at                    timestamptz not null default now(),
  check (max_party_size >= min_party_size)
);
create trigger trg_reservation_policies_updated before update on public.reservation_policies
  for each row execute function public.set_updated_at();

-- Bookable windows and capacity. Slots are generated every slot_interval_minutes
-- between start_time and end_time (end exclusive). capacity_guests is the max
-- number of approved guests whose reservation STARTS in that slot.
create table public.availability_rules (
  id                      uuid primary key default gen_random_uuid(),
  branch_id               uuid not null references public.branches (id) on delete cascade,
  day_of_week             smallint not null check (day_of_week between 0 and 6),
  start_time              time not null,
  end_time                time not null,
  slot_interval_minutes   smallint not null default 30 check (slot_interval_minutes in (15, 30, 45, 60, 90, 120)),
  capacity_guests         int not null check (capacity_guests > 0),
  is_active               boolean not null default true,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  check (end_time > start_time)
);
create index idx_availability_rules_branch on public.availability_rules (branch_id, day_of_week) where is_active;
create trigger trg_availability_rules_updated before update on public.availability_rules
  for each row execute function public.set_updated_at();

-- Date-specific overrides: closed dates or special hours / capacity.
create table public.availability_exceptions (
  id                      uuid primary key default gen_random_uuid(),
  branch_id               uuid not null references public.branches (id) on delete cascade,
  exception_date          date not null,
  is_closed               boolean not null default true,
  start_time              time,
  end_time                time,
  slot_interval_minutes   smallint check (slot_interval_minutes in (15, 30, 45, 60, 90, 120)),
  capacity_guests         int check (capacity_guests > 0),
  reason                  text,
  created_at              timestamptz not null default now(),
  check (is_closed or (start_time is not null and end_time is not null and end_time > start_time
                       and slot_interval_minutes is not null and capacity_guests is not null))
);
create index idx_availability_exceptions_branch on public.availability_exceptions (branch_id, exception_date);

-- ---------------------------------------------------------------------------
-- Menus (informational only, no ordering)
-- ---------------------------------------------------------------------------
create table public.menu_categories (
  id          uuid primary key default gen_random_uuid(),
  branch_id   uuid not null references public.branches (id) on delete cascade,
  name        text not null,
  description text,
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index idx_menu_categories_branch on public.menu_categories (branch_id, sort_order);
create trigger trg_menu_categories_updated before update on public.menu_categories
  for each row execute function public.set_updated_at();

create table public.menu_items (
  id            uuid primary key default gen_random_uuid(),
  category_id   uuid not null references public.menu_categories (id) on delete cascade,
  branch_id     uuid not null references public.branches (id) on delete cascade,
  name          text not null,
  description   text,
  price         numeric(12, 2) check (price >= 0),
  image_url     text,
  tags          text[] not null default '{}',
  sort_order    int not null default 0,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index idx_menu_items_category on public.menu_items (category_id, sort_order);
create index idx_menu_items_branch on public.menu_items (branch_id);
create trigger trg_menu_items_updated before update on public.menu_items
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Platform settings
-- ---------------------------------------------------------------------------
create table public.platform_settings (
  key         text primary key,
  value       jsonb not null,
  description text,
  updated_at  timestamptz not null default now(),
  updated_by  uuid references auth.users (id)
);
create trigger trg_platform_settings_updated before update on public.platform_settings
  for each row execute function public.set_updated_at();
