# Tasks

## Done
- [x] Inspect repository (empty) and initialize monorepo
- [x] Database schema, RLS, reservation engine, storage policies
- [x] Seeds: demo users + 6 venues across 5 categories
- [x] Database tests (93 assertions) + concurrency test
- [x] Shared package: rules, i18n en/ar, tokens, validation, formatting (33 tests)
- [x] Documentation set

- [x] Customer app (Expo SDK 58) screens: onboarding, auth (sign in/up, reset, verify), home, explore (search, filters, sort, list/map), venue details (gallery, about, menu, reviews, policies), booking flow, my reservations, reservation details (cancel, modify, review), favorites, notifications, profile, profile edit; typecheck + lint clean
- [x] One-file SQL setup for a hosted development project

- [x] Hosted Supabase dev project set up; reservation lifecycle smoke test passes (scripts/smoke-hosted.mjs, 10 checks)
- [x] Merchant dashboard: overview, reservations (list + week calendar, search/filters, approve/reject/cancel with reason, check-in, complete, no-show, modification decisions, history), venues (details, facilities, gallery, create), availability (policy, opening hours, slots, blocked dates/special hours), menus, team, reports with formulas, merchant application
- [x] Admin dashboard: overview, merchant approval/suspension, venues (suspend/feature), users (suspend), reservations monitor, reviews/reports moderation, categories, platform settings, audit log
- [x] Browser E2E of dashboards against the hosted project (scripts/e2e-web.mjs, 25 checks)
- [x] Mobile app Android bundle builds (expo export)
- [x] Entry QR on approved reservations and the dashboard scan page; `scripts/e2e-entry-pass.mjs`
- [x] Arabic UI (RTL) for the merchant and admin dashboards, with a language switch; `scripts/e2e-web-arabic.mjs`

## In progress
- [ ] Run the mobile app on a device (Expo Go) and fix UI issues

## Pending
- [x] Photo upload to Supabase Storage from the dashboard (gallery, cover, menu items; JPEG/PNG/WebP up to 5 MB; Storage RLS checks branch management rights). Browser E2E: `scripts/e2e-upload.mjs`
- [x] Review reporting from the mobile app (reason picker; duplicate reports blocked; reports land in the admin moderation queue)
- [ ] Privacy policy and support URLs/email (placeholders in Profile)
- [ ] Push notification registration in the app
- [ ] Generate Supabase types and replace hand-written types
- [ ] pg_cron schedules for expiry/reminders/popularity on the real project
- [ ] Push notification delivery worker
- [ ] E2E tests (Maestro/Detox for mobile, Playwright for web)
- [ ] Owner approval of proposed business rules (DECISIONS.md B1–B14)
- [ ] Brand name and logo
