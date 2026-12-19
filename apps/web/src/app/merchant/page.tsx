import { formatTime, todayInTimezone, type Reservation } from '@venue/shared';
import Link from 'next/link';
import { StatusBadge } from '@/components/StatusBadge';
import { requireMerchant } from '@/lib/auth';

export default async function MerchantOverview() {
  const { supabase, memberships } = await requireMerchant();
  const today = todayInTimezone('Africa/Cairo');
  const { data } = await supabase
    .from('reservations')
    .select('*, branches(name)')
    .gte('reservation_date', today)
    .order('starts_at')
    .limit(500);
  const rows = (data ?? []) as (Reservation & { branches: { name: string } | null })[];
  const todays = rows.filter((r) => r.reservation_date === today);
  const pending = rows.filter((r) => r.status === 'pending');
  const approvedToday = todays.filter((r) => r.status === 'approved' || r.status === 'checked_in');
  const cancelledToday = todays.filter((r) => r.status === 'cancelled');
  const expectedGuests = approvedToday.reduce((s, r) => s + r.party_size, 0);
  const upcoming = rows.filter((r) => r.status === 'approved').slice(0, 10);

  return (
    <div className="stack">
      <h1>{memberships.map((m) => m.merchants?.display_name).filter(Boolean).join(', ')}</h1>
      <div className="grid">
        <Stat label="Today's reservations" value={todays.length} />
        <Stat label="Pending requests" value={pending.length} href="/merchant/reservations?status=pending" />
        <Stat label="Approved today" value={approvedToday.length} />
        <Stat label="Cancelled today" value={cancelledToday.length} />
        <Stat label="Expected guests today" value={expectedGuests} />
      </div>
      <div className="row"><Link className="btn secondary" href="/merchant/reservations?view=calendar">Open calendar</Link></div>
      <section className="stack">
        <h2>Pending requests</h2>
        <List rows={pending.slice(0, 10)} empty="No pending requests." />
      </section>
      <section className="stack">
        <h2>Upcoming approved</h2>
        <List rows={upcoming} empty="No upcoming reservations." />
      </section>
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = <><div className="value">{value}</div><div className="label">{label}</div></>;
  return href ? <Link href={href} className="card stat" style={{ textDecoration: 'none' }}>{body}</Link> : <div className="card stat">{body}</div>;
}

function List({ rows, empty }: { rows: (Reservation & { branches: { name: string } | null })[]; empty: string }) {
  if (!rows.length) return <div className="card empty">{empty}</div>;
  return (
    <table>
      <thead><tr><th>Ref</th><th>Venue</th><th>Date</th><th>Time</th><th>Guests</th><th>Status</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td><Link href={`/merchant/reservations/${r.id}`}>{r.reference}</Link></td>
            <td>{r.branches?.name}</td><td>{r.reservation_date}</td><td>{formatTime(r.reservation_time, 'en')}</td>
            <td>{r.party_size}</td><td><StatusBadge status={r.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
