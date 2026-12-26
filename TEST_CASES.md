# Test Cases

Automated: `pnpm test:db` (database), `pnpm test` (shared unit tests).
✅ automated and passing · ⏳ planned (needs app UI / E2E)

## Database / business rules (supabase/tests)

| Area | Case | Status |
|---|---|---|
| Public access | Anon sees only published venues; draft/suspended hidden | ✅ |
| Public access | Anon cannot read merchants/reservations or create reservations | ✅ |
| Search | Category, cuisine text, family-friendly filters; price sort | ✅ |
| Availability | Future slots available | ✅ |
| Creation | New request is pending, reference format, history, notification | ✅ |
| Duplicate | Same idempotency key returns same request, no new row | ✅ |
| Duplicate | Second request same slot rejected | ✅ |
| Invalid date | Past date, beyond advance window | ✅ |
| Unavailable slot | Outside rules, off-boundary time, blocked date | ✅ |
| Invalid guests | 0 and above max | ✅ |
| Policy | Acknowledgement required | ✅ |
| Seating | Unsupported seating rejected | ✅ |
| Direct writes | Customer cannot insert/update reservations or own status | ✅ |
| Self-approval | Customer cannot approve own reservation | ✅ |
| Cross-merchant | Other merchant cannot see/approve/edit | ✅ |
| Branch access | Staff cannot see/approve unassigned branch; cannot edit venue | ✅ |
| Approval | Staff approves; cannot approve twice; history actor; audit | ✅ |
| Capacity | Approval beyond capacity blocked; full slot blocks new request | ✅ |
| Concurrency | 3 parallel approvals, capacity for 2 → exactly 2 approved | ✅ |
| Rejection | Reason required; terminal | ✅ |
| Customer cancel | Pending ok; twice blocked; late approved blocked | ✅ |
| Merchant cancel | Reason required; customer notified | ✅ |
| Check-in/complete | Order enforced; no-show only after grace | ✅ |
| Reviews | Only completed, own, once; rating cache updated | ✅ |
| Modification | Pending not modifiable; original kept; one open; approve/reject; notifications | ✅ |
| Expiry | Job expires due pending requests | ✅ |
| Reminders | Sent once | ✅ |
| Rate limit | Hourly limit enforced | ✅ |
| Roles | Merchant cannot suspend/feature; non-admin cannot approve merchants; staff cannot manage team; cross-merchant staff assignment blocked | ✅ |
| Admin | Approves merchant (audited), sees all reservations, suspends venue | ✅ |
| Favorites | Own only, private | ✅ |

## Storage (supabase/tests/15_storage.sql, 9 assertions)
- Buckets exist; staff, another merchant and a customer cannot upload a branch's media.
- The owner can upload and delete; the path must name the branch's own merchant.
- Users can upload only their own avatar.
- Hosted: `scripts/smoke-hosted.mjs` repeats the upload checks against the real Storage API.

## Mobile: review reporting (manual + hosted check)
- Signed-in customer reports a review with a reason; a second report of the same review says "already reported"; reporting as another user is refused by RLS; the report appears in the admin moderation queue.

## Shared package

| Case | Status |
|---|---|
| Transition map mirrors server; terminal statuses; pending never confirmed | ✅ |
| Customer/merchant action availability by time and policy | ✅ |
| Reservation tab grouping | ✅ |
| Arabic dictionary complete; interpolation; fallback | ✅ |
| Color contrast AA for text pairs | ✅ |
| Venue-timezone dates, money, distance | ✅ |
| Reservation form validation and RPC mapping | ✅ |
| Server error code mapping incl. network | ✅ |

## App-level (planned)

| Case | Status |
|---|---|
| Registration, login, forgot password, verification | ⏳ |
| Guest can browse, must sign in to reserve | ⏳ |
| Search + filters + sort in Explore | ⏳ |
| Venue details shows only configured policies/facilities | ⏳ |
| Booking flow end-to-end incl. network failure + retry (idempotent) | ⏳ |
| Empty states, skeletons, error states | ⏳ |
| RTL layout in Arabic | ⏳ |
| Merchant dashboard: approve and cancel with reason in browser | ✅ (e2e-web) |
| Staff sees only assigned venue; no team menu | ✅ (e2e-web) |
| Other merchant cannot open a reservation page | ✅ (e2e-web) |
| All merchant and admin pages render for the right roles | ✅ (e2e-web) |
| Entry QR: hidden while pending, shown after approval, hidden after check-in | ✅ (e2e-entry-pass) |
| Camera scan opens the reservation and staff check the guest in; other merchant and unknown codes refused | ✅ (e2e-entry-pass) |
| Customer redirected away from admin | ✅ (e2e-web) |
| Admin merchant approval in browser | ⏳ |
| Hosted lifecycle: create, idempotent retry, cross-merchant block, staff approve, notification, cancel | ✅ (smoke-hosted) |

## Dashboards in Arabic (scripts/e2e-web-arabic.mjs)
- Language switch on login and inside the dashboard; stays on the same page.
- All 10 merchant and 8 admin pages are RTL with no English labels left.
- Login and server errors in Arabic; approve and cancel work from the Arabic page.
- Unit test: Arabic dashboard dictionary has every English key and the same variables.
