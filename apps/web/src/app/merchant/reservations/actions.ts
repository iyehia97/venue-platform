'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

/**
 * Reservation actions. Authorization and every business rule are enforced by the
 * database functions (they check the caller's branch access); here we only pass
 * the call through with the user's own session.
 */
async function call(fn: string, args: Record<string, unknown>, back: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { error } = await supabase.rpc(fn, args);
  revalidatePath('/merchant', 'layout');
  redirect(error ? `${back}?error=${encodeURIComponent(error.message)}` : back);
}

const id = (f: FormData) => String(f.get('id') ?? '');
const reason = (f: FormData) => String(f.get('reason') ?? '').trim();
const back = (f: FormData) => String(f.get('back') ?? '/merchant/reservations');

export async function approve(f: FormData) { await call('approve_reservation', { p_reservation_id: id(f) }, back(f)); }
export async function reject(f: FormData) { await call('reject_reservation', { p_reservation_id: id(f), p_reason: reason(f) }, back(f)); }
export async function cancel(f: FormData) { await call('cancel_reservation', { p_reservation_id: id(f), p_reason: reason(f) }, back(f)); }
export async function checkIn(f: FormData) { await call('check_in_reservation', { p_reservation_id: id(f) }, back(f)); }
export async function complete(f: FormData) { await call('complete_reservation', { p_reservation_id: id(f) }, back(f)); }
export async function noShow(f: FormData) { await call('mark_no_show', { p_reservation_id: id(f) }, back(f)); }
export async function decideModification(f: FormData) {
  await call('decide_reservation_modification',
    { p_modification_id: String(f.get('modification_id')), p_approve: f.get('decision') === 'approve', p_reason: reason(f) || null }, back(f));
}
