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

## In progress
- [ ] Apply setup SQL on the Supabase project and test the app against it (waiting for owner to run the SQL)

## Pending
- [ ] Web dashboards (Next.js): merchant area
- [ ] Web dashboards: admin area
- [ ] Privacy policy and support URLs/email (placeholders in Profile)
- [ ] Push notification registration in the app
- [ ] Generate Supabase types and replace hand-written types
- [ ] pg_cron schedules for expiry/reminders/popularity on the real project
- [ ] Push notification delivery worker
- [ ] E2E tests (Maestro/Detox for mobile, Playwright for web)
- [ ] Owner approval of proposed business rules (DECISIONS.md B1–B14)
- [ ] Brand name and logo
