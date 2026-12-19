-- =============================================================================
-- Reservations, history, modifications, favorites, reviews, notifications, audit
-- =============================================================================

create table public.reservations (
  id                      uuid primary key default gen_random_uuid(),
  reference               text not null unique,
  branch_id               uuid not null references public.branches (id),
  merchant_id             uuid not null references public.merchants (id),
  customer_id             uuid not null references auth.users (id),
  -- Operational date/time in the branch's local timezone.
  reservation_date        date not null,
  reservation_time        time not null,
  -- The same moment stored as an absolute timestamp (UTC).
  starts_at               timestamptz not null,
  ends_at                 timestamptz not null,
  party_size              smallint not null check (party_size between 1 and 500),
  seating_preference      public.seating_preference not null default 'no_preference',
  special_requests        text check (char_length(special_requests) <= 1000),
  contact_name            text not null check (char_length(contact_name) between 2 and 120),
  contact_phone           text not null check (contact_phone ~ '^\+?[0-9 ]{6,20}$'),
  contact_email           citext,
  status                  public.reservation_status not null default 'pending',
  policy_acknowledged_at  timestamptz not null,
  idempotency_key         text not null check (char_length(idempotency_key) between 8 and 100),
  status_reason           text,
  status_changed_at       timestamptz not null default now(),
  status_changed_by       uuid references auth.users (id),
  -- Reserved for future table-level management.
  table_id                uuid,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  unique (customer_id, idempotency_key),
  check (ends_at > starts_at)
);
create index idx_reservations_customer on public.reservations (customer_id, starts_at desc);
create index idx_reservations_branch_date on public.reservations (branch_id, reservation_date, reservation_time);
create index idx_reservations_merchant_status on public.reservations (merchant_id, status, starts_at);
create index idx_reservations_pending_start on public.reservations (starts_at) where status = 'pending';
create trigger trg_reservations_updated before update on public.reservations
  for each row execute function public.set_updated_at();

create table public.reservation_status_history (
  id              bigint generated always as identity primary key,
  reservation_id  uuid not null references public.reservations (id) on delete cascade,
  from_status     public.reservation_status,
  to_status       public.reservation_status not null,
  changed_by      uuid references auth.users (id),
  actor_role      public.actor_role not null,
  reason          text,
  created_at      timestamptz not null default now()
);
create index idx_rsh_reservation on public.reservation_status_history (reservation_id, created_at);

create table public.reservation_modification_requests (
  id                      uuid primary key default gen_random_uuid(),
  reservation_id          uuid not null references public.reservations (id) on delete cascade,
  requested_by            uuid not null references auth.users (id),
  new_date                date,
  new_time                time,
  new_party_size          smallint check (new_party_size between 1 and 500),
  new_special_requests    text check (char_length(new_special_requests) <= 1000),
  status                  public.modification_status not null default 'pending',
  decided_by              uuid references auth.users (id),
  decided_at              timestamptz,
  decision_reason         text,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  check (num_nonnulls(new_date, new_time, new_party_size, new_special_requests) > 0),
  check ((new_date is null) = (new_time is null))
);
-- Only one open modification request per reservation.
create unique index uq_rmr_one_pending on public.reservation_modification_requests (reservation_id) where status = 'pending';
create trigger trg_rmr_updated before update on public.reservation_modification_requests
  for each row execute function public.set_updated_at();

create table public.favorites (
  user_id     uuid not null references auth.users (id) on delete cascade,
  branch_id   uuid not null references public.branches (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, branch_id)
);
create index idx_favorites_branch on public.favorites (branch_id);

create table public.reviews (
  id              uuid primary key default gen_random_uuid(),
  reservation_id  uuid unique references public.reservations (id) on delete set null,
  branch_id       uuid not null references public.branches (id) on delete cascade,
  customer_id     uuid references auth.users (id) on delete set null,
  author_name     text not null,
  rating          smallint not null check (rating between 1 and 5),
  comment         text check (char_length(comment) <= 2000),
  status          public.review_status not null default 'published',
  -- Demo/sample content must be identifiable and never mixed with real reviews.
  is_sample       boolean not null default false,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  check (is_sample or reservation_id is not null)
);
create index idx_reviews_branch on public.reviews (branch_id, created_at desc) where status = 'published';
create trigger trg_reviews_updated before update on public.reviews
  for each row execute function public.set_updated_at();

create table public.review_reports (
  id            uuid primary key default gen_random_uuid(),
  review_id     uuid not null references public.reviews (id) on delete cascade,
  reporter_id   uuid not null references auth.users (id) on delete cascade,
  reason        text not null check (char_length(reason) between 3 and 500),
  status        public.report_status not null default 'open',
  resolved_by   uuid references auth.users (id),
  resolved_at   timestamptz,
  created_at    timestamptz not null default now(),
  unique (review_id, reporter_id)
);

create table public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  type        text not null,
  title_en    text not null,
  title_ar    text not null,
  body_en     text,
  body_ar     text,
  -- e.g. {"reservation_id": "...", "deep_link": "/reservations/<id>"}
  data        jsonb not null default '{}'::jsonb,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index idx_notifications_user on public.notifications (user_id, created_at desc);
create index idx_notifications_unread on public.notifications (user_id) where read_at is null;

-- Push-ready: device tokens for a future push delivery worker.
create table public.push_tokens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  token       text not null unique,
  platform    text not null check (platform in ('ios', 'android', 'web')),
  created_at  timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table public.audit_logs (
  id            bigint generated always as identity primary key,
  actor_id      uuid references auth.users (id),
  actor_role    public.actor_role not null,
  action        text not null,
  entity_type   text not null,
  entity_id     text,
  merchant_id   uuid references public.merchants (id) on delete set null,
  payload       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);
create index idx_audit_logs_entity on public.audit_logs (entity_type, entity_id);
create index idx_audit_logs_merchant on public.audit_logs (merchant_id, created_at desc);
create index idx_audit_logs_created on public.audit_logs (created_at desc);
