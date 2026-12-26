import { addDays, RESERVATION_STATUSES, todayInTimezone, type Reservation } from '@venue/shared';
import Link from 'next/link';
import { Ltr } from '@/components/Ltr';
import { StatusBadge } from '@/components/StatusBadge';
import { getMyBranches, requireMerchant } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { approve } from './actions';

type Row = Reservation & { branches: { name: string } | null };
type Search = { status?: string; branch?: string; from?: string; to?: string; q?: string; view?: string; error?: string };

export default async function ReservationsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { supabase } = await requireMerchant();
  const { t, day, time, errorText } = await getI18n();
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
      <h1>{t('reservations.title')}</h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <form className="row card" method="get">
        <input type="hidden" name="view" value={view} />
        <label>{t('common.search')}<input name="q" defaultValue={sp.q} placeholder={t('reservations.searchPlaceholder')} /></label>
        <label>{t('common.status')}
          <select name="status" defaultValue={sp.status ?? ''}>
            <option value="">{t('common.all')}</option>
            {RESERVATION_STATUSES.map((s) => <option key={s} value={s}>{t(`reservationStatus.${s}`)}</option>)}
          </select>
        </label>
        <label>{t('common.venue')}
          <select name="branch" defaultValue={sp.branch ?? ''}>
            <option value="">{t('common.allVenues')}</option>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        </label>
        <label>{t('common.from')}<input type="date" name="from" defaultValue={from} /></label>
        <label>{t('common.to')}<input type="date" name="to" defaultValue={to} /></label>
        <button className="btn">{t('common.apply')}</button>
        <Link className="btn secondary" href={qs({ view: view === 'list' ? 'calendar' : 'list', from: undefined, to: undefined })}>
          {view === 'list' ? t('reservations.calendarView') : t('reservations.listView')}
        </Link>
      </form>

      {error ? <p className="error">{errorText(error.message)}</p> : view === 'calendar' ? (
        <Calendar from={from} rows={rows} prev={qs({ from: addDays(from, -7), to: undefined })} next={qs({ from: addDays(from, 7), to: undefined })} />
      ) : rows.length === 0 ? <div className="card empty">{t('reservations.empty')}</div> : (
        <table>
          <thead><tr><th>{t('common.ref')}</th><th>{t('common.venue')}</th><th>{t('common.date')}</th><th>{t('common.time')}</th><th>{t('common.guests')}</th><th>{t('common.guest')}</th><th>{t('common.status')}</th><th></th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><Link href={`/merchant/reservations/${r.id}`}><Ltr>{r.reference}</Ltr></Link></td>
                <td>{r.branches?.name}</td>
                <td>{day(r.reservation_date)}</td>
                <td>{time(r.reservation_time)}</td>
                <td>{r.party_size}</td>
                <td>{r.contact_name}<br /><span className="muted"><Ltr>{r.contact_phone}</Ltr></span></td>
                <td><StatusBadge status={r.status} /></td>
                <td>
                  {r.status === 'pending' ? (
                    <form action={approve}>
                      <input type="hidden" name="id" value={r.id} />
                      <input type="hidden" name="back" value="/merchant/reservations" />
                      <button className="btn gold">{t('common.approve')}</button>
                    </form>
                  ) : null}
                  <Link href={`/merchant/reservations/${r.id}`}>{t('reservations.details')}</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

async function Calendar({ from, rows, prev, next }: { from: string; rows: Row[]; prev: string; next: string }) {
  const { t, time, dayHeading } = await getI18n();
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  return (
    <div className="stack">
      <div className="row"><Link className="btn secondary" href={prev}>{t('reservations.previousWeek')}</Link><Link className="btn secondary" href={next}>{t('reservations.nextWeek')}</Link></div>
      <div className="cal">
        {days.map((d) => {
          const items = rows.filter((r) => r.reservation_date === d);
          const guests = items.filter((r) => ['approved', 'checked_in', 'completed'].includes(r.status)).reduce((s, r) => s + r.party_size, 0);
          return (
            <div className="day" key={d}>
              <strong>{dayHeading(d)}</strong>
              <div className="muted">{t('reservations.daySummary', { reservations: items.length, guests })}</div>
              {items.map((r) => (
                <Link key={r.id} className="item" href={`/merchant/reservations/${r.id}`}>
                  {time(r.reservation_time)} · {t('reservations.partyShort', { count: r.party_size })} · <StatusBadge status={r.status} />
                </Link>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}
