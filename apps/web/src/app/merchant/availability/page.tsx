import type { AvailabilityException, AvailabilityRule, ReservationPolicy, WorkingHours } from '@venue/shared';
import { BranchPicker } from '@/components/BranchPicker';
import { getMyBranches, requireManager } from '@/lib/auth';
import { errorText } from '@/lib/errors';
import { addException, addHours, addRule, deleteException, deleteHours, deleteRule, savePolicy } from './actions';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default async function AvailabilityPage({ searchParams }: { searchParams: Promise<{ branch?: string; error?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireManager();
  const branches = await getMyBranches({ manageOnly: true });
  const branchId = sp.branch && branches.some((b) => b.id === sp.branch) ? sp.branch : branches[0]?.id;
  if (!branchId) return <div className="card empty">Create a venue first.</div>;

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
      <h1>Availability & policies</h1>
      <BranchPicker branches={branches} current={branchId} path="/merchant/availability" />
      {errorText(sp.error) ? <p className="error" role="alert">{errorText(sp.error)}</p> : null}

      <section className="card stack">
        <h2>Reservation policy</h2>
        <form action={savePolicy} className="stack">{hidden}
          <div className="row">
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="accepts_reservations" defaultChecked={p?.accepts_reservations ?? true} /> Accept reservations</label>
            <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="allow_customer_modification" defaultChecked={p?.allow_customer_modification ?? true} /> Allow guests to request changes</label>
          </div>
          <div className="grid">
            <label>Min party size<input type="number" min={1} name="min_party_size" defaultValue={p?.min_party_size ?? 1} required /></label>
            <label>Max party size<input type="number" min={1} name="max_party_size" defaultValue={p?.max_party_size ?? 10} required /></label>
            <label>Reservation duration (min)<input type="number" min={15} name="default_duration_minutes" defaultValue={p?.default_duration_minutes ?? 120} required /></label>
            <label>Minimum notice (min)<input type="number" min={0} name="min_advance_minutes" defaultValue={p?.min_advance_minutes ?? 60} required /></label>
            <label>Book up to (days ahead)<input type="number" min={1} name="max_advance_days" defaultValue={p?.max_advance_days ?? 30} required /></label>
            <label>Free cancellation until (min before)<input type="number" min={0} name="cancellation_cutoff_minutes" defaultValue={p?.cancellation_cutoff_minutes ?? 120} required /></label>
            <label>Changes allowed until (min before)<input type="number" min={0} name="modification_cutoff_minutes" defaultValue={p?.modification_cutoff_minutes ?? 180} required /></label>
            <label>Expire unanswered requests (min before)<input type="number" min={0} name="pending_expiry_minutes" defaultValue={p?.pending_expiry_minutes ?? 30} required /></label>
            <label>No-show after (min late)<input type="number" min={0} name="no_show_grace_minutes" defaultValue={p?.no_show_grace_minutes ?? 30} required /></label>
          </div>
          <div className="grid">
            <label>Reservation policy (English)<textarea name="reservation_policy_en" defaultValue={p?.reservation_policy_en ?? ''} /></label>
            <label>Reservation policy (Arabic)<textarea dir="rtl" name="reservation_policy_ar" defaultValue={p?.reservation_policy_ar ?? ''} /></label>
            <label>Cancellation policy (English)<textarea name="cancellation_policy_en" defaultValue={p?.cancellation_policy_en ?? ''} /></label>
            <label>Cancellation policy (Arabic)<textarea dir="rtl" name="cancellation_policy_ar" defaultValue={p?.cancellation_policy_ar ?? ''} /></label>
          </div>
          <div><button className="btn">Save policy</button></div>
        </form>
      </section>

      <section className="card stack">
        <h2>Opening hours</h2>
        <p className="muted">If closing time is earlier than opening time, the venue closes after midnight.</p>
        <table>
          <thead><tr><th>Day</th><th>Opens</th><th>Closes</th><th></th></tr></thead>
          <tbody>{hours.map((h) => (
            <tr key={h.id}><td>{DAYS[h.day_of_week]}</td><td>{h.opens_at.slice(0, 5)}</td><td>{h.closes_at.slice(0, 5)}</td>
              <td><form action={deleteHours}>{hidden}<input type="hidden" name="id" value={h.id} /><button className="btn danger">Remove</button></form></td></tr>
          ))}</tbody>
        </table>
        <form action={addHours} className="stack">{hidden}<DayChecks />
          <div className="row">
            <label>Opens<input type="time" name="opens_at" required /></label>
            <label>Closes<input type="time" name="closes_at" required /></label>
            <button className="btn secondary">Add hours</button>
          </div>
        </form>
      </section>

      <section className="card stack">
        <h2>Bookable time slots</h2>
        <p className="muted">Capacity = maximum approved guests whose reservation starts in each slot.</p>
        <table>
          <thead><tr><th>Day</th><th>From</th><th>Until</th><th>Every</th><th>Capacity (guests)</th><th></th></tr></thead>
          <tbody>{rules.map((r) => (
            <tr key={r.id}><td>{DAYS[r.day_of_week]}</td><td>{r.start_time.slice(0, 5)}</td><td>{r.end_time.slice(0, 5)}</td>
              <td>{r.slot_interval_minutes} min</td><td>{r.capacity_guests}</td>
              <td><form action={deleteRule}>{hidden}<input type="hidden" name="id" value={r.id} /><button className="btn danger">Remove</button></form></td></tr>
          ))}</tbody>
        </table>
        <form action={addRule} className="stack">{hidden}<DayChecks />
          <div className="row">
            <label>From<input type="time" name="start_time" required /></label>
            <label>Until<input type="time" name="end_time" required /></label>
            <label>Every
              <select name="slot_interval_minutes" defaultValue="30">{[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select>
            </label>
            <label>Capacity<input type="number" min={1} name="capacity_guests" required /></label>
            <button className="btn secondary">Add slots</button>
          </div>
        </form>
      </section>

      <section className="card stack">
        <h2>Blocked dates & special hours</h2>
        <table>
          <thead><tr><th>Date</th><th>Type</th><th>Reason</th><th></th></tr></thead>
          <tbody>{exceptions.map((e) => (
            <tr key={e.id}><td>{e.exception_date}</td>
              <td>{e.is_closed ? 'Closed' : `${e.start_time?.slice(0, 5)}–${e.end_time?.slice(0, 5)}, every ${e.slot_interval_minutes} min, ${e.capacity_guests} guests`}</td>
              <td>{e.reason}</td>
              <td><form action={deleteException}>{hidden}<input type="hidden" name="id" value={e.id} /><button className="btn danger">Remove</button></form></td></tr>
          ))}</tbody>
        </table>
        <form action={addException} className="row">{hidden}
          <label>Date<input type="date" name="exception_date" required /></label>
          <label style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="is_closed" defaultChecked /> Closed all day</label>
          <label>From<input type="time" name="start_time" /></label>
          <label>Until<input type="time" name="end_time" /></label>
          <label>Every<select name="slot_interval_minutes" defaultValue="30">{[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select></label>
          <label>Capacity<input type="number" min={1} name="capacity_guests" /></label>
          <label>Reason<input name="reason" /></label>
          <button className="btn secondary">Add</button>
        </form>
      </section>
    </div>
  );
}

function DayChecks() {
  return (
    <div className="row">{DAYS.map((d, i) => <label key={d} style={{ flexDirection: 'row', alignItems: 'center' }}><input type="checkbox" name="day_of_week" value={i} defaultChecked />{d}</label>)}</div>
  );
}
