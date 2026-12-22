<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## BUSTOP architecture rules

- Web app first (TanStack Start), mobile-first UI; native iOS/Android packaging comes later, so keep screens app-like and avoid desktop-only patterns.
- Money is stored as integer minor units with a currency code; format only in `src/lib/pricing.ts`. Why: multi-currency expansion without float errors.
- Location data hangs off `countries` → `regions` → `cities`; never hardcode Nigeria, NGN or Lagos in logic. Why: international expansion without a rebuild.
- Categories and their icons/photos are database rows (`service_categories`), never hardcoded lists or per-category pages. Why: admins manage them without code changes.
- Provider eligibility and ranking live in the `search_providers` database function, called only from `src/lib/marketplace.ts`; UI components never query tables directly. Why: matching stays separate from search presentation and can grow smarter later.
- Booking logic and payment logic stay in separate modules; sensitive operations (booking transitions, commission, payment verification) run in server functions or database functions, never in the browser.
- Public tables are read-only to visitors through row-level security. Roles live in `user_roles` and are checked with `has_role()`; never on `profiles`.
- Accounts use Lovable Cloud sign-in (email/password + Google via the Lovable broker); one identity holds customer and provider roles. Why: the plan forbids separate accounts.
- Privileged multi-table changes (becoming a provider, later booking transitions and commission) are single database functions or server functions; owners edit their own rows only through column-limited grants so verification, ratings and ownership stay out of reach.
- Signed-in-only pages go under `src/routes/_authenticated/`; session-aware account reads and writes live in `src/lib/account.ts`.
- Provider-owned catalogue writes (services, working hours, service areas) live in `src/lib/provider-catalog.ts`; working hours are replaced only through `set_provider_availability`. Why: one place for owner writes, and a week is never left half-saved.
- Booking state changes happen only through the booking database functions, called from `src/lib/bookings.ts`; no direct table writes and no payment code in that module. Why: every transition is checked, logged and notified in one place.
- Appointment times are computed and shown in the provider's time zone (`countries.timezone`, helpers in `src/lib/datetime.ts`). Why: both sides must read the same time.
- Build order follows the plan's six phases; see docs/architecture.md.
- Private booking chat reads and writes live in `src/lib/chat.ts`, with participant-only RLS on `booking_messages`; only recipients may set read receipts. Why: customers and provider owners must never read another booking's messages.
- App emails use Lovable managed sending through `src/lib/email-templates/send-email.ts`; register templates in its sibling registry and never create email queues or arbitrary-recipient public send endpoints. Why: managed delivery enforces retries and suppression while sending stays server-only.
- The service types a provider offers live in `provider_categories` (top-level categories), written only by `create_provider_account`, `set_provider_categories` and the sync triggers; a provider is listed under a category only through an active service in it. Why: registration can record several service types without listing anything unbookable.
- Reviews live in `src/lib/reviews.ts`; submit only through `submit_booking_review`, which derives ownership and service snapshots from completed bookings. Public review reads use a privacy-limited function, never expose booking/customer IDs, and business aggregates are computed in the database. Why: genuine service-specific feedback cannot be forged by providers or reveal booking details.
- Operations administration lives in `src/lib/admin.ts` and `/admin`; every admin read or change is an `admin_*` database function that checks `has_role(admin)` and writes to `admin_actions`. New tables must `REVOKE` default privileges from `anon`/`authenticated` and grant only the columns owners may edit. Why: verification, visibility, roles and ratings must be changeable only by administrators, with a record of who did what.
- Advertising lives in `src/lib/ads.ts` (accounts, campaigns, prices, reports) and `src/lib/ad-tracking.ts` (views, taps, booking credit); every change goes through the ad database functions, raw tracking rows are never readable, prices are administrator-set rows, and a campaign runs only after an administrator-confirmed or gateway-verified payment. Paid placements are fetched separately from `search_providers` and always labelled Sponsored. Why: ads must never alter organic matching, fake results or run unpaid.
