# Changelog

## [Unreleased]

### Changed
- Arabic venue content: optional `*_ar` columns on branches/brands (migration `20261226000001`), merchant venue form fields for them, sample Arabic data for the demo venues, and the app shows them in Arabic. Existing dev projects: run `supabase/hosted/upgrade_2026-12-26_arabic_venue_content.sql`.
- Arabic UI now uses Western digits everywhere (no more mixed ٨٥٠ / 4.5), text aligns to the UI's start edge even for English content, and the Home featured card is smaller.
- Customer app polish: tab bar labels no longer clip (shorter English tab names, opaque bar on Android), venue tabs no longer truncate, booking time slots fill the row, category names fit on Home, favorite heart is no longer a button nested inside the card button, and venue pages show a live "Open until … / Opens at …" badge in the venue's timezone (`openStatus` in shared, with tests).
- Customer app redesign (v2): new modern palette (warm off-white / near-black with an ember accent) replacing navy/gold in the app, full dark mode, Plus Jakarta Sans + IBM Plex Sans Arabic fonts, floating blur tab bar, immersive photo cards, new venue details layout (photo hero, stats, quick actions, segmented tabs, sticky reserve bar), step-style booking screen (day cards, guest stepper, time grid), ticket-style reservation details, grouped settings profile, dark onboarding. Web dashboards keep the shared navy/gold tokens.

### Added
- Entry code: approved reservations show a QR in the customer app; the merchant dashboard has a "Scan entry code" page (camera, USB scanner or typing) that opens the reservation for check-in. New dependencies: `qr` (app and web), `react-native-svg` (app). No database change.
- Arabic for the merchant and super admin dashboards: full RTL layout, a language switch on the login page and in the sidebar, Arabic dates, statuses and error messages. First visit follows the browser language; the choice is saved in a cookie. English stays available.
- `scripts/e2e-web-arabic.mjs`: visits every dashboard page in Arabic and fails if an English label is left.
- Web dashboards (Next.js 16): merchant area and super admin area, server actions over RLS-protected Supabase calls.
- Browser E2E (`scripts/e2e-web.mjs`) and hosted smoke test (`scripts/smoke-hosted.mjs`).
- Merchant dashboard photo upload to Supabase Storage (venue gallery, cover photo, menu item photos); removed images are deleted from Storage too.
- Mobile: report a review (reason + optional details) from the venue screen.
- Hosted smoke test now checks Storage permissions (owner can upload; staff, other merchants and customers cannot).

### Fixed
- Dashboards on phones: wide tables scroll inside the page instead of stretching it, and the calendar stacks by day.
- Venues with an Arabic-only name get a readable slug (`venue-xxxx`).
- Demo users inserted by SQL could not sign in on hosted Supabase (NULL token columns).
- Storage buckets and policies were silently skipped on hosted Supabase (`information_schema.schemata` hides schemas the role does not own); now detected via `pg_namespace`. Existing dev projects: run `supabase/hosted/storage_setup.sql`.

### Added (earlier)
- Monorepo structure (pnpm workspaces).
- Database schema (29 tables), RLS on every table, reservation engine functions,
  storage buckets/policies, platform settings.
- Seeds: 5 demo accounts and 6 sample venues across all 5 categories, with menus,
  hours, policies, availability and flagged sample reviews.
- Database test suite (93 assertions) and concurrent-approval test.
- `packages/shared`: reservation status rules, Arabic/English dictionaries,
  design tokens with contrast tests, formatting and validation (33 unit tests).
- Project documentation set.
- Customer mobile app (Expo SDK 58, Expo Router): all MVP customer screens wired to Supabase, Arabic/English with RTL, light/dark theme, skeletons, empty and error states.
- `supabase/hosted/dev_setup.sql` single-file setup for a hosted development project, and optional `cron_jobs.sql`.
