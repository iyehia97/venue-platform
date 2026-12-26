// E2E for the entry QR: the customer app shows it only after approval, the merchant
// dashboard scans it with a (fake) camera and checks the guest in, then it disappears.
// Runs against a hosted DEVELOPMENT project seeded with dev_setup.sql. It books one table
// for today and leaves it checked in and completed.
// Usage: SUPABASE_URL=... SUPABASE_ANON_KEY=... WEB_URL=http://localhost:3100 APP_URL=http://localhost:3200 \
//        [CUSTOMER_EMAIL=...] [CHROME_PATH=...] [SHOTS=dir] node scripts/e2e-entry-pass.mjs
// The customer gets real notifications: set CUSTOMER_EMAIL when someone is using the demo customer.
// APP_URL serves `expo export --platform web`; needs playwright and ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const { chromium } = createRequire(import.meta.url)('playwright');
const { SUPABASE_URL: URL_, SUPABASE_ANON_KEY: KEY, WEB_URL = 'http://localhost:3100', APP_URL = 'http://localhost:3200', CHROME_PATH } = process.env;
const SHOTS = process.env.SHOTS ?? mkdtempSync(join(tmpdir(), 'entry-pass-'));
mkdirSync(SHOTS, { recursive: true });
const PASS = 'DemoPass123!';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} - ${m}`); if (!c) fails++; };
const must = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

async function signIn(email) {
  const client = createClient(URL_, KEY, { auth: { persistSession: false } });
  const { session } = must(await client.auth.signInWithPassword({ email, password: PASS }));
  return { client, session };
}

const [customer, owner] = await Promise.all([signIn(process.env.CUSTOMER_EMAIL ?? 'customer@demo.local'), signIn('owner@demo.local')]);
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const members = must(await owner.client.from('merchant_users').select('merchant_id').eq('user_id', owner.session.user.id));
const branches = must(await owner.client.from('branches').select('id, name').in('merchant_id', members.map((m) => m.merchant_id)));
let booking;
for (const b of branches) {
  const slots = (await customer.client.rpc('get_available_slots', { p_branch_id: b.id, p_date: today, p_party_size: 2 })).data ?? [];
  const slot = slots.find((s) => s.is_available);
  if (slot) { booking = { branch: b, slot }; break; }
}
if (!booking) throw new Error('No free slot left today at the demo owner\'s venues; run earlier in the day.');
const r = must(await customer.client.rpc('create_reservation', {
  p_branch_id: booking.branch.id, p_date: today, p_time: booking.slot.slot_time, p_party_size: 2, p_contact_name: 'Entry QR test',
  p_contact_phone: '+201000000005', p_idempotency_key: `entry-pass-${Date.now()}`, p_policy_acknowledged: true,
}));
console.log(`${r.reference} at ${booking.branch.name}, ${today} ${booking.slot.slot_time}`);

const launch = (args = []) => chromium.launch({ executablePath: CHROME_PATH, args });
const browser = await launch();

async function app(locale, colorScheme) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme });
  await ctx.addInitScript(([key, session, loc]) => {
    localStorage.setItem(key, session); localStorage.setItem('app.locale', loc);
  }, [`sb-${new URL(URL_).hostname.split('.')[0]}-auth-token`, JSON.stringify(customer.session), locale]);
  const page = await ctx.newPage();
  await page.goto(`${APP_URL}/reservation/${r.id}`);
  await page.getByText(r.reference).first().waitFor({ timeout: 15000 });
  return page;
}
const pass = (page) => page.getByRole('img', { name: new RegExp(r.reference) });

const en = await app('en', 'light');
ok(await pass(en).count() === 0, 'app: no QR while the request is pending');
must(await owner.client.rpc('approve_reservation', { p_reservation_id: r.id }));
await en.reload();
await pass(en).waitFor({ timeout: 15000 });
ok(true, 'app: QR appears after approval');
await en.waitForTimeout(1500);
await en.screenshot({ path: join(SHOTS, 'app-en.png') });
const ar = await app('ar', 'dark');
await pass(ar).waitFor({ timeout: 15000 });
await ar.waitForTimeout(1500);
await ar.screenshot({ path: join(SHOTS, 'app-ar-dark.png') });

// The camera "sees" the real app screens: first the dark Arabic one.
const video = join(SHOTS, 'camera.y4m');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', join(SHOTS, 'app-ar-dark.png'), '-t', '1', '-r', '10',
  '-vf', 'scale=-2:720,pad=1280:720:(ow-iw)/2:0:gray,format=yuv420p', video]);
const cam = await launch(['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${video}`]);

async function dashboard(email) {
  const page = await (await cam.newContext({ viewport: { width: 900, height: 900 }, locale: 'en-GB', permissions: ['camera'] })).newPage();
  await page.goto(`${WEB_URL}/login`);
  await page.fill('input[name=email]', email);
  await page.fill('input[name=password]', PASS);
  await Promise.all([page.waitForURL((u) => /^\/(merchant|admin)/.test(u.pathname)), page.click('button')]);
  await page.goto(`${WEB_URL}/merchant/check-in`);
  return page;
}

const other = await dashboard('owner2@demo.local');
await other.getByRole('button', { name: 'Scan with camera' }).click();
await other.getByText(`No reservation ${r.reference} at your venues.`).waitFor({ timeout: 20000 });
ok(true, "dashboard: another merchant cannot open the guest's code");
await other.fill('input[name=code]', 'hello');
await other.getByRole('button', { name: 'Find reservation' }).click();
await other.getByText('This is not a reservation code.').waitFor();
ok(true, 'dashboard: unknown text is refused');

const door = await dashboard('staff@demo.local');
await door.getByRole('button', { name: 'Scan with camera' }).click();
await door.waitForTimeout(250);
await door.waitForURL((u) => u.pathname === `/merchant/reservations/${r.id}`, { timeout: 20000 });
ok(true, 'dashboard: camera scan opens the reservation (staff account)');
await door.screenshot({ path: join(SHOTS, 'dashboard-scanned.png') });
await door.getByRole('button', { name: 'Check in' }).click();
await door.locator('.badge', { hasText: 'Checked in' }).first().waitFor();
ok(true, 'dashboard: guest is checked in');

await en.reload();
await en.getByText(r.reference).first().waitFor();
await en.waitForTimeout(1000);
ok(await pass(en).count() === 0, 'app: QR is gone after check-in');
must(await owner.client.rpc('complete_reservation', { p_reservation_id: r.id }));
await Promise.all([browser.close(), cam.close()]);
console.log(fails ? `${fails} FAILED` : `ALL ENTRY PASS CHECKS PASSED (screenshots in ${SHOTS})`);
process.exit(fails ? 1 : 0);
