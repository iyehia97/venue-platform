# Decisions

## Technical decisions (made)

| # | Decision | Why |
|---|---|---|
| T1 | Monorepo with pnpm workspaces: `apps/mobile`, `apps/web`, `packages/shared`, `supabase/` | One place for shared rules, types and tokens; simple tooling. |
| T2 | Supabase (Postgres + Auth + Storage + RLS) as the backend | Recommended stack; RLS gives tenant isolation in the database itself. |
| T3 | All reservation writes go through `SECURITY DEFINER` SQL functions; clients have **no** insert/update rights on reservations | Rules can't be bypassed from a client; each change is one transaction. |
| T4 | Capacity checks use `pg_advisory_xact_lock` per (branch, date, time) | Prevents over-approval under concurrency; proven by `supabase/tests/20_concurrency.sh`. |
| T5 | Error codes are stable strings (`slot_full`, …) mapped to Arabic/English in `packages/shared` | Clean i18n and consistent messages across apps. |
| T6 | Merchant and Super Admin dashboards in **one Next.js app** with separate areas (`/merchant`, `/admin`) and server-side role checks | Less duplication of auth, layout and components. Admin can be split later if needed. |
| T7 | Store venue-local date/time plus UTC timestamps | Correct "today" and cutoffs per venue timezone; easy reporting. |
| T8 | Database tests run on plain PostgreSQL with a small Supabase shim | Runs in CI without Docker. A real Supabase project should also run them before release. |
| T9 | Recently viewed venues are stored on the device | No server data needed; private by default. |
| T10 | Bilingual catalog columns (`name_en`, `name_ar`) for platform-managed data; merchant content is single-language in v1 | Keeps merchant forms simple; can add translations later. |
| T11 | Dashboard language is a cookie, not part of the URL; strings live in `packages/shared/src/i18n/dashboard` | Dashboards are private, so localized URLs add nothing. Kept out of the shared index so the mobile app does not bundle them. |
| T12 | Arabic dashboards use Western digits (0-9) | Matches the browser's date/number inputs and phone numbers in the same tables. |
| T13 | Entry QR holds only the plain reservation reference, not a signed token or URL | Readable by any scanner or a future POS integration. It grants nothing by itself: RLS and `check_in_reservation` validate operator, status and date. |

## Business decisions waiting for approval

Defaults below are implemented and easy to change (most are per-venue settings).

| # | Topic | Proposed default |
|---|---|---|
| B1 | Capacity model | Max guests per slot start time; pending does not consume capacity |
| B2 | Pending expiry | Auto-expire 30 min before start (per venue) |
| B3 | Customer cancellation | Pending any time; approved until 2h before (per venue); no fees |
| B4 | Modifications | Approved only, one open request, original kept until approved; pending → cancel and re-request |
| B5 | Check-in / complete / no-show | Check-in on the day; complete after check-in; no-show 30 min after start |
| B6 | Reviews | Completed visits only, published immediately, moderated on report |
| B7 | Rate limits | 5 requests per hour, max 5 pending per customer |
| B8 | Team members | Must sign up first; owner adds by email. Roles: owner, manager, staff |
| B9 | Merchant onboarding | Self-registration → admin approval before going public |
| B10 | Admin and reservations | Admin can view all, cannot change status in v1 |
| B11 | Customer sign-in | Email + password first; phone OTP later (needs an SMS provider) |
| B12 | Launch market | Egypt, EGP, Africa/Cairo, Arabic + English |
| B13 | Late-night slots | Slots cannot cross midnight in v1 |
| B14 | Product name | Working name "Venue" until a brand name is chosen |
| B15 | Customer app visual identity | Owner asked to drop the navy/gold direction for the app and go modern: neutral base + single ember accent (#D63E1F light / #FF6B4A dark), follows phone light/dark. Tokens live in `apps/mobile/src/theme` |
| B16 | Arabic venue content | Owner chose (2026-12-26) optional Arabic versions of merchant content: branch name, description, address, dress code, cuisines, and brand name. Arabic UI shows the Arabic value when filled, else the original. Supersedes the merchant part of T10. Arabic UI uses Western digits everywhere. |
