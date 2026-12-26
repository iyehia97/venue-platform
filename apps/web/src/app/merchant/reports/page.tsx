import { addDays, todayInTimezone, type Reservation } from '@venue/shared';
import { requireManager } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireManager();
  const { t, weekday } = await getI18n();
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
  const byDay = Array.from({ length: 7 }, (_, i) => ({ d: weekday(i), n: rows.filter((r) => new Date(`${r.reservation_date}T00:00:00Z`).getUTCDay() === i).length }));
  const byHour = Array.from({ length: 24 }, (_, h) => ({ h, n: rows.filter((r) => Number(r.reservation_time.slice(0, 2)) === h).length })).filter((x) => x.n > 0);

  const metrics: [string, string | number, string][] = [
    [t('reports.totalRequests'), total, t('reports.totalRequestsDef')],
    [t('reservationStatus.approved'), approvedEver, t('reports.approvedDef')],
    [t('reservationStatus.rejected'), count(['rejected']), t('reports.rejectedDef')],
    [t('reservationStatus.cancelled'), count(['cancelled']), t('reports.cancelledDef')],
    [t('reservationStatus.expired'), count(['expired']), t('reports.expiredDef')],
    [t('reservationStatus.completed'), count(['completed']), t('reports.completedDef')],
    [t('reports.approvalRate'), pct(approvedEver, decided), t('reports.approvalRateDef')],
    [t('reports.noShowRate'), pct(count(['no_show']), attendedOrNoShow), t('reports.noShowRateDef')],
    [t('reports.expectedGuests'), expectedGuests, t('reports.expectedGuestsDef')],
    [t('reports.actualGuests'), actualGuests, t('reports.actualGuestsDef')],
  ];

  return (
    <div className="stack">
      <h1>{t('reports.title')}</h1>
      <form className="row card" method="get">
        <label>{t('common.from')}<input type="date" name="from" defaultValue={from} /></label>
        <label>{t('common.to')}<input type="date" name="to" defaultValue={to} /></label>
        <button className="btn">{t('common.apply')}</button>
      </form>
      <div className="grid">
        {metrics.map(([label, value, def]) => (
          <div key={label} className="card stat" title={def}><div className="value">{value}</div><div className="label">{label}</div><div className="muted" style={{ fontSize: 12 }}>{def}</div></div>
        ))}
      </div>
      <div className="grid">
        <div className="card"><h2>{t('reports.peakDays')}</h2>{byDay.map((x) => <div key={x.d} className="row"><span style={{ width: 56 }}>{x.d}</span><Bar n={x.n} max={Math.max(...byDay.map((y) => y.n), 1)} /></div>)}</div>
        <div className="card"><h2>{t('reports.peakHours')}</h2>{byHour.length ? byHour.map((x) => <div key={x.h} className="row"><span style={{ width: 56 }}>{String(x.h).padStart(2, '0')}:00</span><Bar n={x.n} max={Math.max(...byHour.map((y) => y.n), 1)} /></div>) : <p className="muted">{t('reports.noData')}</p>}</div>
      </div>
      <p className="muted">{t('reports.timezoneNote')}</p>
    </div>
  );
}

function Bar({ n, max }: { n: number; max: number }) {
  return <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flex: 1 }}><span style={{ height: 10, width: `${(n / max) * 100}%`, minWidth: n ? 4 : 0, background: 'var(--navy)', borderRadius: 4 }} />{n}</span>;
}
