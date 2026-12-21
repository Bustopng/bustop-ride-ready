# BUSTOP architecture

## Audit (start of Phase 1)

The project was empty: no app, no database, no accounts. Nothing existed to preserve or migrate, so
everything below was created new and no destructive database change was needed.

## Platform areas

| Area | Where | Status |
| --- | --- | --- |
| Customer application | `/`, `/explore`, `/categories`, `/providers/$slug`, `/bookings`, `/messages`, `/profile` | Discovery live; Bookings, Messages, Profile are honest empty states until Phases 2, 4 and 6 |
| Provider application | `/provider` and `/provider/$section` | Navigation shell only; real tools arrive in Phases 2 to 5 |
| Administration | `/admin` (protected) | Phase 6; category management may come earlier with roles in Phase 2 |
| Public website | Same app, server-rendered, responsive, per-page titles and descriptions | Live |

One web app serves all four areas so identity, data and design are shared. It is built mobile-first
and can be wrapped for the App Store and Google Play later.

## Data (Phase 1)

- `countries` → `regions` → `cities`: Nigeria, 36 states + FCT, 16 cities. Currency, phone code and
  language sit on the country.
- `service_categories`: two levels (category, subcategory), with icon, photo, default booking style.
- `provider_profiles`: individual or business; city, neighbourhood, service location type, travel fee,
  verification, rating and sample flags. `owner_user_id` links to an account from Phase 2.
- `provider_services`: pricing model (fixed, hourly, starting_from, quote), price in minor units,
  duration, service location, booking style (instant, scheduled, pickup_delivery).
- `search_providers(...)`: the matching module. Filters by text, category (including subcategories),
  city and service location; ranks by verification, rating, completed bookings; can sort by price.

Visitors can read active rows only. No one can write from the app until roles exist.

## Accounts (Phase 2)

- Sign-in: email and password (email confirmation on) and Google. Password reset at `/reset-password`.
- `profiles`: one per person, created on sign-up; owner-only (admins can read). Phone stored as E.164.
- `user_roles` + `has_role()`: customer (default), provider, admin. No one can write roles from the app.
- `create_provider_account(...)`: the only way to become a provider. Creates the listing, and for a
  business the `businesses` row and main `business_locations` row, and grants the provider role, in
  one transaction. One provider account per person.
- Owners edit listings, business details and branches through column-limited access: verification,
  ratings, ownership and sample flags are not editable by owners.
- Pages that need sign-in live under `src/routes/_authenticated/`. `/profile` and `/provider` are
  public pages that adapt to the session.
- The first admin must be granted by hand in the database; the admin dashboard is Phase 6.

## Still to come, by phase

3. Marketplace: provider-managed services, `provider_availability`, `staff_availability`,
   `service_areas`, distance-aware matching, neighbourhoods.
4. Bookings: `bookings`, `booking_events`, `booking_assignments`, `pickup_delivery_orders`, with
   database constraints against double booking and server-side status transitions.
5. Payments: provider abstraction over Paystack and Flutterwave, `payments`, `payment_transactions`,
   `commission_rules`, `commission_ledger`, `provider_earnings`, `payouts`, `subscription_plans`,
   `provider_subscriptions`. Split settlement must be confirmed with each provider before use.
6. Operations: `conversations`, `messages`, `notifications`, `reviews`, `favorites`,
   `verification_records`, `reports`, `disputes`, admin dashboard, analytics.

## Marketplace (Phase 3)

- **Services**: providers manage their own `provider_services` rows (column-limited grants plus owner policies). A trigger sets each service's currency from its provider. Hidden services (`is_active = false`) are visible only to the owner and admins.
- **Working hours**: `provider_availability` holds weekly slots (`weekday` 0 = Sunday). The week is replaced atomically through `set_provider_availability(jsonb)`, which rejects overlaps. Date-specific time off and real slot booking arrive with Phase 4.
- **Coverage**: `service_areas` lists the cities/neighbourhoods a provider travels to, with an optional per-area travel fee. No rows means "home city only".
- **Matching** (`search_providers`): a provider matches a city for visit services through their home city or an active branch, and for home-service/pickup services through `service_areas` (or the home city when none are listed). Further filters: weekday, maximum price (minor units), verified-only, same-day. Ranking is unchanged: verified, rating weight, completed bookings.
- Client modules: `src/lib/provider-catalog.ts` (owner writes), `src/lib/hours.ts` (hours display), `src/lib/marketplace.ts` (search and public reads). Typed prices are converted to minor units only in `src/lib/pricing.ts`.

## Bookings (Phase 4)

One shared foundation (`bookings`, `booking_events`, `notifications`) with three workflows chosen by the service's booking type:

- **Scheduled appointment**: customer picks a date and a time from `get_available_slots` (working hours minus existing appointments, in the provider's time zone from `countries.timezone`). An exclusion constraint on `bookings` makes overlapping appointments for one provider impossible.
- **Instant**: an as-soon-as-possible request with no slot; the provider accepts or declines.
- **Pickup and delivery**: pickup time plus pickup and delivery addresses, tracked through collected → processing → out for delivery.

Status flow: `requested` → (`quoted` →) `confirmed` → `in_progress` (or the pickup steps) → `awaiting_confirmation` → `completed`; `declined` and `cancelled` are terminal. When the amount isn't known up front (quote, starting-from, hourly without a duration) the provider must send a price and the customer must accept it.

Rules:
- Nobody writes to `bookings` directly. Every step is a security-definer database function that checks the caller and the current state: `create_booking`, `provider_respond_booking`, `customer_accept_quote`, `provider_advance_booking`, `customer_confirm_completion`, `cancel_booking`. Each records a `booking_events` row and a notification for the other side.
- Amounts are computed in the database from the service and coverage rows and snapshotted on the booking, so later price edits never change an existing booking.
- Sample or ownerless listings cannot be booked. A provider is never assigned automatically; the customer always picks one.
- Client module: `src/lib/bookings.ts` (no payment code). `src/lib/notifications.ts` + `useLiveNotifications` refresh open pages through a realtime subscription to the person's own notifications.
- Not yet built: payments and cancellation fees (Phase 5), staff assignment, reminders, automatic expiry of unanswered requests, date-specific time off.
