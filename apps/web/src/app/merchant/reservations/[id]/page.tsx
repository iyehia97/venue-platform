import { merchantActions, todayInTimezone, type ModificationRequest, type Reservation, type ReservationStatusHistory } from '@venue/shared';
import { translateDashboard } from '@venue/shared/src/i18n/dashboard';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Ltr } from '@/components/Ltr';
import { StatusBadge } from '@/components/StatusBadge';
import { requireMerchant } from '@/lib/auth';
import { getI18n, labelOr } from '@/lib/i18n';
import { approve, cancel, checkIn, complete, decideModification, noShow, reject } from '../actions';

export default async function ReservationDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireMerchant();
  const { t, locale, day, time, dateTime, errorText } = await getI18n();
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

  // Written by the expiry job in English; everything else in this field was typed by a person.
  const reasonText = (reason: string | null) => (reason === translateDashboard('en', 'reservations.expiredReason') ? t('reservations.expiredReason') : reason);

  return (
    <div className="stack">
      <Link href="/merchant/reservations">{t('reservations.back')}</Link>
      <h1><Ltr>{r.reference}</Ltr> <StatusBadge status={r.status} /></h1>
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}
      <div className="grid">
        <div className="card"><div className="muted">{t('common.venue')}</div><strong>{r.branches?.name}</strong></div>
        <div className="card"><div className="muted">{t('common.when')}</div><strong>{day(r.reservation_date)} · {time(r.reservation_time)}</strong></div>
        <div className="card"><div className="muted">{t('common.guests')}</div><strong>{r.party_size}</strong> <span className="muted">({t(`seating.${r.seating_preference}`)})</span></div>
        <div className="card"><div className="muted">{t('common.guest')}</div><strong>{r.contact_name}</strong><br /><Ltr>{r.contact_phone}</Ltr>{r.contact_email ? <><br /><Ltr>{r.contact_email}</Ltr></> : null}</div>
      </div>
      {r.special_requests ? <div className="card"><div className="muted">{t('reservations.specialRequests')}</div><bdi>{r.special_requests}</bdi></div> : null}
      {r.status_reason ? <div className="card"><div className="muted">{t('common.reason')}</div><bdi>{reasonText(r.status_reason)}</bdi></div> : null}

      {actions.length ? (
        <div className="card stack">
          <h2>{t('common.actions')}</h2>
          <div className="row">
            {actions.includes('approve') ? <form action={approve}>{hidden}<button className="btn gold">{t('common.approve')}</button></form> : null}
            {actions.includes('check_in') ? <form action={checkIn}>{hidden}<button className="btn">{t('reservations.checkIn')}</button></form> : null}
            {actions.includes('complete') ? <form action={complete}>{hidden}<button className="btn">{t('reservations.markCompleted')}</button></form> : null}
            {actions.includes('no_show') ? <form action={noShow}>{hidden}<button className="btn secondary">{t('reservations.markNoShow')}</button></form> : null}
          </div>
          {actions.includes('reject') ? (
            <form action={reject} className="row">{hidden}
              <label style={{ flex: 1 }}>{t('reservations.rejectWithReason')}<input name="reason" required minLength={3} placeholder={t('reservations.rejectPlaceholder')} /></label>
              <button className="btn danger">{t('common.reject')}</button>
            </form>
          ) : null}
          {actions.includes('cancel') ? (
            <form action={cancel} className="row">{hidden}
              <label style={{ flex: 1 }}>{t('reservations.cancelWithReason')}<input name="reason" required minLength={3} placeholder={t('reservations.cancelPlaceholder')} /></label>
              <button className="btn danger">{t('reservations.cancel')}</button>
            </form>
          ) : null}
        </div>
      ) : null}

      {pendingMod ? (
        <div className="card stack">
          <h2>{t('reservations.changeRequested')}</h2>
          <p>
            {pendingMod.new_date ? `${t('reservations.newDateTime', { value: `${day(pendingMod.new_date)} ${time(pendingMod.new_time!)}` })} ` : ''}
            {pendingMod.new_party_size ? `${t('reservations.newGuests', { count: pendingMod.new_party_size })} ` : ''}
            {pendingMod.new_special_requests ? t('reservations.newRequests', { value: pendingMod.new_special_requests }) : ''}
          </p>
          <p className="muted">{t('reservations.changeHint')}</p>
          <form action={decideModification} className="row">{hidden}
            <input type="hidden" name="modification_id" value={pendingMod.id} />
            <label style={{ flex: 1 }}>{t('reservations.declineReason')}<input name="reason" /></label>
            <button className="btn gold" name="decision" value="approve">{t('reservations.approveChange')}</button>
            <button className="btn danger" name="decision" value="reject">{t('reservations.declineChange')}</button>
          </form>
        </div>
      ) : null}

      <div className="card">
        <h2>{t('reservations.history')}</h2>
        <table>
          <thead><tr><th>{t('common.loggedAt')}</th><th>{t('common.from')}</th><th>{t('common.to')}</th><th>{t('reservations.by')}</th><th>{t('common.reason')}</th></tr></thead>
          <tbody>
            {((history.data ?? []) as ReservationStatusHistory[]).map((h) => (
              <tr key={h.id}>
                <td>{dateTime(h.created_at, tz)}</td>
                <td>{h.from_status ? t(`reservationStatus.${h.from_status}`) : '—'}</td><td>{t(`reservationStatus.${h.to_status}`)}</td><td>{labelOr(locale, `actor.${h.actor_role}`, h.actor_role)}</td><td><bdi>{reasonText(h.reason)}</bdi></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
