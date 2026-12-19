import { addDays, todayInTimezone, type Reservation } from '@venue/shared';
import { requireManager } from '@/lib/auth';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireManager();
  const today = todayInTimezone('Africa/Cairo');
  const from = sp.from || addDays(today, -30);
  const to = sp.to || today;
  const { data } = await supabase.from('reservations').select('status, party_size, reservation_date, reservation_time')
    .gte('reservation_date', from).lte('reservation_date', to).limit(10000);
  const rows = (data ?? []) as Pick<Reservation, 'status' | 'party_size' | 'reservation_date' | 'reservation_time'>[];
  const count = (s: string[]) => rows.filter((r) => s.includes(r.status)).length;
  const total = rows.length;
  const approvedEver = count(['approved', 'checked_in', 'completed', 'no_show']);
  const decided = approvedEver + count(['rejected']);
  const attendedOrNoShow = count(['checked_in', 'completed', 'no_show']);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
  const expectedGuests = rows.filter((r) => ['approved', 'checked_in', 'completed', 'no_show'].includes(r.status)).reduce((s, r) => s + r.party_size, 0);
  const actualGuests = rows.filter((r) => ['checked_in', 'completed'].includes(r.status)).reduce((s, r) => s + r.party_size, 0);
  const byDay = DAYS.map((d, i) => ({ d, n: rows.filter((r) => new Date(`${r.reservation_date}T00:00:00Z`).getUTCDay() === i).length }));
  const byHour = Array.from({ length: 24 }, (_, h) => ({ h, n: rows.filter((r) => Number(r.reservation_time.slice(0, 2)) === h).length })).filter((x) => x.n > 0);

  const metrics: [string, string | number, string][] = [
    ['Total requests', total, 'All reservations created for dates in the range.'],
    ['Approved', approvedEver, 'Requests that were approved (incl. later checked in, completed or no-show).'],
    ['Rejected', count(['rejected']), 'Requests declined by the venue.'],
    ['Cancelled', count(['cancelled']), 'Cancelled by guest or venue.'],
    ['Expired', count(['expired']), 'Pending requests not answered in time.'],
    ['Completed', count(['completed']), 'Visits marked completed.'],
    ['Approval rate', pct(approvedEver, decided), 'Approved ÷ (approved + rejected).'],
    ['No-show rate', pct(count(['no_show']), attendedOrNoShow), 'No-shows ÷ (checked in + completed + no-shows).'],
    ['Expected guests', expectedGuests, 'Sum of party sizes of approved reservations.'],
    ['Actual guests', actualGuests, 'Sum of party sizes of checked-in or completed reservations.'],
  ];

  return (
    <div className="stack">
      <h1>Reports</h1>
      <form className="row card" method="get">
        <label>From<input type="date" name="from" defaultValue={from} /></label>
        <label>To<input type="date" name="to" defaultValue={to} /></label>
        <button className="btn">Apply</button>
      </form>
      <div className="grid">
        {metrics.map(([label, value, def]) => (
          <div key={label} className="card stat" title={def}><div className="value">{value}</div><div className="label">{label}</div><div className="muted" style={{ fontSize: 12 }}>{def}</div></div>
        ))}
      </div>
      <div className="grid">
        <div className="card"><h2>Peak days</h2>{byDay.map((x) => <div key={x.d} className="row"><span style={{ width: 40 }}>{x.d}</span><Bar n={x.n} max={Math.max(...byDay.map((y) => y.n), 1)} /></div>)}</div>
        <div className="card"><h2>Peak hours</h2>{byHour.length ? byHour.map((x) => <div key={x.h} className="row"><span style={{ width: 40 }}>{String(x.h).padStart(2, '0')}:00</span><Bar n={x.n} max={Math.max(...byHour.map((y) => y.n), 1)} /></div>) : <p className="muted">No data yet.</p>}</div>
      </div>
      <p className="muted">Dates are reservation dates in the venue&apos;s local time.</p>
    </div>
  );
}

function Bar({ n, max }: { n: number; max: number }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flex: 1 }}><span style={{ height: 10, width: `${(n / max) * 100}%`, minWidth: n ? 4 : 0, background: 'var(--navy)', borderRadius: 4 }} />{n}</span>;
}
