import { RESERVATION_STATUSES, type Reservation } from '@venue/shared';
import { StatusBadge } from '@/components/StatusBadge';
import { Ltr } from '@/components/Ltr';
import { requireAdmin } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';

export default async function ReservationsAdmin({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { t, day, time, dateTime } = await getI18n();
  let q = supabase.from('reservations').select('*, branches(name)').order('created_at', { ascending: false }).limit(300);
  if (sp.status && (RESERVATION_STATUSES as readonly string[]).includes(sp.status)) q = q.eq('status', sp.status);
  const { data } = await q;
  return (
    <div className="stack">
      <h1>{t('nav.reservations')}</h1>
      <p className="muted">{t('admin.readOnly')}</p>
      <form className="row" method="get">
        <select name="status" defaultValue={sp.status ?? ''} aria-label={t('common.status')}><option value="">{t('admin.allStatuses')}</option>{RESERVATION_STATUSES.map((s) => <option key={s} value={s}>{t(`reservationStatus.${s}`)}</option>)}</select>
        <button className="btn secondary">{t('admin.filter')}</button>
      </form>
      <table>
        <thead><tr><th>{t('common.ref')}</th><th>{t('common.venue')}</th><th>{t('common.date')}</th><th>{t('common.guests')}</th><th>{t('common.status')}</th><th>{t('admin.created')}</th></tr></thead>
        <tbody>
          {((data ?? []) as (Reservation & { branches: { name: string } | null })[]).map((r) => (
            <tr key={r.id}><td><Ltr>{r.reference}</Ltr></td><td>{r.branches?.name}</td><td>{day(r.reservation_date)} {time(r.reservation_time)}</td>
              <td>{r.party_size}</td><td><StatusBadge status={r.status} /></td><td>{dateTime(r.created_at)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
