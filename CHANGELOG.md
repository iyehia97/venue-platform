# Changelog

## [Unreleased]

### Added
- Web dashboards (Next.js 16): merchant area and super admin area, server actions over RLS-protected Supabase calls.
- Browser E2E (`scripts/e2e-web.mjs`) and hosted smoke test (`scripts/smoke-hosted.mjs`).

### Fixed
- Demo users inserted by SQL could not sign in on hosted Supabase (NULL token columns).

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
