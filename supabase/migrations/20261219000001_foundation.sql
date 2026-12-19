-- =============================================================================
-- Foundation: extensions, enums, shared trigger functions
-- =============================================================================

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.account_status as enum ('active', 'suspended');

create type public.merchant_status as enum ('pending', 'approved', 'rejected', 'suspended');

create type public.merchant_role as enum ('owner', 'manager', 'staff');

create type public.publish_status as enum ('draft', 'published', 'suspended');

create type public.seating_preference as enum ('no_preference', 'indoor', 'outdoor');

create type public.reservation_status as enum (
  'pending',
  'approved',
  'rejected',
  'cancelled',
  'checked_in',
  'completed',
  'no_show',
  'expired'
);

create type public.modification_status as enum ('pending', 'approved', 'rejected', 'cancelled');

create type public.review_status as enum ('published', 'hidden', 'removed');

create type public.report_status as enum ('open', 'resolved', 'dismissed');

create type public.actor_role as enum ('customer', 'merchant', 'admin', 'system');

-- ---------------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
