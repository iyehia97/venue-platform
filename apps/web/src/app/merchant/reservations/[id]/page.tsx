import { formatTime, merchantActions, todayInTimezone, type ModificationRequest, type Reservation, type ReservationStatusHistory } from '@venue/shared';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { StatusBadge } from '@/components/StatusBadge';
import { requireMerchant } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { approve, cancel, checkIn, complete, decideModification, noShow, reject } from '../actions';

export default async function ReservationDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireMerchant();
  const { data } = await supabase.from('reservations').select('*, branches(name, timezone)').eq('id', id).maybeSingle();
  if (!data) notFound();
  const r = data as Reservation & { branches: { name: string; timezone: string } | null };
  const [history, mods, policy] = await Promise.all([
    supabase.from('reservation_status_history').select('*').eq('reservation_id', id).order('created_at'),
    supabase.from('reservation_modification_requests').select('*').eq('reservation_id', id).order('created_at', { ascending: false }),
    supabase.from('reservation_policies').select('no_show_grace_minutes').eq('branch_id', r.branch_id).maybeSingle(),
  ]);
  const tz = r.branches?.timezone ?? 'Africa/Cairo';
  const actions = merchantActions(
    { status: r.status, startsAt: new Date(r.starts_at), endsAt: new Date(r.ends_at), reservationDate: r.reservation_date, localToday: todayInTimezone(tz) },
    { noShowGraceMinutes: (policy.data as { no_show_grace_minutes: number } | null)?.no_show_grace_minutes ?? 30 },
  );
  const back = `/merchant/reservations/${id}`;
  const hidden = <><input type="hidden" name="id" value={id} /><input type="hidden" name="back" value={back} /></>;
  const pendingMod = ((mods.data ?? []) as ModificationRequest[]).find((m) => m.status === 'pending');

  return (
    <div className="stack">
      <Link href="/merchant/reservations">← All reservations</Link>
      <h1>{r.reference} <StatusBadge status={r.status} /></h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <div className="grid">
        <div className="card"><div className="muted">Venue</div><strong>{r.branches?.name}</strong></div>
        <div className="card"><div className="muted">When</div><strong>{r.reservation_date} · {formatTime(r.reservation_time, 'en')}</strong></div>
        <div className="card"><div className="muted">Guests</div><strong>{r.party_size}</strong> <span className="muted">({r.seating_preference.replace('_', ' ')})</span></div>
        <div className="card"><div className="muted">Guest</div><strong>{r.contact_name}</strong><br />{r.contact_phone}{r.contact_email ? <><br />{r.contact_email}</> : null}</div>
      </div>
      {r.special_requests ? <div className="card"><div className="muted">Special requests</div>{r.special_requests}</div> : null}
      {r.status_reason ? <div className="card"><div className="muted">Reason</div>{r.status_reason}</div> : null}

      {actions.length ? (
        <div className="card stack">
          <h2>Actions</h2>
          <div className="row">
            {actions.includes('approve') ? <form action={approve}>{hidden}<button className="btn gold">Approve</button></form> : null}
            {actions.includes('check_in') ? <form action={checkIn}>{hidden}<button className="btn">Check in</button></form> : null}
            {actions.includes('complete') ? <form action={complete}>{hidden}<button className="btn">Mark completed</button></form> : null}
            {actions.includes('no_show') ? <form action={noShow}>{hidden}<button className="btn secondary">Mark no-show</button></form> : null}
          </div>
          {actions.includes('reject') ? (
            <form action={reject} className="row">{hidden}
              <label style={{ flex: 1 }}>Reject with reason<input name="reason" required minLength={3} placeholder="e.g. Fully booked at this time" /></label>
              <button className="btn danger">Reject</button>
            </form>
          ) : null}
          {actions.includes('cancel') ? (
            <form action={cancel} className="row">{hidden}
              <label style={{ flex: 1 }}>Cancel with reason<input name="reason" required minLength={3} placeholder="e.g. Venue closed for private event" /></label>
              <button className="btn danger">Cancel reservation</button>
            </form>
          ) : null}
        </div>
      ) : null}

      {pendingMod ? (
        <div className="card stack">
          <h2>Change requested by guest</h2>
          <p>
            {pendingMod.new_date ? `New date/time: ${pendingMod.new_date} ${formatTime(pendingMod.new_time!, 'en')}. ` : ''}
            {pendingMod.new_party_size ? `New guests: ${pendingMod.new_party_size}. ` : ''}
            {pendingMod.new_special_requests ? `Requests: ${pendingMod.new_special_requests}` : ''}
          </p>
          <p className="muted">The current reservation stays as is until you approve.</p>
          <form action={decideModification} className="row">{hidden}
            <input type="hidden" name="modification_id" value={pendingMod.id} />
            <label style={{ flex: 1 }}>Reason (required to decline)<input name="reason" /></label>
            <button className="btn gold" name="decision" value="approve">Approve change</button>
            <button className="btn danger" name="decision" value="reject">Decline change</button>
          </form>
        </div>
      ) : null}

      <div className="card">
        <h2>History</h2>
        <table>
          <thead><tr><th>When</th><th>From</th><th>To</th><th>By</th><th>Reason</th></tr></thead>
          <tbody>
            {((history.data ?? []) as ReservationStatusHistory[]).map((h) => (
              <tr key={h.id}>
                <td>{new Date(h.created_at).toLocaleString('en-GB', { timeZone: tz })}</td>
                <td>{h.from_status ?? '—'}</td><td>{h.to_status}</td><td>{h.actor_role}</td><td>{h.reason ?? ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
