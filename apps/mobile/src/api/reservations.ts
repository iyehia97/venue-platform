import {
  toCreateReservationArgs, type ModificationRequest, type Reservation, type ReservationPolicy,
  type ReservationRequest, type ReservationStatusHistory,
} from '@venue/shared';
import { supabase } from '@/lib/supabase';

export type ReservationWithVenue = Reservation & {
  branches: { id: string; name: string; name_ar?: string | null; cover_image_url: string | null; address: string | null; phone: string | null; timezone: string } | null;
};

// branches(*) rather than a column list so optional columns (name_ar) work on databases with or without them.
const SELECT = '*, branches(*)';

export async function createReservation(input: ReservationRequest): Promise<Reservation> {
  const { data, error } = await supabase.rpc('create_reservation', toCreateReservationArgs(input));
  if (error) throw error;
  return data as Reservation;
}

export async function listMyReservations(): Promise<ReservationWithVenue[]> {
  const { data, error } = await supabase.from('reservations').select(SELECT).order('starts_at', { ascending: false }).limit(200);
  if (error) throw error;
  return data as ReservationWithVenue[];
}

export interface ReservationDetails {
  reservation: ReservationWithVenue;
  history: ReservationStatusHistory[];
  modifications: ModificationRequest[];
  policy: ReservationPolicy | null;
  hasReview: boolean;
}

export async function getReservation(id: string): Promise<ReservationDetails> {
  const r = await supabase.from('reservations').select(SELECT).eq('id', id).single();
  if (r.error) throw r.error;
  const reservation = r.data as ReservationWithVenue;
  const [history, mods, policy, review] = await Promise.all([
    supabase.from('reservation_status_history').select('*').eq('reservation_id', id).order('created_at'),
    supabase.from('reservation_modification_requests').select('*').eq('reservation_id', id).order('created_at', { ascending: false }),
    supabase.from('reservation_policies').select('*').eq('branch_id', reservation.branch_id).maybeSingle(),
    supabase.from('reviews').select('id').eq('reservation_id', id).maybeSingle(),
  ]);
  for (const x of [history, mods, policy, review]) if (x.error) throw x.error;
  return {
    reservation,
    history: (history.data ?? []) as ReservationStatusHistory[],
    modifications: (mods.data ?? []) as ModificationRequest[],
    policy: (policy.data as ReservationPolicy | null) ?? null,
    hasReview: Boolean(review.data),
  };
}

export async function cancelReservation(id: string, reason?: string) {
  const { error } = await supabase.rpc('cancel_reservation', { p_reservation_id: id, p_reason: reason || null });
  if (error) throw error;
}

export async function requestModification(id: string, change: { date?: string; time?: string; partySize?: number; specialRequests?: string }) {
  const { error } = await supabase.rpc('request_reservation_modification', {
    p_reservation_id: id,
    p_new_date: change.date ?? null,
    p_new_time: change.time ?? null,
    p_new_party_size: change.partySize ?? null,
    p_new_special_requests: change.specialRequests ?? null,
  });
  if (error) throw error;
}

export async function cancelModification(modificationId: string) {
  const { error } = await supabase.rpc('cancel_reservation_modification', { p_modification_id: modificationId });
  if (error) throw error;
}

export async function submitReview(reservationId: string, rating: number, comment?: string) {
  const { error } = await supabase.rpc('submit_review', { p_reservation_id: reservationId, p_rating: rating, p_comment: comment || null });
  if (error) throw error;
}
