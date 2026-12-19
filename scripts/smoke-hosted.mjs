// End-to-end smoke test against a hosted DEVELOPMENT project seeded with dev_setup.sql.
// Usage: SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/smoke-hosted.mjs
// Creates one reservation as the demo customer, approves it as the demo staff, then cancels it.
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_ANON_KEY;
if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_ANON_KEY');
const PASS = 'DemoPass123!';
const NILE = 'b4000000-0000-4000-8000-000000000001';
const client = () => createClient(url, key, { auth: { persistSession: false } });
let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? 'ok  ' : 'FAIL'} - ${msg}`); if (!cond) failures++; };

const anon = client();
const { data: venues, error: e1 } = await anon.rpc('search_venues', {});
ok(!e1 && venues?.length === 6, `anon sees 6 public venues (${venues?.length ?? e1?.message})`);
const { error: e2 } = await anon.from('reservations').select('id').limit(1);
ok(Boolean(e2), 'anon cannot read reservations');

const cairoDate = (offset) => new Date(Date.now() + offset * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
let date = cairoDate(5);
const { data: slots } = await anon.rpc('get_available_slots', { p_branch_id: NILE, p_date: date, p_party_size: 2 });
const slot = slots?.find((s) => s.is_available);
ok(Boolean(slot), `available slot on ${date}: ${slot?.slot_time}`);

const customer = client();
const { error: le } = await customer.auth.signInWithPassword({ email: 'customer@demo.local', password: PASS });
ok(!le, `customer signs in${le ? ': ' + le.message : ''}`);
const key2 = `smoke-${Date.now()}`;
const { data: r, error: ce } = await customer.rpc('create_reservation', {
  p_branch_id: NILE, p_date: date, p_time: slot?.slot_time, p_party_size: 2, p_contact_name: 'Smoke Test',
  p_contact_phone: '+201000000005', p_idempotency_key: key2, p_policy_acknowledged: true,
});
ok(!ce && r?.status === 'pending', `reservation created as pending (${r?.reference ?? ce?.message})`);
const { data: again } = await customer.rpc('create_reservation', {
  p_branch_id: NILE, p_date: date, p_time: slot?.slot_time, p_party_size: 2, p_contact_name: 'Smoke Test',
  p_contact_phone: '+201000000005', p_idempotency_key: key2, p_policy_acknowledged: true,
});
ok(Boolean(r?.id) && again?.id === r?.id, 'retry with same key returns same reservation');

const other = client();
await other.auth.signInWithPassword({ email: 'owner2@demo.local', password: PASS });
const { error: xe } = await other.rpc('approve_reservation', { p_reservation_id: r?.id });
ok(xe?.message === 'reservation_not_found', 'other merchant cannot approve');

const staff = client();
await staff.auth.signInWithPassword({ email: 'staff@demo.local', password: PASS });
const { data: ap, error: ae } = await staff.rpc('approve_reservation', { p_reservation_id: r?.id });
ok(!ae && ap?.status === 'approved', `staff approves${ae ? ': ' + ae.message : ''}`);

const { data: notes } = await customer.from('notifications').select('type').eq('data->>reservation_id', r?.id);
ok(notes?.some((n) => n.type === 'reservation_approved'), 'customer got approval notification');

const { data: cx, error: cxe } = await customer.rpc('cancel_reservation', { p_reservation_id: r?.id, p_reason: 'smoke test cleanup' });
ok(!cxe && cx?.status === 'cancelled', 'customer cancels (cleanup)');

// --- Storage: only managers of a branch can upload its media -----------------
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');
const owner = client();
await owner.auth.signInWithPassword({ email: 'owner@demo.local', password: PASS });
const { data: nile } = await owner.from('branches').select('merchant_id').eq('id', NILE).single();
const objPath = `${nile?.merchant_id}/${NILE}/smoke-${Date.now()}.png`;
const up = (c) => c.storage.from('venue-media').upload(objPath, png, { contentType: 'image/png' });
ok(Boolean((await up(staff)).error), 'staff cannot upload venue photos');
ok(Boolean((await up(other)).error), 'other merchant cannot upload to this venue');
ok(Boolean((await up(customer)).error), 'customer cannot upload venue photos');
const { error: oe } = await up(owner);
ok(!oe, `owner uploads a venue photo${oe ? ': ' + oe.message : ''}`);
const pub = await fetch(owner.storage.from('venue-media').getPublicUrl(objPath).data.publicUrl);
ok(pub.ok && pub.headers.get('content-type')?.startsWith('image/'), `uploaded photo is publicly readable (${pub.status})`);
const { data: rm } = await owner.storage.from('venue-media').remove([objPath]);
ok(rm?.length === 1, 'owner removes the photo (cleanup)');

console.log(failures ? `\n${failures} FAILED` : '\nALL SMOKE CHECKS PASSED');
process.exit(failures ? 1 : 0);
