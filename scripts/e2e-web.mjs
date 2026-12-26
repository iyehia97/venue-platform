import { createRequire } from 'module';
const require = createRequire(process.env.PLAYWRIGHT_DIR ?? import.meta.url);
const { chromium } = require('playwright-core');
const { createClient } = createRequire(import.meta.url)('@supabase/supabase-js');
// Browser E2E for the dashboards against a hosted DEVELOPMENT project seeded with dev_setup.sql.
// Usage: SUPABASE_URL=... SUPABASE_ANON_KEY=... BASE_URL=http://localhost:3100 CHROME_PATH=/usr/bin/google-chrome \
//        PLAYWRIGHT_DIR=<dir with playwright-core installed>/ node scripts/e2e-web.mjs
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_ANON_KEY, BASE = process.env.BASE_URL ?? 'http://localhost:3100';
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} - ${m}`); if (!c) fails++; };

// customer creates a pending request
const cust = createClient(URL_, KEY, { auth: { persistSession: false } });
await cust.auth.signInWithPassword({ email: process.env.CUSTOMER_EMAIL ?? 'customer@demo.local', password: 'DemoPass123!' });
const date = new Date(Date.now() + 6 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const { data: slots } = await cust.rpc('get_available_slots', { p_branch_id: 'b4000000-0000-4000-8000-000000000001', p_date: date, p_party_size: 3 });
const { data: r, error } = await cust.rpc('create_reservation', { p_branch_id: 'b4000000-0000-4000-8000-000000000001', p_date: date,
  p_time: slots.find((s) => s.is_available).slot_time, p_party_size: 3, p_contact_name: 'Web E2E', p_contact_phone: '+201000000005',
  p_idempotency_key: 'web-e2e-' + Date.now(), p_policy_acknowledged: true });
ok(!error, `customer request ${r?.reference ?? error?.message}`);

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function login(email) {
  const ctx = await browser.newContext(); const page = await ctx.newPage();
  await page.goto(`${BASE}/login`); await page.fill('input[name=email]', email); await page.fill('input[name=password]', 'DemoPass123!');
  await Promise.all([page.waitForURL((u) => u.pathname.startsWith('/merchant') || u.pathname.startsWith('/admin'), { timeout: 20000 }), page.click('button')]);
  return page;
}

const owner = await login('owner@demo.local');
ok(owner.url().endsWith('/merchant'), `owner lands on merchant overview (${owner.url()})`);
ok(await owner.getByText('Pending requests').first().isVisible(), 'overview shows stats');
await owner.goto(`${BASE}/merchant/reservations/${r.id}`);
ok(await owner.getByText(r.reference).first().isVisible(), 'reservation detail opens');
await Promise.all([owner.waitForLoadState('networkidle'), owner.getByRole('button', { name: 'Approve' }).click()]);
await owner.waitForTimeout(1500);
ok(await owner.locator('.badge', { hasText: 'Approved' }).first().isVisible(), 'owner approves from dashboard');
await owner.fill('input[name=reason][placeholder*="Venue closed"]', 'E2E cleanup');
await owner.getByRole('button', { name: 'Cancel reservation' }).click();
await owner.locator('.badge', { hasText: 'Cancelled' }).first().waitFor({ timeout: 10000 }).catch(() => {});
ok(await owner.locator('.badge', { hasText: 'Cancelled' }).first().isVisible(), 'owner cancels with reason');
for (const path of ['/merchant/reservations?view=calendar', '/merchant/availability', '/merchant/venues', '/merchant/menu', '/merchant/team', '/merchant/reports']) {
  const resp = await owner.goto(BASE + path); ok(resp.status() === 200 && !(await owner.content()).includes('Application error'), `owner page ${path}`);
}

const staff = await login('staff@demo.local');
await staff.goto(`${BASE}/merchant/reservations`);
const branches = await staff.locator('select[name=branch] option').allTextContents();
ok(branches.filter((b) => b !== 'All venues').length === 1 && branches.includes('Nile Ember - Zamalek'), `staff sees only assigned venue (${branches.join(', ')})`);
ok(!(await staff.content()).includes('href="/merchant/team"'), 'staff has no team link');

const owner2 = await login('owner2@demo.local');
await owner2.goto(`${BASE}/merchant/reservations/${r.id}`);
ok((await owner2.content()).includes('404') || (await owner2.title()).includes('404') || !(await owner2.content()).includes(r.reference), 'other merchant cannot open reservation');

const admin = await login('admin@demo.local');
ok(admin.url().endsWith('/admin'), 'admin lands on admin overview');
for (const path of ['/admin/merchants', '/admin/venues', '/admin/customers', '/admin/reservations', '/admin/reviews', '/admin/settings', '/admin/audit']) {
  const resp = await admin.goto(BASE + path); ok(resp.status() === 200 && !(await admin.content()).includes('Application error'), `admin page ${path}`);
}
ok((await admin.content()).includes('reservation.approved'), 'audit log shows the approval');
const cust2 = await login('customer@demo.local');
await cust2.goto(`${BASE}/admin`);
ok(!cust2.url().includes('/admin'), 'customer is redirected away from admin');
await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL WEB E2E CHECKS PASSED');
process.exit(fails ? 1 : 0);
