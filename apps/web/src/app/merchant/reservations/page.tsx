import { addDays, formatTime, RESERVATION_STATUSES, todayInTimezone, type Reservation } from '@venue/shared';
import Link from 'next/link';
import { StatusBadge } from '@/components/StatusBadge';
import { getMyBranches, requireMerchant } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { approve } from './actions';

type Row = Reservation & { branches: { name: string } | null };
type Search = { status?: string; branch?: string; from?: string; to?: string; q?: string; view?: string; error?: string };

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase } = await requireMerchant();
  const today = todayInTimezone('Africa/Cairo');
  const view = sp.view === 'calendar' ? 'calendar' : 'list';
  const from = sp.from || (view === 'calendar' ? today : addDays(today, -7));
  const to = sp.to || addDays(from, view === 'calendar' ? 6 : 30);

  const branches = await getMyBranches();
  let query = supabase.from('reservations').select('*, branches(name)')
    .gte('reservation_date', from).lte('reservation_date', to)
    .order('reservation_date').order('reservation_time').limit(500);
  if (sp.status && (RESERVATION_STATUSES as readonly string[]).includes(sp.status)) query = query.eq('status', sp.status);
  if (sp.branch) query = query.eq('branch_id', sp.branch);
  if (sp.q) query = query.or(`reference.ilike.%${sp.q.replace(/[%,()]/g, '')}%,contact_name.ilike.%${sp.q.replace(/[%,()]/g, '')}%,contact_phone.ilike.%${sp.q.replace(/[%,()]/g, '')}%`);
  const { data, error } = await query;
  const rows = (data ?? []) as Row[];
  const qs = (patch: Partial<Search>) => {
    const p = new URLSearchParams(Object.entries({ ...sp, ...patch, error: undefined }).filter(([, v]) => v) as [string, string][]);
    return `/merchant/reservations?${p.toString()}`;
  };

  return (
    <div className="stack">
      <h1>Reservations</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <form className="row card" method="get">
        <input type="hidden" name="view" value={view} />
        <label>Search<input name="q" defaultValue={sp.q} placeholder="Ref, name or phone" /></label>
        <label>Status
          <select name="status" defaultValue={sp.status ?? ''}>
            <option value="">All</option>
            {RESERVATION_STATUSES.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
        </label>
        <label>Venue
          <select name="branch" defaultValue={sp.branch ?? ''}>
            <option value="">All venues</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <label>From<input type="date" name="from" defaultValue={from} /></label>
        <label>To<input type="date" name="to" defaultValue={to} /></label>
        <button className="btn">Apply</button>
        <Link className="btn secondary" href={qs({ view: view === 'list' ? 'calendar' : 'list', from: undefined, to: undefined })}>
          {view === 'list' ? 'Calendar view' : 'List view'}
        </Link>
      </form>

      {error ? <p className="error">{errorText(error.message)}</p> : view === 'calendar' ? (
        <Calendar from={from} rows={rows} prev={qs({ from: addDays(from, -7), to: undefined })} next={qs({ from: addDays(from, 7), to: undefined })} />
      ) : rows.length === 0 ? <div className="card empty">No reservations match these filters.</div> : (
        <table>
          <thead><tr><th>Ref</th><th>Venue</th><th>Date</th><th>Time</th><th>Guests</th><th>Guest</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/merchant/reservations/${r.id}`}>{r.reference}</Link></td>
                <td>{r.branches?.name}</td>
                <td>{r.reservation_date}</td>
                <td>{formatTime(r.reservation_time, 'en')}</td>
                <td>{r.party_size}</td>
                <td>{r.contact_name}<br /><span className="muted">{r.contact_phone}</span></td>
                <td><StatusBadge status={r.status} /></td>
                <td>
                  {r.status === 'pending' ? (
                    <form action={approve}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="back" value="/merchant/reservations" />
                      <button className="btn gold">Approve</button>
                    </form>
                  ) : null}
                  <Link href={`/merchant/reservations/${r.id}`}>Details</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function Calendar({ from, rows, prev, next }: { from: string; rows: Row[]; prev: string; next: string }) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  return (
    <div className="stack">
      <div className="row"><Link className="btn secondary" href={prev}>← Previous week</Link><Link className="btn secondary" href={next}>Next week →</Link></div>
      <div className="cal">
        {days.map((d) => {
          const items = rows.filter((r) => r.reservation_date === d);
          const guests = items.filter((r) => ['approved', 'checked_in', 'completed'].includes(r.status)).reduce((s, r) => s + r.party_size, 0);
          return (
            <div className="day" key={d}>
              <strong>{new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })}</strong>
              <div className="muted">{items.length} res · {guests} guests</div>
              {items.map((r) => (
                <Link key={r.id} className="item" href={`/merchant/reservations/${r.id}`}>
                  {formatTime(r.reservation_time, 'en')} · {r.party_size}p · <StatusBadge status={r.status} />
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
