# Database Schema

Migrations: `supabase/migrations/` (apply in order). Tests: `pnpm test:db`.

## Entities

| Table | Purpose | Key constraints |
|---|---|---|
| profiles | Customer/merchant user profile (1:1 auth.users) | status, locale en/ar, phone format |
| platform_admins | Super admins | PK user_id |
| cities, areas | Geography (bilingual) | unique per country/city |
| venue_categories | Restaurants, Cafes, Lounges, Bars, Nightclubs | unique slug |
| amenities, branch_amenities | Facilities | composite PK |
| merchants | Companies | status pending/approved/rejected/suspended |
| merchant_users | Team membership | unique (merchant, user), role owner/manager/staff |
| merchant_user_branches | Staff ↔ branch assignment | composite PK |
| venue_brands | Brand under a merchant | category, cuisines, publish status, optional `name_ar` |
| branches | Bookable venue location | unique slug, timezone, currency, geo, policies flags, rating cache; merchant_id synced by trigger; optional Arabic `name_ar`, `description_ar`, `address_ar`, `dress_code_ar`, `cuisines_ar` (apps fall back to the original value) |
| branch_images | Gallery | sort order |
| working_hours | Opening hours, multiple ranges/day, past-midnight support | day 0–6 |
| reservation_policies | Per-branch rules (party size, advance, cutoffs, expiry, texts) | 1:1 branch |
| availability_rules | Weekly bookable windows, slot interval, guest capacity | end > start |
| availability_exceptions | Closed dates / special hours | per date |
| menu_categories, menu_items | Informational menu | item category must be same branch |
| reservations | Requests | unique reference, unique (customer, idempotency_key), local date/time + UTC |
| reservation_status_history | Every status change with actor | FK reservation |
| reservation_modification_requests | Change requests | one pending per reservation |
| favorites | Saved venues | PK (user, branch) |
| reviews | Verified reviews + flagged sample reviews | unique reservation; non-sample requires reservation |
| review_reports | Reports for moderation | unique (review, reporter) |
| notifications | In-app notifications (bilingual, deep link) | index unread |
| push_tokens | Device tokens (future push) | unique token |
| audit_logs | Privileged actions | indexed by entity, merchant, time |
| platform_settings | Configurable limits | key/value JSON |

## Business API (SQL functions)

Public (anon + authenticated): `search_venues`, `get_available_slots`.

Customer: `create_reservation`, `cancel_reservation`, `request_reservation_modification`,
`cancel_reservation_modification`, `submit_review`, `register_merchant`.

Merchant: `approve_reservation`, `reject_reservation`, `cancel_reservation`,
`check_in_reservation`, `complete_reservation`, `mark_no_show`,
`decide_reservation_modification`, `add_merchant_user`.

Admin: `admin_set_merchant_status`, `admin_set_branch_status`, `admin_set_featured`,
`admin_set_user_status`, `admin_moderate_review`.

System (service role / pg_cron): `expire_pending_reservations`, `send_reservation_reminders`,
`refresh_popularity_scores`.

## Security summary

- RLS enabled on all tables; grants are explicitly narrowed (no default broad grants).
- Column-level update grants protect privileged columns (e.g. `profiles.status`,
  `branches.is_featured`, `branches.rating_*`, `merchants.status`).
- Status/suspension columns guarded by triggers for non-admins.
- Storage: `venue-media` writes only to `<merchant_id>/<branch_id>/…` by branch managers;
  `avatars` only to `<user_id>/…`.
