import { todayInTimezone, type Reservation } from '@venue/shared';
import Link from 'next/link';
import { Ltr } from '@/components/Ltr';
import { StatusBadge } from '@/components/StatusBadge';
import { requireMerchant } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';

export default async function MerchantOverview() {
  const { supabase, memberships } = await requireMerchant();
  const { t } = await getI18n();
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
        <Stat label={t('overview.todaysReservations')} value={todays.length} />
        <Stat label={t('overview.pendingRequests')} value={pending.length} href="/merchant/reservations?status=pending" />
        <Stat label={t('overview.approvedToday')} value={approvedToday.length} />
        <Stat label={t('overview.cancelledToday')} value={cancelledToday.length} />
        <Stat label={t('overview.expectedGuestsToday')} value={expectedGuests} />
      </div>
      <div className="row"><Link className="btn secondary" href="/merchant/reservations?view=calendar">{t('overview.openCalendar')}</Link></div>
      <section className="stack">
        <h2>{t('overview.pendingRequests')}</h2>
        <List rows={pending.slice(0, 10)} empty={t('overview.noPending')} />
      </section>
      <section className="stack">
        <h2>{t('overview.upcomingApproved')}</h2>
        <List rows={upcoming} empty={t('overview.noUpcoming')} />
      </section>
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = <><div className="value">{value}</div><div className="label">{label}</div></>;
  return href ? <Link href={href} className="card stat" style={{ textDecoration: 'none' }}>{body}</Link> : <div className="card stat">{body}</div>;
}

async function List({ rows, empty }: { rows: (Reservation & { branches: { name: string } | null })[]; empty: string }) {
  const { t, day, time } = await getI18n();
  if (!rows.length) return <div className="card empty">{empty}</div>;
  return (
    <table>
      <thead><tr><th>{t('common.ref')}</th><th>{t('common.venue')}</th><th>{t('common.date')}</th><th>{t('common.time')}</th><th>{t('common.guests')}</th><th>{t('common.status')}</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td><Link href={`/merchant/reservations/${r.id}`}><Ltr>{r.reference}</Ltr></Link></td>
            <td>{r.branches?.name}</td><td>{day(r.reservation_date)}</td><td>{time(r.reservation_time)}</td>
            <td>{r.party_size}</td><td><StatusBadge status={r.status} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
