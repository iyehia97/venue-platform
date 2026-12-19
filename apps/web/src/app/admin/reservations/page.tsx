import { formatTime, RESERVATION_STATUSES, type Reservation } from '@venue/shared';
import { StatusBadge } from '@/components/StatusBadge';
import { requireAdmin } from '@/lib/auth';

export default async function ReservationsAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  let q = supabase.from('reservations').select('*, branches(name)').order('created_at', { ascending: false }).limit(300);
  if (sp.status && (RESERVATION_STATUSES as readonly string[]).includes(sp.status)) q = q.eq('status', sp.status);
  const { data } = await q;
  return (
    <div className="stack">
      <h1>Reservations</h1>
      <p className="muted">Read-only monitoring. Venues manage their own reservations.</p>
      <form className="row" method="get">
        <select name="status" defaultValue={sp.status ?? ''} aria-label="Status"><option value="">All statuses</option>{RESERVATION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        <button className="btn secondary">Filter</button>
      </form>
      <table>
        <thead><tr><th>Ref</th><th>Venue</th><th>Date</th><th>Guests</th><th>Status</th><th>Created</th></tr></thead>
        <tbody>
          {((data ?? []) as (Reservation & { branches: { name: string } | null })[]).map((r) => (
            <tr key={r.id}><td>{r.reference}</td><td>{r.branches?.name}</td><td>{r.reservation_date} {formatTime(r.reservation_time, 'en')}</td>
              <td>{r.party_size}</td><td><StatusBadge status={r.status} /></td><td>{new Date(r.created_at).toLocaleString('en-GB')}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
