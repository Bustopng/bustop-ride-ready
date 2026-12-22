import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, isNotFound, Link } from "@tanstack/react-router";
import { Check, ChevronLeft, MapPin, Phone } from "lucide-react";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { StatusBadge } from "@/components/bookings/BookingCard";
import { BookingReview } from "@/components/reviews/BookingReview";
import { Field, FormError, inputClass } from "@/components/forms/Field";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { Button } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";
import {
  acceptQuote, advanceBooking, bookingQuery, cancelBooking, canCancel, confirmCompletion, MODE_LABEL, needsQuote,
  providerNextStep, respondToBooking, STATUS_LABEL, statusSteps, type BookingDetail, type BookingRole,
} from "@/lib/bookings";
import { formatClock, formatDayTime } from "@/lib/datetime";
import { formatPhone } from "@/lib/phone";
import { formatMoney, parseMoneyInput } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import { canReview } from "@/lib/reviews";

export const Route = createFileRoute("/_authenticated/bookings/$bookingId")({
  head: () => ({ meta: [{ title: "Booking | BUSTOP" }, { name: "description", content: "Manage your BUSTOP service booking and message your provider." }, { property: "og:title", content: "Booking | BUSTOP" }, { property: "og:description", content: "Manage your BUSTOP service booking and message your provider." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: BookingPage,
});

function BookingPage() {
  const { bookingId } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const viewer = useViewer();
  const { data: booking, error } = useQuery({ ...bookingQuery(bookingId), retry: false });

  let content: ReactNode;
  if (error) {
    content = (
      <div className="py-16 text-center">
        <h1 className="text-2xl font-bold">{isNotFound(error) ? "We couldn't find that booking" : "Something went wrong"}</h1>
        <p className="mt-2 text-muted-foreground">
          {isNotFound(error) ? "It may belong to a different account." : "We couldn't load this booking. Please try again."}
        </p>
        <Button asChild size="lg" className="mt-8 h-12 rounded-full px-8">
          <Link to="/bookings">Your bookings</Link>
        </Button>
      </div>
    );
  } else if (!booking || !viewer) {
    content = <div className="mt-6 h-64 animate-pulse rounded-3xl bg-secondary" aria-label="Loading booking" />;
  } else {
    const role: BookingRole = booking.customer_id === userId ? "customer" : "provider";
    content = <BookingView booking={booking} role={role} />;
  }
  return (
    <CustomerShell>
      <div className="mx-auto max-w-2xl px-4 py-5 md:py-10">{content}</div>
    </CustomerShell>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold">{children}</dd>
    </div>
  );
}

function BookingView({ booking: b, role }: { booking: BookingDetail; role: BookingRole }) {
  const queryClient = useQueryClient();
  const [price, setPrice] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const step = useMutation({
    mutationFn: async (action: () => Promise<void>) => action(),
    onMutate: () => setError(null),
    onSuccess: () => toast.success("Booking updated"),
    onError: (e) => setError(e instanceof Error ? e.message : "Something went wrong. Please try again."),
    // Refresh whether it worked or not: a failure usually means the other side acted first.
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["bookings"] }),
  });
  const run = (action: () => Promise<void>) => step.mutate(action);

  const quote = needsQuote(b);
  const next = role === "provider" ? providerNextStep(b.status, b.location_mode) : null;
  const steps = statusSteps(b.location_mode);
  const stepIndex = steps.indexOf(b.status === "quoted" ? "requested" : b.status);
  const closed = b.status === "declined" || b.status === "cancelled";
  const pickup = b.location_mode === "pickup_delivery";

  const place = (line: string | null, hood: string | null, city: string | undefined) => [line, hood, city].filter(Boolean).join(", ");
  const providerPlace = b.branch
    ? place(b.branch.address_line, b.branch.neighborhood, b.branch.city.name)
    : place(b.provider.address_line, b.provider.neighborhood, b.provider.city.name);

  function accept() {
    let priceMinor: number | null = null;
    if (quote) {
      priceMinor = parseMoneyInput(price);
      if (priceMinor === null || priceMinor <= 0) return setError("Enter your price for this job, for example 15000.");
    }
    run(() => respondToBooking(b.id, { accept: true, priceMinor, note: note.trim() || null }));
  }

  return (
    <>
      {role === "provider" ? (
        <Link to="/provider/$section" params={{ section: "bookings" }} className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground">
          <ChevronLeft className="size-4" aria-hidden="true" /> Provider bookings
        </Link>
      ) : (
        <Link to="/bookings" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground">
          <ChevronLeft className="size-4" aria-hidden="true" /> Your bookings
        </Link>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StatusBadge status={b.status} />
        <span className="text-sm text-muted-foreground">{b.reference}</span>
      </div>
      <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">{b.service_name}</h1>
      <p className="mt-1 text-muted-foreground">
        {role === "customer" ? (
          <>
            with{" "}
            <Link to="/providers/$slug" params={{ slug: b.provider.slug }} className="font-semibold text-foreground underline">
              {b.provider.display_name}
            </Link>
          </>
        ) : (
          <>for <span className="font-semibold text-foreground">{b.customer_name}</span></>
        )}
      </p>

      <Button asChild variant="outline" className="mt-4 h-12 rounded-full">
        <Link to="/messages/$bookingId" params={{ bookingId: b.id }}>Message {role === "customer" ? "provider" : "customer"}</Link>
      </Button>

      {/* What needs to happen next, for whoever is looking. */}
      <section className="mt-6 grid gap-3 rounded-3xl bg-surface p-5" aria-label="Next step">
        <p className="font-semibold" data-testid="booking-next">
          {closed
            ? b.status === "declined"
              ? role === "customer" ? "The provider couldn't take this booking." : "You declined this request."
              : `Cancelled by ${b.cancelled_by === role ? "you" : b.cancelled_by === "admin" ? "BUSTOP" : b.cancelled_by === "provider" ? "the provider" : "the customer"}.`
            : b.status === "completed"
              ? "This booking is complete."
              : role === "customer"
                ? b.status === "requested" ? "Waiting for the provider to reply."
                  : b.status === "quoted" ? "The provider sent a price. Accept it to confirm your booking."
                  : b.status === "awaiting_confirmation" ? "The provider marked this as done. Confirm to complete the booking."
                  : b.status === "confirmed" ? "You're booked. The provider has confirmed."
                  : `${STATUS_LABEL[b.status]}.`
                : b.status === "requested" ? (quote ? "Send your price to accept this request, or decline it." : "Accept or decline this request.")
                  : b.status === "quoted" ? "Waiting for the customer to accept your price."
                  : b.status === "awaiting_confirmation" ? "Waiting for the customer to confirm completion."
                  : "Move this booking along as you work."}
        </p>
        {b.provider_note ? <p className="text-sm text-muted-foreground">Provider's note: {b.provider_note}</p> : null}

        {role === "provider" && b.status === "requested" ? (
          <div className="grid gap-3">
            {quote ? (
              <Field
                label="Your price for this job"
                htmlFor="bk-price"
                hint={b.pricing_model === "starting_from" && b.unit_price_minor !== null ? `Your starting price is ${formatMoney(b.unit_price_minor, b.currency_code)}.` : "The customer must accept it before the booking is confirmed."}
              >
                <input id="bk-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} maxLength={14} className={inputClass} />
              </Field>
            ) : null}
            <Field label="Note for the customer" htmlFor="bk-reply" hint="Optional.">
              <input id="bk-reply" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className={inputClass} />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" disabled={step.isPending} className="h-12 rounded-full" onClick={() => run(() => respondToBooking(b.id, { accept: false, priceMinor: null, note: note.trim() || null }))}>
                Decline
              </Button>
              <Button type="button" disabled={step.isPending} className="h-12 rounded-full" onClick={accept}>
                {quote ? "Send price" : "Accept"}
              </Button>
            </div>
          </div>
        ) : null}

        {next ? (
          <Button type="button" disabled={step.isPending} className="h-12 rounded-full text-base" onClick={() => run(() => advanceBooking(b.id))}>
            {next}
          </Button>
        ) : null}
        {role === "customer" && b.status === "quoted" ? (
          <Button type="button" disabled={step.isPending} className="h-12 rounded-full text-base" onClick={() => run(() => acceptQuote(b.id))}>
            Accept {b.total_minor !== null ? formatMoney(b.total_minor, b.currency_code) : "price"}
          </Button>
        ) : null}
        {role === "customer" && b.status === "awaiting_confirmation" ? (
          <Button type="button" disabled={step.isPending} className="h-12 rounded-full text-base" onClick={() => run(() => confirmCompletion(b.id))}>
            Confirm completion
          </Button>
        ) : null}
        <FormError message={error} />
        {canCancel(b.status, role) ? (
          <button
            type="button"
            disabled={step.isPending}
            className="justify-self-start text-sm font-semibold text-destructive underline"
            onClick={() => {
              if (window.confirm("Cancel this booking?")) run(() => cancelBooking(b.id, null));
            }}
          >
            Cancel booking
          </button>
        ) : null}
      </section>

      {canReview(b.status, role) ? <BookingReview bookingId={b.id} userId={b.customer_id} serviceName={b.service_name} businessName={b.provider.display_name} /> : null}

      {closed ? null : (
        <ol className="mt-6 grid gap-0" aria-label="Progress">
          {steps.map((s, i) => {
            const done = i <= stepIndex;
            return (
              <li key={s} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 py-1.5" aria-current={i === stepIndex ? "step" : undefined}>
                <span className={cn("flex size-6 items-center justify-center rounded-full border", done ? "border-verified bg-verified text-background" : "text-transparent")}>
                  <Check className="size-3.5" aria-hidden="true" />
                </span>
                <span className={cn("text-sm", done ? "font-semibold" : "text-muted-foreground")}>
                  {s === "requested" ? "Requested" : s === "awaiting_confirmation" ? (pickup ? "Delivered" : "Service done") : STATUS_LABEL[s]}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      <section className="mt-6 rounded-3xl border bg-card p-5 shadow-card" aria-labelledby="details-heading">
        <h2 id="details-heading" className="text-lg font-bold">Details</h2>
        <dl className="mt-3 grid gap-2 text-sm">
          <Row label={pickup ? "Pickup" : "When"}>
            {b.booking_type === "instant" ? `As soon as possible (asked ${formatDayTime(b.scheduled_start, b.timezone)})` : `${formatDayTime(b.scheduled_start, b.timezone)}${pickup ? "" : ` to ${formatClock(b.scheduled_end, b.timezone)}`}`}
          </Row>
          <Row label="Where">{MODE_LABEL[b.location_mode]}</Row>
          <Row label="Service">{b.service_amount_minor === null ? "Price to be agreed" : formatMoney(b.service_amount_minor, b.currency_code)}</Row>
          {b.travel_fee_minor > 0 ? <Row label={pickup ? "Pickup and delivery fee" : "Travel fee"}>{formatMoney(b.travel_fee_minor, b.currency_code)}</Row> : null}
          <div className="flex justify-between gap-4 border-t pt-2 text-base">
            <dt className="font-bold">Total</dt>
            <dd className="font-display font-bold">{b.total_minor === null ? "To be agreed" : formatMoney(b.total_minor, b.currency_code)}</dd>
          </div>
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">No payment has been taken on BUSTOP for this booking.</p>

        <div className="mt-4 grid gap-3 border-t pt-4 text-sm">
          {b.location_mode === "at_provider" ? (
            <p className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
              <MapPin className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
              <span>
                <span className="font-semibold">{b.branch?.name ?? b.provider.display_name}</span>
                <br />
                {providerPlace}
              </span>
            </p>
          ) : (
            <p className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
              <MapPin className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
              <span>
                <span className="font-semibold">{pickup ? "Pickup address" : "Customer's address"}</span>
                <br />
                {place(b.address_line, b.neighborhood, b.city?.name)}
              </span>
            </p>
          )}
          {pickup ? (
            <p className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
              <MapPin className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
              <span>
                <span className="font-semibold">Delivery address</span>
                <br />
                {place(b.delivery_address_line, b.delivery_neighborhood, b.delivery_city?.name)}
              </span>
            </p>
          ) : null}
          <p className="grid grid-cols-[auto_minmax(0,1fr)] gap-2">
            <Phone className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />
            <span>
              <span className="font-semibold">{role === "provider" ? "Customer's phone" : "Your phone"}</span>
              <br />
              {role === "provider" ? (
                <a href={`tel:${b.contact_phone}`} className="underline">{formatPhone(b.contact_phone)}</a>
              ) : (
                formatPhone(b.contact_phone)
              )}
            </span>
          </p>
          {b.customer_note ? (
            <p>
              <span className="font-semibold">{role === "provider" ? "Customer's note" : "Your note"}</span>
              <br />
              {b.customer_note}
            </p>
          ) : null}
        </div>
      </section>

      <section className="mt-6" aria-labelledby="history-heading">
        <h2 id="history-heading" className="text-lg font-bold">History</h2>
        <ul className="mt-3 grid gap-2 text-sm">
          {b.events.map((e) => (
            <li key={e.id} className="flex justify-between gap-4">
              <span>
                {e.status === "requested" ? "Requested" : STATUS_LABEL[e.status]}
                <span className="text-muted-foreground"> · {e.actor_role === role ? "you" : e.actor_role === "admin" ? "BUSTOP" : e.actor_role}</span>
                {e.note ? <span className="block text-muted-foreground">{e.note}</span> : null}
              </span>
              <span className="shrink-0 text-muted-foreground">{formatDayTime(e.created_at, b.timezone)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
