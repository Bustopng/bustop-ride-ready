# Phase 5 — payments and revenue

## Scope and current blockers

Prepare Paystack, Flutterwave and Monnify behind one extensible payment provider abstraction. Monnify was explicitly added by Joseph to the original two-provider plan.

The project secret listing contains no payment gateway credentials. No Paystack connection was available; the connection attempt was declined. No payment code, schema or money movement has been added for this phase. Do not bypass the declined connection with manual credentials.

Before implementing payments, confirm:
- Gateway setup permission and test accounts for all three gateways.
- Customer payment timing: before service, after completion, or another explicit policy.
- Commission rules (including whether the basis includes travel fees and who bears processing charges).
- Cancellation fees and refund policy; no fee should be invented.
- Paid business plan price, currency and renewal period, and which paid features are actually available.
- Email of the signed-up account to receive the first admin role.

## Implementation order

1. Connect the gateways securely and verify their test configuration. Paystack has a built-in connector. Flutterwave and Monnify need a documented custom connection or another explicitly approved setup. Monnify uses an API key, secret key and contract code; its server authenticates to obtain a token. Do not treat it as a simple static bearer-key API.
2. Add payments and payment_transactions with strict participant-only reads and server-only financial writes. Snapshot the booking's agreed amount and currency; obtain email from the authenticated account. Record one stable reference per payment attempt and retain the original checkout link for retries. Prevent a second successful charge across gateways for one booking, and handle late/duplicate gateway confirmations as reconciliation cases rather than double fulfilment.
3. Add hosted checkout and return handling through server functions. Add externally reachable webhook handlers under /api/public/. Verify signatures where applicable, then read the transaction back from the gateway. Only a verified success with matching reference, amount and currency can mark a payment paid. A redirect, webhook body or client callback never proves payment.
4. Add configurable commission_rules and an immutable commission_ledger. Calculate final revenue only when a booking is completed and its payment is verified, regardless of which event arrives first. Snapshot the applicable rule and record processing fees separately. Use transactional locking and uniqueness constraints to prevent duplicate ledger entries.
5. Add provider earnings and payout records, grouped by currency using database aggregates, with a paginated transaction history. Separate pending, available, paid out and refunded amounts. Payout records are not proof of automatic transfers. Do not enable split settlement or automated transfers until gateway capability, merchant approval and settlement policy are verified.
6. Add admin-authorised refunds with recorded requests and gateway-confirmed results. Preserve an audit trail and reconcile ledger adjustments. Show refunded only after the gateway confirms it. Never run real refunds or transfers as tests.
7. Add database-configured free and paid subscription plans and provider subscriptions. Basic eligible services remain available on the free plan. Add view, upgrade, renew and cancel controls once plans and the billing policy are supplied. Never grant paid access based on a client callback, or advertise paid features that are not implemented.
8. Exercise test-mode payments for every connected gateway, malformed/forged callbacks, mismatched amounts/currencies, repeated webhooks, cross-user access, simultaneous checkout attempts, commission ordering, refunds, earnings and subscriptions. Run the independent cross-layer review and fix all high-severity findings before reporting this phase complete.

## Technical boundaries

- Keep booking operations in src/lib/bookings.ts; payments get their own module.
- Server functions live in src/lib/*.functions.ts; gateway helpers in *.server.ts. Authenticate each sensitive operation independently of page guards.
- Financial state changes are transactional database functions restricted to trusted server calls, never direct browser writes.
- Money remains integer minor units with an explicit currency, formatted only through src/lib/pricing.ts. Gateway-specific conversions happen at the adapter boundary.
- Commission and subscription configuration are stored data, not hardcoded percentages or prices. Missing configuration blocks charging rather than silently using zero.
- Gateway status, mode and credentials are server-controlled. Customer input cannot choose arbitrary return URLs or payment amounts.
- No polling cron, simulated successful payments, unverified split settlement or assumed escrow.

## Official setup references

- Monnify quickstart: https://developers.monnify.com/docs/collections/quickstart
- Monnify hosted checkout and server verification: https://developers.monnify.com/docs/collections/one-time-payments/checkout-api
- Flutterwave authentication: https://developer.flutterwave.com/docs/authentication
- Flutterwave hosted checkout: https://developer.flutterwave.com/api/charge/standard
- Flutterwave transaction verification: https://developer.flutterwave.com/api/transactions/verify-transaction
- Paystack API reference: https://paystack.com/docs/api/
