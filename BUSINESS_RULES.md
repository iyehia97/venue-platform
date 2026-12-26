# Business Rules

Status legend: **[Approved]** given in the requirements · **[Proposed]** default
implemented, awaiting owner approval (see DECISIONS.md) · **[Future]** not in MVP.

All rules below are enforced on the server (PostgreSQL functions and RLS).
The apps only mirror them to decide which buttons to show.

## 1. Platform hierarchy [Approved]

Platform → Merchant (company) → Venue Brand → Branch.
A reservation always belongs to exactly one branch. Merchant users can be
assigned to specific branches.

## 2. Roles

| Role | Scope | Can |
|---|---|---|
| Guest (anon) | Public | Browse published venues, menus, reviews, availability |
| Customer | Own data | Reserve, cancel, request changes, favorites, reviews, notifications |
| Merchant owner | Own merchant | Everything for own merchant incl. team management |
| Merchant manager [Proposed] | Own merchant | Like owner except team management and deleting venues |
| Merchant staff | Assigned branches | View/approve/reject/cancel/check-in/complete/no-show reservations |
| Super admin | Platform | Approve merchants, suspend users/venues, feature venues, moderate reviews, view everything |

- Staff cannot edit venue details, menus, availability, team, or settings.
- A merchant user cannot book their own venue from the same account [Proposed].
- Super admin can view reservations but not change their status in v1 [Proposed].

## 3. Venue visibility [Approved + Proposed]

A branch is public only when: branch `published` AND brand `published` AND
merchant `approved`. Only admins can suspend/unsuspend venues. Only admins can
mark venues as featured.

## 4. Reservation lifecycle [Approved]

```
              ┌──────── approve ───────┐
 (create) → pending ── reject ──→ rejected
              │  └──── cancel ──→ cancelled
              │  └──── expire ──→ expired        (system job) [Proposed]
              ▼
          approved ── cancel ──→ cancelled
              │  └── no-show ──→ no_show         [Proposed rules]
              ▼
          checked_in ── complete ──→ completed   [Proposed rules]
```

Terminal: rejected, cancelled, completed, no_show, expired.
Every change stores timestamp, actor user and actor role in
`reservation_status_history`; merchant/admin changes are also in `audit_logs`.
Pending is never shown to customers as confirmed.

## 5. Creating a request [Approved]

The request is rejected when any of these fail:

1. Signed in, account not suspended.
2. Venue is public and accepts reservations.
3. Policies acknowledged.
4. Date/time not in the past, at least `min_advance_minutes` ahead, and at most `max_advance_days` ahead (venue timezone).
5. Time is one of the configured slots for that date (availability rules or date exception) and inside opening hours.
6. Party size within `min_party_size`..`max_party_size`.
7. Seating preference is offered by the venue.
8. Remaining slot capacity ≥ party size.
9. No active (pending/approved) request by the same customer for the same branch, date and time.
10. Rate limits: max 5 requests/hour and max 5 pending requests per customer [Proposed, configurable in platform settings].

Duplicate submissions: each request carries an idempotency key; retrying with
the same key returns the original request instead of creating a new one.
Each reservation gets a unique reference like `R-7KQ2MX9A`.

## 6. Capacity [Proposed]

- Capacity is configured per slot as **maximum guests whose reservation starts in that slot**.
- Only `approved`, `checked_in` and `completed` reservations consume capacity. Pending requests do not.
- Approval re-checks capacity under a per-slot lock, so concurrent approvals can never exceed it.
- No physical table assignment in v1 (`reservations.table_id` reserved for later).

## 7. Cancellation [Proposed]

- Customer: pending → any time; approved → until `cancellation_cutoff_minutes` before start (per venue, default 120). After that the app tells the customer to contact the venue.
- Merchant: pending or approved, reason required. Customer is notified.
- No cancellation fees (payments are out of MVP scope).

## 8. Modifications [Proposed]

- Only for approved reservations, when the venue allows it, until `modification_cutoff_minutes` before start (default 180).
- Customer can change date+time (together), party size and special requests.
- Creates a modification request; the original reservation is unchanged until the merchant approves. Only one open request per reservation.
- New slot capacity is validated when requesting and again when approving.
- Merchant rejection requires a reason; the original reservation stays approved.
- Pending reservations cannot be modified: the customer cancels and sends a new request.

## 9. Operational statuses [Proposed]

- **Expired:** a pending request not answered `pending_expiry_minutes` before start (default 30) is expired by a scheduled job.
- **Check-in:** allowed for approved reservations on the reservation's local date, until its end time.
- **Entry code (QR)** [Approved]: the customer app shows a QR on an approved reservation until its end time; never while pending, and not after cancellation or check-in. The QR is the plain reference (e.g. `R-7KQ2MX9A`), so another system such as a POS can read it. Scanning only finds the reservation: a signed-in operator of that branch confirms with "Check in", under the check-in rule above.
- **Completed:** set by staff after check-in.
- **No-show:** approved reservation, at least `no_show_grace_minutes` (default 30) after start time.

## 10. Reviews [Approved + Proposed]

- Only for the customer's own **completed** reservation; one review per reservation.
- Published immediately; any user can report; admins can hide/remove [Proposed].
- Venue rating = average of published reviews.
- Sample reviews (`is_sample = true`) exist only in demo data and are labeled in the UI.

## 11. Notifications [Approved]

In-app notifications (stored in `notifications`, with deep link) for:
request submitted, approved, rejected, cancelled (by merchant), expired,
modification approved/rejected, upcoming reminder (approved reservation within
3 hours, sent once). Merchants are notified of new requests, customer
cancellations and modification requests. Push delivery is prepared
(`push_tokens`) but not active.

## 12. Time handling [Approved]

- Operational date/time is stored in the venue's local time (`reservation_date`, `reservation_time`) plus the absolute UTC moment (`starts_at`, `ends_at`).
- All "today"/"too soon"/cutoff logic uses the venue's timezone.
- v1 limitation: availability windows cannot cross midnight (slots run until 23:59) [Proposed].

## 13. Merchant onboarding [Proposed]

Any signed-in user can apply as a merchant → status `pending`. The merchant can
build venues while pending, but nothing is public until an admin approves.
Team members must have an account first; the owner adds them by email.

## 14. Payments and billing [Approved]

Not in MVP. No charges of any kind. Schema keeps `merchants.plan_code` for future subscriptions.
