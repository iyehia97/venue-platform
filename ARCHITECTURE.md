# Architecture

```
┌──────────────────────┐   ┌───────────────────────────────┐
│ Customer app (Expo)  │   │ Web dashboards (Next.js)      │
│ React Native + TS    │   │ /merchant  /admin             │
│ Expo Router, i18n    │   │ server components + actions   │
└──────────┬───────────┘   └──────────────┬────────────────┘
           │ supabase-js (anon key + user JWT)│
           ▼                                ▼
┌─────────────────────────────────────────────────────────────┐
│ Supabase                                                    │
│  Auth (JWT)  ·  PostgREST  ·  Storage  ·  pg_cron (jobs)    │
│  PostgreSQL:                                                │
│   - tables with RLS on every table                          │
│   - SECURITY DEFINER functions = the business API           │
│     create_reservation, approve_reservation, …              │
│   - audit_logs, reservation_status_history                  │
└─────────────────────────────────────────────────────────────┘
```

## Principles

1. **Database is the source of truth for rules.** Every reservation change is a
   SQL function that validates, writes history, audits and notifies in one
   transaction. Clients cannot write reservations directly.
2. **Tenant isolation in RLS.** Helper functions (`can_operate_branch`,
   `can_manage_branch`, `is_merchant_owner`, `is_super_admin`) are used by
   policies on every table. Staff see only assigned branches.
3. **Shared package** (`packages/shared`) holds UI-side rules (which actions to
   show), i18n, design tokens, validation and types. It never replaces server checks.
4. **No secrets in clients.** Apps use only the anon key. The service role key is
   used only by scheduled jobs/admin scripts on the server.

## Customer app (apps/mobile)

- Expo Router with tabs: Home, Explore, Reservations, Favorites, Profile.
- Stacks: venue details, booking flow, reservation details, auth, notifications.
- Data access in `src/api/*` (thin wrappers over Supabase), UI in `app/` and `src/components/`.
- RTL: Arabic switches `I18nManager.forceRTL` (requires reload).
- Mock mode: if Supabase env vars are missing the app shows a clear setup screen
  instead of fake data.

## Dashboards (apps/web)

- Next.js App Router, `@supabase/ssr` for cookie sessions.
- `/merchant/*`: overview, reservations (list + calendar), venues, menus, availability, team, reports.
- `/admin/*`: overview, merchants (approval), venues, customers, categories, reservations, reviews, audit log, settings.
- Arabic/English: server components call `getI18n()` (`src/lib/i18n.ts`); `<html dir>` follows the language and the CSS uses logical directions. Wrap phones, emails and codes in `<Ltr>`.
- Every page checks role on the server; RLS enforces it again in the database.

## Scheduled jobs

Run with pg_cron in Supabase (service role):

| Job | Function | Suggested schedule |
|---|---|---|
| Expire unanswered requests | `expire_pending_reservations()` | every 5 min |
| Upcoming reminders | `send_reservation_reminders(3)` | every 10 min |
| Popularity scores | `refresh_popularity_scores()` | hourly |

## Future-ready

- Push: `push_tokens` + a worker/Edge Function that delivers new `notifications` rows.
- Payments/deposits, table management (`reservations.table_id`), subscriptions (`merchants.plan_code`).
