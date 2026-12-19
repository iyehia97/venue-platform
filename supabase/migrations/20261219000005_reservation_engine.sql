-- =============================================================================
-- Reservation engine: availability, creation, status transitions,
-- modifications, notifications, reviews. All validation happens here, on the
-- server, inside transactions.
--
-- Errors are raised with errcode P0001 and MESSAGE set to a stable machine code
-- (e.g. 'slot_full'); HINT carries an English explanation. Clients map the
-- code to a localized message.
-- =============================================================================

alter table public.reservations add column reminder_sent_at timestamptz;

-- ---------------------------------------------------------------------------
-- Small utilities
-- ---------------------------------------------------------------------------
create or replace function public.raise_app_error(p_code text, p_hint text default null)
returns void
language plpgsql
as $$
begin
  raise exception using errcode = 'P0001', message = p_code, hint = coalesce(p_hint, p_code);
end;
$$;

create or replace function public.setting_int(p_key text, p_default int)
returns int
language sql stable security definer set search_path = ''
as $$
  select coalesce((select (value #>> '{}')::int from public.platform_settings where key = p_key), p_default);
$$;

create or replace function public.generate_reservation_reference()
returns text
language plpgsql set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; -- no 0/O/1/I
  ref text;
  bytes bytea;
  i int;
begin
  loop
    ref := 'R-';
    -- gen_random_uuid() is core PostgreSQL (no extension schema needed).
    bytes := uuid_send(gen_random_uuid());
    for i in 0..7 loop
      ref := ref || substr(alphabet, 1 + (get_byte(bytes, i) % 32), 1);
    end loop;
    exit when not exists (select 1 from public.reservations where reference = ref);
  end loop;
  return ref;
end;
$$;

-- Local wall-clock (date, time) in a timezone -> absolute timestamptz
create or replace function public.local_to_utc(p_date date, p_time time, p_tz text)
returns timestamptz
language sql immutable
as $$
  select (p_date + p_time) at time zone p_tz;
$$;

-- Statuses that consume slot capacity.
create or replace function public.capacity_statuses()
returns public.reservation_status[]
language sql immutable
as $$
  select array['approved', 'checked_in', 'completed']::public.reservation_status[];
$$;

-- ---------------------------------------------------------------------------
-- Availability
-- ---------------------------------------------------------------------------

-- Slots configured for a branch on a given local date, with their capacity.
create or replace function public.branch_slots(p_branch_id uuid, p_date date)
returns table (slot_time time, capacity_guests int)
language plpgsql stable security definer set search_path = ''
as $$
declare
  ex public.availability_exceptions%rowtype;
begin
  select * into ex from public.availability_exceptions
   where branch_id = p_branch_id and exception_date = p_date
   order by created_at desc limit 1;

  if found then
    if ex.is_closed then
      return;
    end if;
    return query
      select g::time, ex.capacity_guests
      from generate_series(p_date + ex.start_time,
                           p_date + ex.end_time - make_interval(mins => 1),
                           make_interval(mins => ex.slot_interval_minutes)) g;
    return;
  end if;

  return query
    select distinct on (g::time) g::time, r.capacity_guests
    from public.availability_rules r
    cross join lateral generate_series(p_date + r.start_time,
                                       p_date + r.end_time - make_interval(mins => 1),
                                       make_interval(mins => r.slot_interval_minutes)) g
    where r.branch_id = p_branch_id
      and r.is_active
      and r.day_of_week = extract(dow from p_date)::int
    order by g::time, r.capacity_guests desc;
end;
$$;

-- Is a local date/time inside the branch's opening hours? If the branch has no
-- opening hours configured, or the date has a special-hours exception, the
-- availability configuration alone decides.
create or replace function public.is_within_working_hours(p_branch_id uuid, p_date date, p_time time)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select
    not exists (select 1 from public.working_hours where branch_id = p_branch_id)
    or exists (select 1 from public.availability_exceptions
               where branch_id = p_branch_id and exception_date = p_date and not is_closed)
    or exists (
      select 1 from public.working_hours w
      where w.branch_id = p_branch_id
        and (
          (w.day_of_week = extract(dow from p_date)::int
            and ((w.closes_at > w.opens_at and p_time >= w.opens_at and p_time < w.closes_at)
              or (w.closes_at <= w.opens_at and p_time >= w.opens_at)))
          or
          (w.day_of_week = extract(dow from (p_date - 1))::int
            and w.closes_at <= w.opens_at and p_time < w.closes_at)
        )
    );
$$;

create or replace function public.booked_guests(p_branch_id uuid, p_date date, p_time time, p_exclude uuid default null)
returns int
language sql stable security definer set search_path = ''
as $$
  select coalesce(sum(party_size), 0)::int
  from public.reservations
  where branch_id = p_branch_id
    and reservation_date = p_date
    and reservation_time = p_time
    and status = any (public.capacity_statuses())
    and (p_exclude is null or id <> p_exclude);
$$;

-- Public: available time slots for a branch, date and party size.
create or replace function public.get_available_slots(p_branch_id uuid, p_date date, p_party_size int default 2)
returns table (slot_time time, starts_at timestamptz, remaining_capacity int, is_available boolean)
language plpgsql stable security definer set search_path = ''
as $$
declare
  b public.branches%rowtype;
  pol public.reservation_policies%rowtype;
  local_today date;
begin
  if not public.is_branch_public(p_branch_id) and not public.can_operate_branch(p_branch_id) then
    perform public.raise_app_error('venue_not_found', 'Venue not found');
  end if;
  select * into b from public.branches where id = p_branch_id;
  select * into pol from public.reservation_policies where branch_id = p_branch_id;
  if not found or not pol.accepts_reservations then
    return;
  end if;
  local_today := (now() at time zone b.timezone)::date;
  if p_date < local_today or p_date > local_today + pol.max_advance_days then
    return;
  end if;

  return query
    with s as (
      select bs.slot_time, bs.capacity_guests,
             public.local_to_utc(p_date, bs.slot_time, b.timezone) as starts_at,
             public.booked_guests(p_branch_id, p_date, bs.slot_time) as booked
      from public.branch_slots(p_branch_id, p_date) bs
      where public.is_within_working_hours(p_branch_id, p_date, bs.slot_time)
    )
    select s.slot_time, s.starts_at,
           greatest(s.capacity_guests - s.booked, 0),
           (s.starts_at >= now() + make_interval(mins => pol.min_advance_minutes)
            and s.capacity_guests - s.booked >= p_party_size
            and p_party_size between pol.min_party_size and pol.max_party_size)
    from s
    order by s.slot_time;
end;
$$;

-- Validate a requested slot. Returns the slot capacity. Raises on any violation.
create or replace function public.assert_slot_bookable(
  p_branch_id uuid, p_date date, p_time time, p_party_size int, p_exclude uuid default null
)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  b public.branches%rowtype;
  pol public.reservation_policies%rowtype;
  cap int;
  v_starts timestamptz;
  local_today date;
begin
  select * into b from public.branches where id = p_branch_id;
  select * into pol from public.reservation_policies where branch_id = p_branch_id;
  if not found or not pol.accepts_reservations then
    perform public.raise_app_error('reservations_disabled', 'This venue does not accept reservations');
  end if;

  if p_party_size < pol.min_party_size or p_party_size > pol.max_party_size then
    perform public.raise_app_error('invalid_party_size',
      format('Party size must be between %s and %s', pol.min_party_size, pol.max_party_size));
  end if;

  v_starts := public.local_to_utc(p_date, p_time, b.timezone);
  if v_starts <= now() then
    perform public.raise_app_error('date_in_past', 'Reservation time is in the past');
  end if;
  if v_starts < now() + make_interval(mins => pol.min_advance_minutes) then
    perform public.raise_app_error('too_soon', format('Reservations require %s minutes notice', pol.min_advance_minutes));
  end if;
  local_today := (now() at time zone b.timezone)::date;
  if p_date > local_today + pol.max_advance_days then
    perform public.raise_app_error('too_far_ahead', format('Reservations open %s days ahead', pol.max_advance_days));
  end if;

  select bs.capacity_guests into cap from public.branch_slots(p_branch_id, p_date) bs where bs.slot_time = p_time;
  if cap is null then
    perform public.raise_app_error('slot_unavailable', 'The selected time is not available');
  end if;
  if not public.is_within_working_hours(p_branch_id, p_date, p_time) then
    perform public.raise_app_error('outside_working_hours', 'The venue is closed at the selected time');
  end if;

  -- Serialize capacity decisions for this slot across concurrent transactions.
  perform pg_advisory_xact_lock(hashtextextended(p_branch_id::text || p_date::text || p_time::text, 0));

  if public.booked_guests(p_branch_id, p_date, p_time, p_exclude) + p_party_size > cap then
    perform public.raise_app_error('slot_full', 'Not enough capacity for this time');
  end if;
  return cap;
end;
$$;

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
create or replace function public.notify_user(
  p_user_id uuid, p_type text, p_title_en text, p_title_ar text,
  p_body_en text, p_body_ar text, p_data jsonb
)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, type, title_en, title_ar, body_en, body_ar, data)
  values (p_user_id, p_type, p_title_en, p_title_ar, p_body_en, p_body_ar, coalesce(p_data, '{}'::jsonb));
$$;

-- Notify every active merchant user that can operate the branch.
create or replace function public.notify_branch_operators(
  p_branch_id uuid, p_type text, p_title_en text, p_title_ar text,
  p_body_en text, p_body_ar text, p_data jsonb
)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.notifications (user_id, type, title_en, title_ar, body_en, body_ar, data)
  select distinct mu.user_id, p_type, p_title_en, p_title_ar, p_body_en, p_body_ar, coalesce(p_data, '{}'::jsonb)
  from public.branches b
  join public.merchant_users mu on mu.merchant_id = b.merchant_id and mu.is_active
  where b.id = p_branch_id
    and (mu.role in ('owner', 'manager')
         or exists (select 1 from public.merchant_user_branches mub
                    where mub.merchant_user_id = mu.id and mub.branch_id = b.id));
$$;

create or replace function public.notify_reservation_customer(r public.reservations, p_type text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_name text;
  t_en text; t_ar text; b_en text; b_ar text;
begin
  select name into v_name from public.branches where id = r.branch_id;
  case p_type
    when 'reservation_submitted' then
      t_en := 'Request sent'; t_ar := 'تم إرسال طلب الحجز';
      b_en := format('Your request at %s is waiting for the venue''s confirmation.', v_name);
      b_ar := format('طلبك في %s في انتظار تأكيد المكان.', v_name);
    when 'reservation_approved' then
      t_en := 'Reservation confirmed'; t_ar := 'تم تأكيد الحجز';
      b_en := format('%s confirmed your reservation %s.', v_name, r.reference);
      b_ar := format('%s أكد حجزك رقم %s.', v_name, r.reference);
    when 'reservation_rejected' then
      t_en := 'Reservation declined'; t_ar := 'تم رفض الحجز';
      b_en := format('%s could not accept reservation %s.', v_name, r.reference);
      b_ar := format('%s لم يتمكن من قبول الحجز رقم %s.', v_name, r.reference);
    when 'reservation_cancelled' then
      t_en := 'Reservation cancelled'; t_ar := 'تم إلغاء الحجز';
      b_en := format('Reservation %s at %s was cancelled.', r.reference, v_name);
      b_ar := format('تم إلغاء الحجز رقم %s في %s.', r.reference, v_name);
    when 'reservation_expired' then
      t_en := 'Request expired'; t_ar := 'انتهت صلاحية الطلب';
      b_en := format('%s did not respond to request %s in time.', v_name, r.reference);
      b_ar := format('%s لم يرد على الطلب رقم %s في الوقت المناسب.', v_name, r.reference);
    when 'modification_approved' then
      t_en := 'Change approved'; t_ar := 'تمت الموافقة على التعديل';
      b_en := format('Your changes to %s were approved.', r.reference);
      b_ar := format('تمت الموافقة على تعديل الحجز رقم %s.', r.reference);
    when 'modification_rejected' then
      t_en := 'Change declined'; t_ar := 'تم رفض التعديل';
      b_en := format('Your changes to %s were declined. Your original reservation stays the same.', r.reference);
      b_ar := format('تم رفض تعديل الحجز رقم %s. حجزك الأصلي كما هو.', r.reference);
    when 'reservation_reminder' then
      t_en := 'Upcoming reservation'; t_ar := 'حجزك قرب';
      b_en := format('Your reservation at %s is at %s.', v_name, to_char(r.reservation_time, 'HH24:MI'));
      b_ar := format('حجزك في %s الساعة %s.', v_name, to_char(r.reservation_time, 'HH24:MI'));
    else
      return;
  end case;
  perform public.notify_user(r.customer_id, p_type, t_en, t_ar, b_en, b_ar,
    jsonb_build_object('reservation_id', r.id, 'reference', r.reference,
                       'deep_link', '/reservations/' || r.id));
end;
$$;

-- ---------------------------------------------------------------------------
-- Create reservation request (customer)
-- ---------------------------------------------------------------------------
create or replace function public.create_reservation(
  p_branch_id uuid,
  p_date date,
  p_time time,
  p_party_size int,
  p_contact_name text,
  p_contact_phone text,
  p_idempotency_key text,
  p_policy_acknowledged boolean,
  p_seating_preference public.seating_preference default 'no_preference',
  p_special_requests text default null,
  p_contact_email text default null
)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  b public.branches%rowtype;
  pol public.reservation_policies%rowtype;
  r public.reservations%rowtype;
  v_limit int;
begin
  if v_uid is null then
    perform public.raise_app_error('auth_required', 'Sign in to request a reservation');
  end if;
  if exists (select 1 from public.profiles where id = v_uid and status = 'suspended') then
    perform public.raise_app_error('account_suspended', 'Your account is suspended');
  end if;

  -- Idempotent retry: same key returns the original request.
  select * into r from public.reservations where customer_id = v_uid and idempotency_key = p_idempotency_key;
  if found then
    return r;
  end if;

  if not public.is_branch_public(p_branch_id) then
    perform public.raise_app_error('venue_not_found', 'Venue not found');
  end if;
  if public.can_operate_branch(p_branch_id) then
    perform public.raise_app_error('operator_cannot_book', 'Venue staff cannot book their own venue from a customer account');
  end if;
  if not coalesce(p_policy_acknowledged, false) then
    perform public.raise_app_error('policy_not_acknowledged', 'Please accept the reservation and cancellation policies');
  end if;

  -- Rate limit sensitive operation.
  v_limit := public.setting_int('reservation_rate_limit_per_hour', 5);
  if (select count(*) from public.reservations
      where customer_id = v_uid and created_at > now() - interval '1 hour') >= v_limit then
    perform public.raise_app_error('rate_limited', 'Too many reservation requests. Try again later');
  end if;
  if (select count(*) from public.reservations
      where customer_id = v_uid and status = 'pending') >= public.setting_int('max_pending_per_customer', 5) then
    perform public.raise_app_error('too_many_pending', 'You have too many pending requests');
  end if;

  select * into b from public.branches where id = p_branch_id;
  select * into pol from public.reservation_policies where branch_id = p_branch_id;

  if p_seating_preference = 'indoor' and not b.has_indoor_seating
     or p_seating_preference = 'outdoor' and not b.has_outdoor_seating then
    perform public.raise_app_error('seating_unavailable', 'Selected seating is not offered by this venue');
  end if;

  -- Duplicate guard: one active request per customer, branch and slot.
  if exists (select 1 from public.reservations
             where customer_id = v_uid and branch_id = p_branch_id
               and reservation_date = p_date and reservation_time = p_time
               and status in ('pending', 'approved')) then
    perform public.raise_app_error('duplicate_reservation', 'You already have a request for this time');
  end if;

  perform public.assert_slot_bookable(p_branch_id, p_date, p_time, p_party_size);

  insert into public.reservations (
    reference, branch_id, merchant_id, customer_id, reservation_date, reservation_time,
    starts_at, ends_at, party_size, seating_preference, special_requests,
    contact_name, contact_phone, contact_email, status, policy_acknowledged_at,
    idempotency_key, status_changed_by
  ) values (
    public.generate_reservation_reference(), b.id, b.merchant_id, v_uid, p_date, p_time,
    public.local_to_utc(p_date, p_time, b.timezone),
    public.local_to_utc(p_date, p_time, b.timezone) + make_interval(mins => pol.default_duration_minutes),
    p_party_size, p_seating_preference, nullif(trim(p_special_requests), ''),
    trim(p_contact_name), trim(p_contact_phone), nullif(trim(p_contact_email), ''), 'pending', now(),
    p_idempotency_key, v_uid
  )
  returning * into r;

  insert into public.reservation_status_history (reservation_id, from_status, to_status, changed_by, actor_role)
  values (r.id, null, 'pending', v_uid, 'customer');

  perform public.notify_reservation_customer(r, 'reservation_submitted');
  perform public.notify_branch_operators(r.branch_id, 'reservation_new_request',
    'New reservation request', 'طلب حجز جديد',
    format('%s guests on %s at %s (%s)', r.party_size, r.reservation_date, to_char(r.reservation_time, 'HH24:MI'), r.reference),
    format('%s أفراد يوم %s الساعة %s (%s)', r.party_size, r.reservation_date, to_char(r.reservation_time, 'HH24:MI'), r.reference),
    jsonb_build_object('reservation_id', r.id, 'reference', r.reference, 'deep_link', '/merchant/reservations/' || r.id));

  return r;
end;
$$;

-- ---------------------------------------------------------------------------
-- Status transitions
-- ---------------------------------------------------------------------------
create or replace function public.apply_reservation_status(
  p_reservation public.reservations,
  p_to public.reservation_status,
  p_actor_role public.actor_role,
  p_reason text
)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
begin
  update public.reservations
     set status = p_to,
         status_reason = p_reason,
         status_changed_at = now(),
         status_changed_by = auth.uid()
   where id = p_reservation.id
  returning * into r;

  insert into public.reservation_status_history (reservation_id, from_status, to_status, changed_by, actor_role, reason)
  values (r.id, p_reservation.status, p_to, auth.uid(), p_actor_role, p_reason);

  -- Close any open modification request when the reservation leaves 'approved'.
  if p_to <> 'approved' then
    update public.reservation_modification_requests
       set status = 'cancelled', decided_at = now(), decision_reason = 'Reservation is ' || p_to::text
     where reservation_id = r.id and status = 'pending';
  end if;

  if p_actor_role in ('merchant', 'admin') then
    perform public.write_audit('reservation.' || p_to::text, 'reservation', r.id::text, r.merchant_id,
      jsonb_build_object('from', p_reservation.status, 'to', p_to, 'reason', p_reason), p_actor_role);
  end if;
  return r;
end;
$$;

-- Lock and load a reservation the current user may operate as merchant.
create or replace function public.lock_reservation_for_operator(p_id uuid)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
begin
  select * into r from public.reservations where id = p_id for update;
  if not found or not public.can_operate_branch(r.branch_id) then
    perform public.raise_app_error('reservation_not_found', 'Reservation not found');
  end if;
  if r.customer_id = auth.uid() then
    perform public.raise_app_error('forbidden', 'You cannot manage your own reservation');
  end if;
  return r;
end;
$$;

create or replace function public.approve_reservation(p_reservation_id uuid)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
begin
  r := public.lock_reservation_for_operator(p_reservation_id);
  if r.status <> 'pending' then
    perform public.raise_app_error('invalid_transition', format('Cannot approve a %s reservation', r.status));
  end if;
  if r.starts_at <= now() then
    perform public.raise_app_error('date_in_past', 'This reservation time has already passed');
  end if;
  -- Re-check capacity under the slot lock to prevent over-approval.
  declare cap int;
  begin
    select bs.capacity_guests into cap from public.branch_slots(r.branch_id, r.reservation_date) bs
     where bs.slot_time = r.reservation_time;
    perform pg_advisory_xact_lock(hashtextextended(r.branch_id::text || r.reservation_date::text || r.reservation_time::text, 0));
    if cap is null or public.booked_guests(r.branch_id, r.reservation_date, r.reservation_time, r.id) + r.party_size > cap then
      perform public.raise_app_error('slot_full', 'Approving would exceed the slot capacity');
    end if;
  end;
  r := public.apply_reservation_status(r, 'approved', 'merchant', null);
  perform public.notify_reservation_customer(r, 'reservation_approved');
  return r;
end;
$$;

create or replace function public.reject_reservation(p_reservation_id uuid, p_reason text)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
begin
  if coalesce(trim(p_reason), '') = '' then
    perform public.raise_app_error('reason_required', 'A reason is required');
  end if;
  r := public.lock_reservation_for_operator(p_reservation_id);
  if r.status <> 'pending' then
    perform public.raise_app_error('invalid_transition', format('Cannot reject a %s reservation', r.status));
  end if;
  r := public.apply_reservation_status(r, 'rejected', 'merchant', trim(p_reason));
  perform public.notify_reservation_customer(r, 'reservation_rejected');
  return r;
end;
$$;

-- Customer or merchant cancellation.
create or replace function public.cancel_reservation(p_reservation_id uuid, p_reason text default null)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
  pol public.reservation_policies%rowtype;
  v_uid uuid := auth.uid();
begin
  select * into r from public.reservations where id = p_reservation_id for update;
  if not found then
    perform public.raise_app_error('reservation_not_found', 'Reservation not found');
  end if;

  if r.customer_id = v_uid then
    if r.status not in ('pending', 'approved') then
      perform public.raise_app_error('invalid_transition', format('Cannot cancel a %s reservation', r.status));
    end if;
    if r.status = 'approved' then
      select * into pol from public.reservation_policies where branch_id = r.branch_id;
      if now() > r.starts_at - make_interval(mins => coalesce(pol.cancellation_cutoff_minutes, 0)) then
        perform public.raise_app_error('cancellation_window_closed',
          'It is too late to cancel online. Please contact the venue');
      end if;
    end if;
    r := public.apply_reservation_status(r, 'cancelled', 'customer', nullif(trim(p_reason), ''));
    perform public.notify_branch_operators(r.branch_id, 'reservation_cancelled_by_customer',
      'Reservation cancelled', 'تم إلغاء حجز',
      format('Customer cancelled %s', r.reference), format('العميل ألغى الحجز رقم %s', r.reference),
      jsonb_build_object('reservation_id', r.id, 'reference', r.reference, 'deep_link', '/merchant/reservations/' || r.id));
    return r;
  end if;

  if public.can_operate_branch(r.branch_id) then
    if coalesce(trim(p_reason), '') = '' then
      perform public.raise_app_error('reason_required', 'A reason is required');
    end if;
    if r.status not in ('pending', 'approved') then
      perform public.raise_app_error('invalid_transition', format('Cannot cancel a %s reservation', r.status));
    end if;
    r := public.apply_reservation_status(r, 'cancelled', 'merchant', trim(p_reason));
    perform public.notify_reservation_customer(r, 'reservation_cancelled');
    return r;
  end if;

  perform public.raise_app_error('reservation_not_found', 'Reservation not found');
end;
$$;

create or replace function public.check_in_reservation(p_reservation_id uuid)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
  tz text;
begin
  r := public.lock_reservation_for_operator(p_reservation_id);
  if r.status <> 'approved' then
    perform public.raise_app_error('invalid_transition', format('Cannot check in a %s reservation', r.status));
  end if;
  select timezone into tz from public.branches where id = r.branch_id;
  -- Check-in is allowed on the reservation's local date (or overnight until it ends).
  if (now() at time zone tz)::date < r.reservation_date or now() > r.ends_at then
    perform public.raise_app_error('check_in_not_allowed', 'Check-in is only possible on the reservation day');
  end if;
  return public.apply_reservation_status(r, 'checked_in', 'merchant', null);
end;
$$;

create or replace function public.complete_reservation(p_reservation_id uuid)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
begin
  r := public.lock_reservation_for_operator(p_reservation_id);
  if r.status <> 'checked_in' then
    perform public.raise_app_error('invalid_transition', format('Cannot complete a %s reservation', r.status));
  end if;
  return public.apply_reservation_status(r, 'completed', 'merchant', null);
end;
$$;

create or replace function public.mark_no_show(p_reservation_id uuid)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
  grace int;
begin
  r := public.lock_reservation_for_operator(p_reservation_id);
  if r.status <> 'approved' then
    perform public.raise_app_error('invalid_transition', format('Cannot mark a %s reservation as no-show', r.status));
  end if;
  select no_show_grace_minutes into grace from public.reservation_policies where branch_id = r.branch_id;
  if now() < r.starts_at + make_interval(mins => coalesce(grace, 30)) then
    perform public.raise_app_error('no_show_too_early', 'No-show can be recorded after the grace period');
  end if;
  return public.apply_reservation_status(r, 'no_show', 'merchant', null);
end;
$$;

-- System job: expire unanswered pending requests. Schedule with pg_cron.
create or replace function public.expire_pending_reservations()
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
  n int := 0;
begin
  for r in
    select res.* from public.reservations res
    join public.reservation_policies pol on pol.branch_id = res.branch_id
    where res.status = 'pending'
      and now() >= res.starts_at - make_interval(mins => pol.pending_expiry_minutes)
    for update of res skip locked
  loop
    r := public.apply_reservation_status(r, 'expired', 'system', 'No response before the reservation time');
    perform public.notify_reservation_customer(r, 'reservation_expired');
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- System job: remind customers of approved reservations in the next N hours.
create or replace function public.send_reservation_reminders(p_hours_ahead int default 3)
returns int
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
  n int := 0;
begin
  for r in
    update public.reservations
       set reminder_sent_at = now()
     where status = 'approved' and reminder_sent_at is null
       and starts_at between now() and now() + make_interval(hours => p_hours_ahead)
    returning *
  loop
    perform public.notify_reservation_customer(r, 'reservation_reminder');
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- ---------------------------------------------------------------------------
-- Modification requests
-- ---------------------------------------------------------------------------
create or replace function public.request_reservation_modification(
  p_reservation_id uuid,
  p_new_date date default null,
  p_new_time time default null,
  p_new_party_size int default null,
  p_new_special_requests text default null
)
returns public.reservation_modification_requests
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
  pol public.reservation_policies%rowtype;
  m public.reservation_modification_requests%rowtype;
  v_date date; v_time time; v_party int;
begin
  select * into r from public.reservations where id = p_reservation_id for update;
  if not found or r.customer_id <> auth.uid() then
    perform public.raise_app_error('reservation_not_found', 'Reservation not found');
  end if;
  if r.status <> 'approved' then
    perform public.raise_app_error('invalid_transition', 'Only confirmed reservations can be modified');
  end if;
  select * into pol from public.reservation_policies where branch_id = r.branch_id;
  if not pol.allow_customer_modification then
    perform public.raise_app_error('modification_not_allowed', 'This venue does not accept online changes');
  end if;
  if now() > r.starts_at - make_interval(mins => pol.modification_cutoff_minutes) then
    perform public.raise_app_error('modification_window_closed', 'It is too late to change this reservation online');
  end if;
  if exists (select 1 from public.reservation_modification_requests where reservation_id = r.id and status = 'pending') then
    perform public.raise_app_error('modification_pending', 'A change request is already waiting for the venue');
  end if;
  if (p_new_date is null) <> (p_new_time is null) then
    perform public.raise_app_error('invalid_input', 'Date and time must be changed together');
  end if;

  v_date := coalesce(p_new_date, r.reservation_date);
  v_time := coalesce(p_new_time, r.reservation_time);
  v_party := coalesce(p_new_party_size, r.party_size);
  if p_new_date is not null or p_new_party_size is not null then
    -- Validate the target slot now (excluding this reservation's own guests).
    perform public.assert_slot_bookable(r.branch_id, v_date, v_time, v_party, r.id);
  end if;

  insert into public.reservation_modification_requests
    (reservation_id, requested_by, new_date, new_time, new_party_size, new_special_requests)
  values (r.id, auth.uid(), p_new_date, p_new_time, p_new_party_size, nullif(trim(p_new_special_requests), ''))
  returning * into m;

  perform public.notify_branch_operators(r.branch_id, 'modification_requested',
    'Change requested', 'طلب تعديل حجز',
    format('Customer requested changes to %s', r.reference), format('العميل طلب تعديل الحجز رقم %s', r.reference),
    jsonb_build_object('reservation_id', r.id, 'modification_id', m.id, 'deep_link', '/merchant/reservations/' || r.id));
  return m;
end;
$$;

create or replace function public.decide_reservation_modification(p_modification_id uuid, p_approve boolean, p_reason text default null)
returns public.reservations
language plpgsql security definer set search_path = ''
as $$
declare
  m public.reservation_modification_requests%rowtype;
  r public.reservations%rowtype;
  tz text; dur int;
  v_date date; v_time time; v_party int;
begin
  select * into m from public.reservation_modification_requests where id = p_modification_id for update;
  if not found then
    perform public.raise_app_error('modification_not_found', 'Change request not found');
  end if;
  r := public.lock_reservation_for_operator(m.reservation_id);
  if m.status <> 'pending' or r.status <> 'approved' then
    perform public.raise_app_error('invalid_transition', 'This change request is no longer open');
  end if;

  if not p_approve then
    if coalesce(trim(p_reason), '') = '' then
      perform public.raise_app_error('reason_required', 'A reason is required');
    end if;
    update public.reservation_modification_requests
       set status = 'rejected', decided_by = auth.uid(), decided_at = now(), decision_reason = trim(p_reason)
     where id = m.id;
    perform public.write_audit('reservation.modification_rejected', 'reservation', r.id::text, r.merchant_id,
      jsonb_build_object('modification_id', m.id, 'reason', p_reason), 'merchant');
    perform public.notify_reservation_customer(r, 'modification_rejected');
    return r;
  end if;

  v_date := coalesce(m.new_date, r.reservation_date);
  v_time := coalesce(m.new_time, r.reservation_time);
  v_party := coalesce(m.new_party_size, r.party_size);
  if m.new_date is not null or m.new_party_size is not null then
    perform public.assert_slot_bookable(r.branch_id, v_date, v_time, v_party, r.id);
  end if;
  select b.timezone, coalesce(p.default_duration_minutes, 120) into tz, dur
    from public.branches b left join public.reservation_policies p on p.branch_id = b.id
   where b.id = r.branch_id;

  update public.reservations
     set reservation_date = v_date,
         reservation_time = v_time,
         starts_at = public.local_to_utc(v_date, v_time, tz),
         ends_at = public.local_to_utc(v_date, v_time, tz) + make_interval(mins => dur),
         party_size = v_party,
         special_requests = coalesce(m.new_special_requests, special_requests),
         reminder_sent_at = null
   where id = r.id
  returning * into r;

  update public.reservation_modification_requests
     set status = 'approved', decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(trim(p_reason), '')
   where id = m.id;
  perform public.write_audit('reservation.modification_approved', 'reservation', r.id::text, r.merchant_id,
    jsonb_build_object('modification_id', m.id), 'merchant');
  perform public.notify_reservation_customer(r, 'modification_approved');
  return r;
end;
$$;

create or replace function public.cancel_reservation_modification(p_modification_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.reservation_modification_requests m
     set status = 'cancelled', decided_at = now()
   where m.id = p_modification_id and m.status = 'pending' and m.requested_by = auth.uid();
  if not found then
    perform public.raise_app_error('modification_not_found', 'Change request not found');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reviews (verified: completed reservation, one per reservation)
-- ---------------------------------------------------------------------------
create or replace function public.submit_review(p_reservation_id uuid, p_rating int, p_comment text default null)
returns public.reviews
language plpgsql security definer set search_path = ''
as $$
declare
  r public.reservations%rowtype;
  rv public.reviews%rowtype;
begin
  select * into r from public.reservations where id = p_reservation_id;
  if not found or r.customer_id <> auth.uid() then
    perform public.raise_app_error('reservation_not_found', 'Reservation not found');
  end if;
  if r.status <> 'completed' then
    perform public.raise_app_error('review_not_eligible', 'You can review a venue after your visit is completed');
  end if;
  if p_rating is null or p_rating not between 1 and 5 then
    perform public.raise_app_error('invalid_rating', 'Rating must be between 1 and 5');
  end if;
  if exists (select 1 from public.reviews where reservation_id = r.id) then
    perform public.raise_app_error('duplicate_review', 'You already reviewed this visit');
  end if;
  insert into public.reviews (reservation_id, branch_id, customer_id, author_name, rating, comment)
  values (r.id, r.branch_id, r.customer_id,
          coalesce((select split_part(full_name, ' ', 1) from public.profiles where id = r.customer_id), 'Guest'),
          p_rating, nullif(trim(p_comment), ''))
  returning * into rv;
  return rv;
end;
$$;

create or replace function public.refresh_branch_rating()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_branch uuid := coalesce(new.branch_id, old.branch_id);
begin
  update public.branches b
     set rating_avg = coalesce(s.avg, 0), rating_count = coalesce(s.cnt, 0)
    from (select round(avg(rating)::numeric, 2) as avg, count(*)::int as cnt
            from public.reviews where branch_id = v_branch and status = 'published') s
   where b.id = v_branch;
  return null;
end;
$$;
create trigger trg_reviews_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_branch_rating();

-- ---------------------------------------------------------------------------
-- Merchant onboarding & team
-- ---------------------------------------------------------------------------
create or replace function public.register_merchant(
  p_legal_name text, p_display_name text, p_contact_email text, p_contact_phone text, p_country_code text default 'EG'
)
returns public.merchants
language plpgsql security definer set search_path = ''
as $$
declare
  m public.merchants%rowtype;
begin
  if auth.uid() is null then
    perform public.raise_app_error('auth_required', 'Sign in first');
  end if;
  if exists (select 1 from public.merchants mm join public.merchant_users mu on mu.merchant_id = mm.id
             where mu.user_id = auth.uid() and mu.role = 'owner' and mm.status = 'pending') then
    perform public.raise_app_error('merchant_pending', 'You already have an application under review');
  end if;
  insert into public.merchants (legal_name, display_name, contact_email, contact_phone, country_code, created_by)
  values (trim(p_legal_name), trim(p_display_name), p_contact_email, p_contact_phone, upper(p_country_code), auth.uid())
  returning * into m;
  insert into public.merchant_users (merchant_id, user_id, role) values (m.id, auth.uid(), 'owner');
  perform public.write_audit('merchant.registered', 'merchant', m.id::text, m.id, '{}'::jsonb, 'merchant');
  return m;
end;
$$;

-- Owner adds an existing platform user (by email) to the team.
create or replace function public.add_merchant_user(
  p_merchant_id uuid, p_email text, p_role public.merchant_role, p_branch_ids uuid[] default '{}'
)
returns public.merchant_users
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid;
  mu public.merchant_users%rowtype;
begin
  if not (public.is_merchant_owner(p_merchant_id) or public.is_super_admin()) then
    perform public.raise_app_error('forbidden', 'Only the merchant owner can manage the team');
  end if;
  if p_role = 'owner' and not public.is_super_admin() then
    perform public.raise_app_error('forbidden', 'Ownership changes are handled by platform support');
  end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then
    perform public.raise_app_error('user_not_found', 'No account with this email. Ask them to sign up first');
  end if;
  if exists (select 1 from unnest(p_branch_ids) bid
             where not exists (select 1 from public.branches b where b.id = bid and b.merchant_id = p_merchant_id)) then
    perform public.raise_app_error('forbidden', 'Branch does not belong to this merchant');
  end if;
  insert into public.merchant_users (merchant_id, user_id, role)
  values (p_merchant_id, v_user, p_role)
  on conflict (merchant_id, user_id) do update set role = excluded.role, is_active = true
  returning * into mu;
  delete from public.merchant_user_branches where merchant_user_id = mu.id;
  insert into public.merchant_user_branches (merchant_user_id, branch_id)
  select mu.id, unnest(p_branch_ids);
  perform public.write_audit('merchant_user.upserted', 'merchant_user', mu.id::text, p_merchant_id,
    jsonb_build_object('role', p_role, 'branches', p_branch_ids));
  return mu;
end;
$$;

-- ---------------------------------------------------------------------------
-- Super admin actions (always audited)
-- ---------------------------------------------------------------------------
create or replace function public.assert_super_admin()
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_super_admin() then
    perform public.raise_app_error('forbidden', 'Administrator access required');
  end if;
end;
$$;

create or replace function public.admin_set_merchant_status(p_merchant_id uuid, p_status public.merchant_status, p_reason text default null)
returns public.merchants
language plpgsql security definer set search_path = ''
as $$
declare
  m public.merchants%rowtype;
  old_status public.merchant_status;
begin
  perform public.assert_super_admin();
  select status into old_status from public.merchants where id = p_merchant_id for update;
  update public.merchants
     set status = p_status, status_reason = p_reason,
         approved_at = case when p_status = 'approved' then now() else approved_at end,
         approved_by = case when p_status = 'approved' then auth.uid() else approved_by end
   where id = p_merchant_id
  returning * into m;
  if not found then
    perform public.raise_app_error('merchant_not_found', 'Merchant not found');
  end if;
  perform public.write_audit('merchant.status_changed', 'merchant', m.id::text, m.id,
    jsonb_build_object('from', old_status, 'to', p_status, 'reason', p_reason), 'admin');
  return m;
end;
$$;

create or replace function public.admin_set_branch_status(p_branch_id uuid, p_status public.publish_status, p_reason text default null)
returns public.branches
language plpgsql security definer set search_path = ''
as $$
declare
  b public.branches%rowtype;
begin
  perform public.assert_super_admin();
  update public.branches set status = p_status where id = p_branch_id returning * into b;
  if not found then
    perform public.raise_app_error('venue_not_found', 'Venue not found');
  end if;
  perform public.write_audit('branch.status_changed', 'branch', b.id::text, b.merchant_id,
    jsonb_build_object('to', p_status, 'reason', p_reason), 'admin');
  return b;
end;
$$;

create or replace function public.admin_set_featured(p_branch_id uuid, p_featured boolean, p_until timestamptz default null)
returns public.branches
language plpgsql security definer set search_path = ''
as $$
declare
  b public.branches%rowtype;
begin
  perform public.assert_super_admin();
  update public.branches set is_featured = p_featured, featured_until = case when p_featured then p_until end
   where id = p_branch_id returning * into b;
  if not found then
    perform public.raise_app_error('venue_not_found', 'Venue not found');
  end if;
  perform public.write_audit('branch.featured_changed', 'branch', b.id::text, b.merchant_id,
    jsonb_build_object('featured', p_featured, 'until', p_until), 'admin');
  return b;
end;
$$;

create or replace function public.admin_set_user_status(p_user_id uuid, p_status public.account_status, p_reason text default null)
returns public.profiles
language plpgsql security definer set search_path = ''
as $$
declare
  p public.profiles%rowtype;
begin
  perform public.assert_super_admin();
  if p_user_id = auth.uid() then
    perform public.raise_app_error('forbidden', 'You cannot change your own status');
  end if;
  update public.profiles set status = p_status where id = p_user_id returning * into p;
  if not found then
    perform public.raise_app_error('user_not_found', 'User not found');
  end if;
  perform public.write_audit('user.status_changed', 'user', p_user_id::text, null,
    jsonb_build_object('to', p_status, 'reason', p_reason), 'admin');
  return p;
end;
$$;

create or replace function public.admin_moderate_review(p_review_id uuid, p_status public.review_status, p_reason text default null)
returns public.reviews
language plpgsql security definer set search_path = ''
as $$
declare
  rv public.reviews%rowtype;
begin
  perform public.assert_super_admin();
  update public.reviews set status = p_status where id = p_review_id returning * into rv;
  if not found then
    perform public.raise_app_error('review_not_found', 'Review not found');
  end if;
  update public.review_reports set status = 'resolved', resolved_by = auth.uid(), resolved_at = now()
   where review_id = p_review_id and status = 'open';
  perform public.write_audit('review.moderated', 'review', rv.id::text,
    (select merchant_id from public.branches where id = rv.branch_id),
    jsonb_build_object('to', p_status, 'reason', p_reason), 'admin');
  return rv;
end;
$$;

-- ---------------------------------------------------------------------------
-- Public venue search (customer app). Only published venues; only public data.
-- ---------------------------------------------------------------------------
create or replace function public.search_venues(
  p_query text default null,
  p_category_slug text default null,
  p_city_id uuid default null,
  p_area_id uuid default null,
  p_cuisine text default null,
  p_min_rating numeric default null,
  p_price_levels int[] default null,
  p_outdoor boolean default null,
  p_indoor boolean default null,
  p_family_friendly boolean default null,
  p_amenity_slugs text[] default null,
  p_lat double precision default null,
  p_lng double precision default null,
  p_max_distance_km double precision default null,
  p_date date default null,
  p_party_size int default null,
  p_sort text default 'recommended',
  p_limit int default 20,
  p_offset int default 0
)
returns table (
  id uuid, slug text, name text, brand_name text, category_slug text, category_name_en text, category_name_ar text,
  city_name_en text, city_name_ar text, area_name_en text, area_name_ar text, address text,
  latitude double precision, longitude double precision, cover_image_url text, price_level smallint,
  avg_price_per_person numeric, currency_code char(3), rating_avg numeric, rating_count int,
  cuisines text[], is_featured boolean, has_outdoor_seating boolean, is_family_friendly boolean,
  distance_km double precision, popularity_score int
)
language sql stable security definer set search_path = ''
as $$
  with base as (
    select b.*, vb.name as brand_name, c.slug as category_slug, c.name_en as category_name_en, c.name_ar as category_name_ar,
           ci.name_en as city_name_en, ci.name_ar as city_name_ar, a.name_en as area_name_en, a.name_ar as area_name_ar,
           case when p_lat is not null and p_lng is not null and b.latitude is not null then
             6371 * 2 * asin(sqrt(power(sin(radians(b.latitude - p_lat) / 2), 2)
               + cos(radians(p_lat)) * cos(radians(b.latitude)) * power(sin(radians(b.longitude - p_lng) / 2), 2)))
           end as distance_km
    from public.branches b
    join public.venue_brands vb on vb.id = b.brand_id and vb.status = 'published'
    join public.merchants m on m.id = b.merchant_id and m.status = 'approved'
    join public.venue_categories c on c.id = b.category_id
    left join public.cities ci on ci.id = b.city_id
    left join public.areas a on a.id = b.area_id
    where b.status = 'published'
      and (p_query is null or b.name ilike '%' || p_query || '%' or vb.name ilike '%' || p_query || '%'
           or b.description ilike '%' || p_query || '%' or exists (select 1 from unnest(b.cuisines) cu where cu ilike '%' || p_query || '%'))
      and (p_category_slug is null or c.slug = p_category_slug)
      and (p_city_id is null or b.city_id = p_city_id)
      and (p_area_id is null or b.area_id = p_area_id)
      and (p_cuisine is null or exists (select 1 from unnest(b.cuisines) cu where lower(cu) = lower(p_cuisine)))
      and (p_min_rating is null or b.rating_avg >= p_min_rating)
      and (p_price_levels is null or b.price_level = any (p_price_levels))
      and (p_outdoor is null or b.has_outdoor_seating = p_outdoor)
      and (p_indoor is null or b.has_indoor_seating = p_indoor)
      and (p_family_friendly is null or b.is_family_friendly = p_family_friendly)
      and (p_amenity_slugs is null or (
            select count(distinct am.slug) from public.branch_amenities ba join public.amenities am on am.id = ba.amenity_id
            where ba.branch_id = b.id and am.slug = any (p_amenity_slugs)) = cardinality(p_amenity_slugs))
  )
  select base.id, base.slug, base.name, base.brand_name, base.category_slug, base.category_name_en, base.category_name_ar,
         base.city_name_en, base.city_name_ar, base.area_name_en, base.area_name_ar, base.address,
         base.latitude, base.longitude, base.cover_image_url, base.price_level, base.avg_price_per_person, base.currency_code,
         base.rating_avg, base.rating_count, base.cuisines,
         (base.is_featured and (base.featured_until is null or base.featured_until > now())),
         base.has_outdoor_seating, base.is_family_friendly, base.distance_km, base.popularity_score
  from base
  where (p_max_distance_km is null or base.distance_km is null or base.distance_km <= p_max_distance_km)
    and (p_date is null or exists (
          select 1 from public.get_available_slots(base.id, p_date, coalesce(p_party_size, 2)) s where s.is_available))
  order by
    case when p_sort = 'nearest' then base.distance_km end asc nulls last,
    case when p_sort = 'rating' then base.rating_avg end desc,
    case when p_sort = 'popular' then base.popularity_score end desc,
    case when p_sort = 'price_asc' then coalesce(base.avg_price_per_person, base.price_level * 1000) end asc nulls last,
    case when p_sort = 'price_desc' then coalesce(base.avg_price_per_person, base.price_level * 1000) end desc nulls last,
    base.is_featured desc, base.rating_avg desc, base.name
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
$$;

-- Popularity: count of non-rejected reservations in the last 90 days.
create or replace function public.refresh_popularity_scores()
returns void
language sql security definer set search_path = ''
as $$
  update public.branches b set popularity_score = coalesce(s.cnt, 0)
  from (select br.id, count(r.id)::int as cnt from public.branches br
        left join public.reservations r on r.branch_id = br.id and r.created_at > now() - interval '90 days'
             and r.status not in ('rejected', 'expired')
        group by br.id) s
  where s.id = b.id;
$$;

-- ---------------------------------------------------------------------------
-- Execute grants
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.is_super_admin(), public.merchant_role_of(uuid), public.is_merchant_member(uuid),
  public.is_merchant_manager(uuid), public.is_merchant_owner(uuid), public.can_operate_branch(uuid),
  public.can_manage_branch(uuid), public.is_branch_public(uuid),
  public.get_available_slots(uuid, date, int),
  public.search_venues(text, text, uuid, uuid, text, numeric, int[], boolean, boolean, boolean, text[],
                       double precision, double precision, double precision, date, int, text, int, int)
  to anon, authenticated;

grant execute on function
  public.create_reservation(uuid, date, time, int, text, text, text, boolean, public.seating_preference, text, text),
  public.approve_reservation(uuid),
  public.reject_reservation(uuid, text),
  public.cancel_reservation(uuid, text),
  public.check_in_reservation(uuid),
  public.complete_reservation(uuid),
  public.mark_no_show(uuid),
  public.request_reservation_modification(uuid, date, time, int, text),
  public.decide_reservation_modification(uuid, boolean, text),
  public.cancel_reservation_modification(uuid),
  public.submit_review(uuid, int, text),
  public.register_merchant(text, text, text, text, text),
  public.add_merchant_user(uuid, text, public.merchant_role, uuid[]),
  public.admin_set_merchant_status(uuid, public.merchant_status, text),
  public.admin_set_branch_status(uuid, public.publish_status, text),
  public.admin_set_featured(uuid, boolean, timestamptz),
  public.admin_set_user_status(uuid, public.account_status, text),
  public.admin_moderate_review(uuid, public.review_status, text)
  to authenticated;
-- expire_pending_reservations, send_reservation_reminders and
-- refresh_popularity_scores are for the service role / pg_cron only.
