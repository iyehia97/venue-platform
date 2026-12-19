# Project Requirements (summary)

Source: product brief from the owner. This file summarizes it; BUSINESS_RULES.md
holds the precise rules as implemented.

## Product
Mobile app for discovering restaurants, cafes, lounges, bars and nightclubs and
requesting table reservations. Venue operators approve or reject requests.
Not a POS, ordering or inventory system.

## Components
A. Customer mobile app · B. Merchant dashboard · C. Super admin dashboard —
shared backend, centralized DB, strict access control, merchant data isolation.

## MVP scope
1. Customer authentication 2. Venue discovery 3. Search & filtering 4. Venue details
5. Menu viewing 6. Reservation requests 7. Reservation tracking 8. Merchant authentication
9. Merchant reservation management 10. Approval/rejection 11. Availability configuration
12. In-app notifications 13. Favorites 14. Basic super admin dashboard 15. Secure DB & permissions

## Customer app
Splash, onboarding, sign up/in, forgot password, verification, profile completion;
guests can browse. Home (location, search, categories, featured, nearby, top rated,
popular, recently viewed; hide empty sections). Explore with search, filters
(category, distance, rating, price, indoor/outdoor, family, availability, facilities),
sorting (nearest, rating, popular, price ↑↓), list + map. Venue details with gallery,
info, hours, menu with prices, facilities, reviews, configured policies only, "Reserve
Now". Reservation flow (branch, date, time, guests, seating, requests, contact,
summary, policy acknowledgement → Pending + unique reference). My Reservations tabs.
Favorites. Notifications with deep links. Profile (info, favorites, history,
notification prefs, language, privacy, help, logout). Bottom tabs: Home, Explore,
Reservations, Favorites, Profile.

## Merchant dashboard
Overview, reservation management (list + calendar, search, filters, approve,
reject with reason, cancel with reason, check-in, modifications, history), venue
management, availability, menus (informational), reports with defined formulas.

## Super admin
Overview, merchants (onboarding approval), venues, customers, categories,
reservations, featured venues, moderation, activation/suspension, settings,
audit logs, analytics. All admin actions permission-controlled and logged.

## Non-functional
Premium design (navy #1A2A47, gold #D4AF37), accessible, Arabic/English + RTL,
multi-currency, venue timezones, security by design (RLS, server validation, rate
limits, audit), tests for all key scenarios, no real payments or billing in MVP,
no production deployment without approval.
