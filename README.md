# Venue Platform

Venue discovery and table-reservation platform: a customer mobile app, a
merchant dashboard and a super-admin dashboard on one Supabase backend.

> Working name. The product/brand name is still to be decided (see DECISIONS.md).

## Repository layout

```
apps/
  mobile/          Customer app — React Native, Expo, Expo Router, TypeScript
  web/             Merchant + Super Admin dashboards — Next.js (App Router), TypeScript
packages/
  shared/          Business rules, i18n (en/ar), design tokens, validation, types
supabase/
  migrations/      SQL migrations (schema, RLS, reservation engine, storage)
  seeds/           Local/demo data (demo users + 6 sample venues)
  tests/           Database tests (run on plain PostgreSQL, no Docker needed)
scripts/           Developer scripts
```

## Status

See [TASKS.md](TASKS.md) for what is done, in progress and pending, and
[DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md) for phases.

## Prerequisites

- Node.js 20+ and pnpm 10 (`corepack enable`)
- PostgreSQL 15+ binaries for `pnpm test:db` (or the Supabase CLI + Docker for a full local stack)
- A Supabase project (cloud or local) for running the apps against real data

## Getting started

```bash
pnpm install
cp .env.example .env            # fill in Supabase URL + anon key
pnpm test                       # unit tests (shared package)
pnpm test:db                    # migrations + seeds + 90+ DB assertions + concurrency test
pnpm typecheck
```

### Local Supabase (optional, needs Docker)

```bash
supabase start                  # applies supabase/migrations and seeds
supabase status                 # prints the local URL and anon key for .env
```

### Hosted Supabase (development project, quickest)

1. Open the project's SQL Editor and run `supabase/hosted/dev_setup.sql`
   (regenerate with `scripts/build-hosted-setup.sh`). It creates the schema,
   security, demo accounts and sample venues in one transaction.
2. Optional: enable the `pg_cron` extension and run `supabase/hosted/cron_jobs.sql`.
3. Put the Project URL and publishable (anon) key in `apps/mobile/.env`.

### Hosted Supabase (CLI)

```bash
supabase link --project-ref <ref>
supabase db push                # apply migrations
# Demo seeds are for local/dev only. Never run seeds/01_demo_users.sql in production.
```

### Run the apps

```bash
pnpm --filter mobile start      # Expo (scan QR with Expo Go, or press i / a)
pnpm --filter web dev           # dashboards at http://localhost:3000 (needs apps/web/.env.local)
```

### End-to-end checks against a hosted dev project

```bash
SUPABASE_URL=... SUPABASE_ANON_KEY=... node scripts/smoke-hosted.mjs   # DB lifecycle via the public API
# dashboards in a real browser (needs playwright-core + Chrome, and the web app running)
SUPABASE_URL=... SUPABASE_ANON_KEY=... PLAYWRIGHT_DIR=/path/with/playwright-core/ node scripts/e2e-web.mjs
# same variables; every dashboard page in Arabic (SHOTS=<dir> saves screenshots)
node scripts/e2e-web-arabic.mjs
```

## Demo accounts (local only)

| Email | Role |
|---|---|
| admin@demo.local | Super admin |
| owner@demo.local | Owner, Nile Hospitality Group (3 venues) |
| staff@demo.local | Staff, assigned to Nile Ember only |
| owner2@demo.local | Owner, Night Owl Entertainment (3 venues) |
| customer@demo.local | Customer |

Password for all: `DemoPass123!` (local seed only).

## Documentation

- [PROJECT_REQUIREMENTS.md](PROJECT_REQUIREMENTS.md)
- [BUSINESS_RULES.md](BUSINESS_RULES.md)
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md)
- [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md)
- [TEST_CASES.md](TEST_CASES.md)
- [DECISIONS.md](DECISIONS.md)
- [TASKS.md](TASKS.md)
- [CHANGELOG.md](CHANGELOG.md)
