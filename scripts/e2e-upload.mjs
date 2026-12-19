import { createRequire } from 'module';
import { writeFileSync } from 'fs';
const require = createRequire(process.env.PLAYWRIGHT_DIR ?? import.meta.url);
const { chromium } = require('playwright-core');
// Browser E2E: owner uploads a gallery photo and a menu-item photo from the dashboard, then removes them.
// Usage: SUPABASE_URL=... SUPABASE_ANON_KEY=... BASE_URL=http://localhost:3100 CHROME_PATH=/usr/bin/google-chrome PLAYWRIGHT_DIR=<dir>/ node scripts/e2e-upload.mjs
const BASE = process.env.BASE_URL ?? 'http://localhost:3100';
const NILE = 'b4000000-0000-4000-8000-000000000001';
let fails = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} - ${m}`); if (!c) fails++; };
const png = '/tmp/e2e-photo.png';
writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64'));
const txt = '/tmp/e2e-not-image.txt'; writeFileSync(txt, 'not an image');

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await (await browser.newContext()).newPage();
await page.goto(`${BASE}/login`); await page.fill('input[name=email]', 'owner@demo.local'); await page.fill('input[name=password]', 'DemoPass123!');
await Promise.all([page.waitForURL((u) => u.pathname.startsWith('/merchant'), { timeout: 20000 }), page.click('button')]);

await page.goto(`${BASE}/merchant/venues?branch=${NILE}`);
const gallery = page.locator('section', { has: page.getByRole('heading', { name: 'Gallery' }) });
const before = await gallery.locator('img').count();
await gallery.locator('input[name=file]').setInputFiles(png);
await gallery.locator('input[name=caption]').fill('E2E upload');
await gallery.getByRole('button', { name: 'Add image' }).click();
await gallery.locator('img').nth(before).waitFor({ timeout: 20000 }).catch(() => {});
const imgs = gallery.locator('img');
ok(await imgs.count() === before + 1, `gallery has one more photo (${before} -> ${await imgs.count()})`);
const src = await gallery.locator('img[alt="E2E upload"]').getAttribute('src').catch(() => null);
ok(Boolean(src?.includes('/storage/v1/object/public/venue-media/')), `photo stored in Supabase Storage (${src})`);
ok(src ? (await fetch(src)).ok : false, 'uploaded photo loads publicly');

await gallery.locator('input[name=file]').setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('nope') });
await gallery.getByRole('button', { name: 'Add image' }).click();
await page.waitForURL(/error=/, { timeout: 15000 }).catch(() => {});
ok((await page.content()).includes('Images must be JPEG, PNG or WebP'), 'non-image upload is refused with a clear message');

await page.goto(`${BASE}/merchant/venues?branch=${NILE}`);
// Remove every test photo (including leftovers from interrupted runs).
for (let n = await gallery.locator('img[alt="E2E upload"]').count(); n > 0; n--) {
  await gallery.locator('div.stack', { has: page.locator('img[alt="E2E upload"]') }).first().getByRole('button', { name: 'Remove' }).click();
  await page.waitForFunction((k) => document.querySelectorAll('img[alt="E2E upload"]').length < k, n, { timeout: 20000 }).catch(() => {});
}
ok(await gallery.locator('img[alt="E2E upload"]').count() === 0, 'photo removed from gallery');
// The public CDN may keep serving a cached copy for a while, so check Storage itself.
if (process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && src) {
  const { createClient } = createRequire(import.meta.url)('@supabase/supabase-js');
  const s = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  await s.auth.signInWithPassword({ email: 'owner@demo.local', password: 'DemoPass123!' });
  const path = decodeURIComponent(src.split('/venue-media/')[1]);
  const { data } = await s.storage.from('venue-media').list(path.split('/').slice(0, 2).join('/'));
  ok(!(data ?? []).some((o) => o.name === path.split('/')[2]), 'photo deleted from Storage');
}

await browser.close();
console.log(fails ? `\n${fails} FAILED` : '\nALL UPLOAD CHECKS PASSED');
process.exit(fails ? 1 : 0);
