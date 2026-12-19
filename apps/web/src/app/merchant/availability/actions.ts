'use server';
import { bool, mutate, num, optStr, str } from '@/lib/actions';

const back = (f: FormData) => `/merchant/availability?branch=${str(f, 'branch_id')}`;

export async function savePolicy(f: FormData) {
  await mutate(back(f), (s) => s.from('reservation_policies').upsert({
    branch_id: str(f, 'branch_id'),
    accepts_reservations: bool(f, 'accepts_reservations'),
    min_party_size: num(f, 'min_party_size'),
    max_party_size: num(f, 'max_party_size'),
    default_duration_minutes: num(f, 'default_duration_minutes'),
    min_advance_minutes: num(f, 'min_advance_minutes'),
    max_advance_days: num(f, 'max_advance_days'),
    cancellation_cutoff_minutes: num(f, 'cancellation_cutoff_minutes'),
    allow_customer_modification: bool(f, 'allow_customer_modification'),
    modification_cutoff_minutes: num(f, 'modification_cutoff_minutes'),
    pending_expiry_minutes: num(f, 'pending_expiry_minutes'),
    no_show_grace_minutes: num(f, 'no_show_grace_minutes'),
    reservation_policy_en: optStr(f, 'reservation_policy_en'),
    reservation_policy_ar: optStr(f, 'reservation_policy_ar'),
    cancellation_policy_en: optStr(f, 'cancellation_policy_en'),
    cancellation_policy_ar: optStr(f, 'cancellation_policy_ar'),
  }));
}

export async function addRule(f: FormData) {
  const days = f.getAll('day_of_week').map(Number);
  await mutate(back(f), (s) => s.from('availability_rules').insert(days.map((d) => ({
    branch_id: str(f, 'branch_id'), day_of_week: d, start_time: str(f, 'start_time'), end_time: str(f, 'end_time'),
    slot_interval_minutes: num(f, 'slot_interval_minutes'), capacity_guests: num(f, 'capacity_guests'),
  }))));
}

export async function deleteRule(f: FormData) {
  await mutate(back(f), (s) => s.from('availability_rules').delete().eq('id', str(f, 'id')).select('id'));
}

export async function addException(f: FormData) {
  const closed = bool(f, 'is_closed');
  await mutate(back(f), (s) => s.from('availability_exceptions').insert({
    branch_id: str(f, 'branch_id'), exception_date: str(f, 'exception_date'), is_closed: closed, reason: optStr(f, 'reason'),
    start_time: closed ? null : optStr(f, 'start_time'), end_time: closed ? null : optStr(f, 'end_time'),
    slot_interval_minutes: closed ? null : num(f, 'slot_interval_minutes'), capacity_guests: closed ? null : num(f, 'capacity_guests'),
  }));
}

export async function deleteException(f: FormData) {
  await mutate(back(f), (s) => s.from('availability_exceptions').delete().eq('id', str(f, 'id')).select('id'));
}

export async function addHours(f: FormData) {
  const days = f.getAll('day_of_week').map(Number);
  await mutate(back(f), (s) => s.from('working_hours').insert(days.map((d) => ({
    branch_id: str(f, 'branch_id'), day_of_week: d, opens_at: str(f, 'opens_at'), closes_at: str(f, 'closes_at'),
  }))));
}

export async function deleteHours(f: FormData) {
  await mutate(back(f), (s) => s.from('working_hours').delete().eq('id', str(f, 'id')).select('id'));
}
