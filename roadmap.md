# BUSTOP open work

## Phase 5 — payments and revenue (blocked on setup and business decisions)
- Connect Paystack; connection attempt was declined. Do not implement its payment code until connected.
- Connect Flutterwave securely after confirming setup approach.
- Monnify: API key, secret key and contract code are saved. Joseph confirmed they are live credentials. Verification remains blocked by the access error from Monnify’s security filter; no payment has been created. Keep payments off until credentials and checkout can be verified.
- Payment timing confirmed: collect payment after booking and price confirmation, before service starts. Confirm commission rules, cancellation/refund policy, paid business plan price and renewal period, and first admin account email.
- Then implement and test verified payments, reconciliation/refunds, completion-only commission ledger, earnings/payout records and configurable subscriptions.

Implementation outline: docs/phase5.md. No Phase 5 payment feature is live yet.

## Further verification and later-phase work
- Google sign-in and delivery of account confirmation/password-reset emails still need end-to-end checks.
- Add Kinging Oasis Elite (spa and cleaning): verified by Joseph; address 22 Moshood Opere, Lagbasa, Ajah, Lagos. Verified draft saved (provider 64a1cf41-a03f-409c-a6af-24f9cd604f78), hidden and unbookable. Both spa and cleaning are offered at the business address and at customers’ homes. Joseph wants the owner emailed to add prices. No account matches timidiekiyor0@gmail.com as of the latest account check; recheck signup, then attach the confirmed owner. Pricing-request email template prepared; notify.bustop.ng is awaiting DNS verification. Send the request after verification. No email sent yet.
- The latest walkthrough covered scheduled bookings. Quote-based and pickup/delivery flows were not rechecked in this pass.

## Advertising platform (requested as one complete build, no phased approvals)
- Waiting on the advertising specification document: Joseph's instruction refers to it but only the instruction page was uploaded. Do not create advertising tables on the live database until it arrives.
- Scope from the instruction: ad database and access rules; registered-business and external advertiser accounts; featured cards, sponsored sections, banners, sponsored offers, sponsored search; advertiser dashboard and campaign creation; admin-set pricing and payment; admin ad management; impression/click/engagement tracking; booking attribution; revenue reports; fraud prevention; phone and desktop layouts; full testing and a final report.
- Known gaps to state in the final report: no payment gateway is verified yet, and business subscriptions, commissions and the admin dashboard are not built (Phase 5/6), so ad payment stays unverified and an admin area must be built with this work. First admin email still unknown.
