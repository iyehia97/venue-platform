import type { AvailabilityException, AvailabilityRule, ReservationPolicy, WorkingHours } from '@venue/shared';
import { BranchPicker } from '@/components/BranchPicker';
import { getMyBranches, requireManager } from '@/lib/auth';
import { getI18n } from '@/lib/i18n';
import { addException, addHours, addRule, deleteException, deleteHours, deleteRule, savePolicy } from './actions';

export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<{ branch?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireManager();
  const { t, day, weekday, errorText } = await getI18n();
  const branches = await getMyBranches({ manageOnly: true });
  const branchId = sp.branch && branches.some((b) => b.id === sp.branch) ? sp.branch : branches[0]?.id;
  if (!branchId) return <div className="card empty">{t('common.createVenueFirst')}</div>;

  const [policyRes, rulesRes, exRes, hoursRes] = await Promise.all([
    supabase.from('reservation_policies').select('*').eq('branch_id', branchId).maybeSingle(),
    supabase.from('availability_rules').select('*').eq('branch_id', branchId).order('day_of_week').order('start_time'),
    supabase.from('availability_exceptions').select('*').eq('branch_id', branchId).order('exception_date'),
    supabase.from('working_hours').select('*').eq('branch_id', branchId).order('day_of_week').order('opens_at'),
  ]);
  const p = (policyRes.data ?? null) as ReservationPolicy | null;
  const rules = (rulesRes.data ?? []) as AvailabilityRule[];
  const exceptions = (exRes.data ?? []) as AvailabilityException[];
  const hours = (hoursRes.data ?? []) as WorkingHours[];
  const hidden = <input type="hidden" name="branch_id" value={branchId} />;

  return (
    <div className="stack">
      <h1>{t('availability.title')}</h1>
      <BranchPicker branches={branches} current={branchId} path="/merchant/availability" />
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}

      <section className="card stack">
        <h2>{t('availability.policy')}</h2>
        <form action={savePolicy} className="stack">{hidden}
          <div className="row">
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="accepts_reservations" defaultChecked={p?.accepts_reservations ?? true} /> {t('availability.accept')}</label>
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="allow_customer_modification" defaultChecked={p?.allow_customer_modification ?? true} /> {t('availability.allowChanges')}</label>
          </div>
          <div className="grid">
            <label>{t('availability.minParty')}<input type="number" min={1} name="min_party_size" defaultValue={p?.min_party_size ?? 1} required /></label>
            <label>{t('availability.maxParty')}<input type="number" min={1} name="max_party_size" defaultValue={p?.max_party_size ?? 10} required /></label>
            <label>{t('availability.duration')}<input type="number" min={15} name="default_duration_minutes" defaultValue={p?.default_duration_minutes ?? 120} required /></label>
            <label>{t('availability.minNotice')}<input type="number" min={0} name="min_advance_minutes" defaultValue={p?.min_advance_minutes ?? 60} required /></label>
            <label>{t('availability.maxAdvance')}<input type="number" min={1} name="max_advance_days" defaultValue={p?.max_advance_days ?? 30} required /></label>
            <label>{t('availability.cancelCutoff')}<input type="number" min={0} name="cancellation_cutoff_minutes" defaultValue={p?.cancellation_cutoff_minutes ?? 120} required /></label>
            <label>{t('availability.changeCutoff')}<input type="number" min={0} name="modification_cutoff_minutes" defaultValue={p?.modification_cutoff_minutes ?? 180} required /></label>
            <label>{t('availability.pendingExpiry')}<input type="number" min={0} name="pending_expiry_minutes" defaultValue={p?.pending_expiry_minutes ?? 30} required /></label>
            <label>{t('availability.noShowAfter')}<input type="number" min={0} name="no_show_grace_minutes" defaultValue={p?.no_show_grace_minutes ?? 30} required /></label>
          </div>
          <div className="grid">
            <label>{t('availability.reservationPolicyEn')}<textarea dir="ltr" name="reservation_policy_en" defaultValue={p?.reservation_policy_en ?? ''} /></label>
            <label>{t('availability.reservationPolicyAr')}<textarea dir="rtl" name="reservation_policy_ar" defaultValue={p?.reservation_policy_ar ?? ''} /></label>
            <label>{t('availability.cancellationPolicyEn')}<textarea dir="ltr" name="cancellation_policy_en" defaultValue={p?.cancellation_policy_en ?? ''} /></label>
            <label>{t('availability.cancellationPolicyAr')}<textarea dir="rtl" name="cancellation_policy_ar" defaultValue={p?.cancellation_policy_ar ?? ''} /></label>
          </div>
          <div><button className="btn">{t('availability.savePolicy')}</button></div>
        </form>
      </section>

      <section className="card stack">
        <h2>{t('availability.openingHours')}</h2>
        <p className="muted">{t('availability.openingHoursHint')}</p>
        <table>
          <thead><tr><th>{t('availability.day')}</th><th>{t('availability.opens')}</th><th>{t('availability.closes')}</th><th></th></tr></thead>
          <tbody>{hours.map((h) => (
            <tr key={h.id}><td>{weekday(h.day_of_week)}</td><td>{h.opens_at.slice(0, 5)}</td><td>{h.closes_at.slice(0, 5)}</td>
              <td><form action={deleteHours}>{hidden}<input type="hidden" name="id" value={h.id} /><button className="btn danger">{t('common.remove')}</button></form></td></tr>
          ))}</tbody>
        </table>
        <form action={addHours} className="stack">{hidden}<DayChecks />
          <div className="row">
            <label>{t('availability.opens')}<input type="time" name="opens_at" required /></label>
            <label>{t('availability.closes')}<input type="time" name="closes_at" required /></label>
            <button className="btn secondary">{t('availability.addHours')}</button>
          </div>
        </form>
      </section>

      <section className="card stack">
        <h2>{t('availability.slots')}</h2>
        <p className="muted">{t('availability.slotsHint')}</p>
        <table>
          <thead><tr><th>{t('availability.day')}</th><th>{t('common.from')}</th><th>{t('common.until')}</th><th>{t('common.every')}</th><th>{t('availability.capacityGuests')}</th><th></th></tr></thead>
          <tbody>{rules.map((r) => (
            <tr key={r.id}><td>{weekday(r.day_of_week)}</td><td>{r.start_time.slice(0, 5)}</td><td>{r.end_time.slice(0, 5)}</td>
              <td>{t('common.everyMinutes', { count: r.slot_interval_minutes })}</td><td>{r.capacity_guests}</td>
              <td><form action={deleteRule}>{hidden}<input type="hidden" name="id" value={r.id} /><button className="btn danger">{t('common.remove')}</button></form></td></tr>
          ))}</tbody>
        </table>
        <form action={addRule} className="stack">{hidden}<DayChecks />
          <div className="row">
            <label>{t('common.from')}<input type="time" name="start_time" required /></label>
            <label>{t('common.until')}<input type="time" name="end_time" required /></label>
            <label>{t('common.every')}
              <select name="slot_interval_minutes" defaultValue="30">{[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{t('common.everyMinutes', { count: m })}</option>)}</select>
            </label>
            <label>{t('common.capacity')}<input type="number" min={1} name="capacity_guests" required /></label>
            <button className="btn secondary">{t('availability.addSlots')}</button>
          </div>
        </form>
      </section>

      <section className="card stack">
        <h2>{t('availability.exceptions')}</h2>
        <table>
          <thead><tr><th>{t('common.date')}</th><th>{t('availability.type')}</th><th>{t('common.reason')}</th><th></th></tr></thead>
          <tbody>{exceptions.map((e) => (
            <tr key={e.id}><td>{day(e.exception_date)}</td>
              <td>{e.is_closed ? t('availability.closed') : t('availability.specialHours', { from: e.start_time?.slice(0, 5) ?? '', until: e.end_time?.slice(0, 5) ?? '', minutes: e.slot_interval_minutes ?? '', guests: e.capacity_guests ?? '' })}</td>
              <td><bdi>{e.reason}</bdi></td>
              <td><form action={deleteException}>{hidden}<input type="hidden" name="id" value={e.id} /><button className="btn danger">{t('common.remove')}</button></form></td></tr>
          ))}</tbody>
        </table>
        <form action={addException} className="row">{hidden}
          <label>{t('common.date')}<input type="date" name="exception_date" required /></label>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="is_closed" defaultChecked /> {t('availability.closedAllDay')}</label>
          <label>{t('common.from')}<input type="time" name="start_time" /></label>
          <label>{t('common.until')}<input type="time" name="end_time" /></label>
          <label>{t('common.every')}<select name="slot_interval_minutes" defaultValue="30">{[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{t('common.everyMinutes', { count: m })}</option>)}</select></label>
          <label>{t('common.capacity')}<input type="number" min={1} name="capacity_guests" /></label>
          <label>{t('common.reason')}<input name="reason" /></label>
          <button className="btn secondary">{t('common.add')}</button>
        </form>
      </section>
    </div>
  );
}

async function DayChecks() {
  const { weekday } = await getI18n();
  return (
    <div className="row">{Array.from({ length: 7 }, (_, i) => <label key={i} style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="day_of_week" value={i} defaultChecked />{weekday(i)}</label>)}</div>
  );
}
