import { createRequire } from 'module';
import { mkdirSync, readFileSync } from 'fs';
const require = createRequire(process.env.PLAYWRIGHT_DIR ?? import.meta.url);
const { chromium } = require('playwright-core');
const { createClient } = createRequire(import.meta.url)('@supabase/supabase-js');
// Browser E2E for the Arabic dashboards against a DEVELOPMENT project seeded with dev_setup.sql.
// Usage: same variables as e2e-web.mjs. Set SHOTS=<dir> to also save a screenshot of every page.
const BASE = process.env.BASE_URL ?? 'http://localhost:3100';
const NILE = 'b4000000-0000-4000-8000-000000000001';
const SHOTS = process.env.SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} - ${m}`); if (!c) fails++; };

// Every English dashboard string: none of them may appear on an Arabic page (the brand name and "English" button may).
const source = readFileSync(new URL('../packages/shared/src/i18n/dashboard/en.ts', import.meta.url), 'utf8');
const english = [...source.matchAll(/: (?:'([^']+)'|"([^"]+)")/g)].map((m) => m[1] ?? m[2])
  .filter((s) => !s.includes('{{') && !['Venue', 'English'].includes(s));

const cust = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
await cust.auth.signInWithPassword({ email: process.env.CUSTOMER_EMAIL ?? 'customer@demo.local', password: 'DemoPass123!' });
const date = new Date(Date.now() + 5 * 864e5).toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' });
const { data: slots } = await cust.rpc('get_available_slots', { p_branch_id: NILE, p_date: date, p_party_size: 2 });
const { data: r, error } = await cust.rpc('create_reservation', { p_branch_id: NILE, p_date: date, p_time: slots.find((s) => s.is_available).slot_time,
  p_party_size: 2, p_contact_name: 'سلمى أحمد', p_contact_phone: '+201000000005', p_idempotency_key: `web-ar-${Date.now()}`, p_policy_acknowledged: true });
ok(!error, `customer request ${r?.reference ?? error?.message}`);

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const newPage = async (locale) => (await browser.newContext({ locale, viewport: { width: 1360, height: 900 }, deviceScaleFactor: SHOTS ? 2 : 1 })).newPage();
const submitLogin = async (page, email, password = 'DemoPass123!') => { await page.fill('input[name=email]', email); await page.fill('input[name=password]', password); await page.locator('form').first().locator('button').click(); };
const isRtl = (page) => page.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar');

async function check(page, path, name) {
  const resp = await page.goto(BASE + path);
  const texts = await page.evaluate(() => {
    const out = [document.title];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) if (!walk.currentNode.parentElement.closest('script,style')) out.push(walk.currentNode.textContent.trim());
    for (const el of document.querySelectorAll('[placeholder],[aria-label]')) out.push(el.getAttribute('placeholder') ?? '', el.getAttribute('aria-label') ?? '');
    return out;
  });
  const left = [...new Set(texts.filter((t) => english.includes(t)))];
  ok(resp.status() === 200 && (await isRtl(page)) && left.length === 0, `${name}: RTL and no English labels${left.length ? ` (found: ${left.join(' | ')})` : ''}`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

// Language choice
const owner = await newPage('en-US');
await owner.goto(`${BASE}/login`);
ok(await owner.evaluate(() => document.documentElement.dir) === 'ltr', 'English browser starts in English');
await owner.getByRole('button', { name: 'العربية' }).click();
await owner.getByRole('heading', { name: 'لوحة تحكم Venue' }).waitFor();
ok(await isRtl(owner), 'switching on the login page turns the page Arabic and RTL');
await submitLogin(owner, 'owner@demo.local', 'wrong-password');
await owner.getByText('البريد أو كلمة المرور غير صحيحة.').waitFor({ timeout: 10000 }).catch(() => {});
ok(await owner.getByText('البريد أو كلمة المرور غير صحيحة.').isVisible(), 'login error is in Arabic');
const arabicBrowser = await newPage('ar-EG');
await check(arabicBrowser, '/login', 'login');

// Merchant pages
await submitLogin(owner, 'owner@demo.local');
await owner.waitForURL((u) => u.pathname === '/merchant', { timeout: 20000 });
for (const [path, name] of [['/merchant', 'merchant-overview'], [`/merchant/reservations`, 'merchant-reservations'], ['/merchant/reservations?view=calendar', 'merchant-calendar'],
  [`/merchant/reservations/${r.id}`, 'merchant-reservation'], [`/merchant/venues?branch=${NILE}`, 'merchant-venues'], [`/merchant/availability?branch=${NILE}`, 'merchant-availability'],
  [`/merchant/menu?branch=${NILE}`, 'merchant-menu'], ['/merchant/check-in', 'merchant-check-in'], ['/merchant/team', 'merchant-team'], ['/merchant/reports', 'merchant-reports'], ['/merchant/apply', 'merchant-apply']]) await check(owner, path, name);

// The lifecycle works from the Arabic pages
await owner.goto(`${BASE}/merchant/reservations/${r.id}`);
await owner.getByRole('button', { name: 'موافقة', exact: true }).click();
await owner.locator('h1 .badge', { hasText: 'مؤكد' }).waitFor({ timeout: 10000 }).catch(() => {});
ok(await owner.locator('h1 .badge', { hasText: 'مؤكد' }).isVisible(), 'owner approves from the Arabic page');
await owner.goto(`${BASE}/merchant/reservations/${r.id}?error=slot_full`);
ok(await owner.getByText('الميعاد ده محجوز بالكامل').first().isVisible(), 'server errors are shown in Arabic');
await owner.goto(`${BASE}/merchant/reservations/${r.id}`);
await owner.getByLabel('سبب الإلغاء').fill('تنظيف بعد الاختبار');
await owner.getByRole('button', { name: 'إلغاء الحجز' }).click();
await owner.locator('h1 .badge', { hasText: 'ملغي' }).waitFor({ timeout: 10000 }).catch(() => {});
ok(await owner.locator('h1 .badge', { hasText: 'ملغي' }).isVisible(), 'owner cancels with an Arabic reason');

// Back to English on the same page
await owner.getByRole('button', { name: 'English' }).click();
await owner.locator('h1 .badge', { hasText: 'Cancelled' }).waitFor({ timeout: 10000 }).catch(() => {});
ok(owner.url().includes(r.id) && await owner.evaluate(() => document.documentElement.dir) === 'ltr', 'switching back to English stays on the same page');

// Admin pages
await submitLogin(arabicBrowser, 'admin@demo.local');
await arabicBrowser.waitForURL((u) => u.pathname === '/admin', { timeout: 20000 });
for (const p of ['', 'merchants', 'venues', 'customers', 'reservations', 'reviews', 'settings', 'audit']) await check(arabicBrowser, `/admin${p && `/${p}`}`, `admin-${p || 'overview'}`);

await browser.close();
console.log(fails ? `${fails} FAILED` : 'ALL ARABIC WEB E2E CHECKS PASSED');
process.exit(fails ? 1 : 0);
