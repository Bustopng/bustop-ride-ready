import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, isNotFound, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, Clock, Zap } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Field, FormError, inputClass, OptionSelect } from "@/components/forms/Field";
import { attributeBooking, lastAdClick, recordAdEvent } from "@/lib/ad-tracking";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { Button } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";
import { rememberPhone } from "@/lib/account";
import {
  bookableServiceQuery, createBooking, MODE_LABEL, slotsQuery, type BookableService, type LocationMode,
} from "@/lib/bookings";
import { formatClock, upcomingDays } from "@/lib/datetime";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { durationLabel, formatMoney, priceLabel } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/book/$serviceId")({
  head: () => ({ meta: [{ title: "Book a service | BUSTOP" }, { name: "robots", content: "noindex" }] }),
  component: BookPage,
});

function Message({ title, body }: { title: string; body: string }) {
  return (
    <CustomerShell>
      <div className="mx-auto max-w-md px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-muted-foreground">{body}</p>
        <Button asChild size="lg" className="mt-8 h-12 rounded-full px-8">
          <Link to="/explore">Find a service</Link>
        </Button>
      </div>
    </CustomerShell>
  );
}

function BookPage() {
  const { serviceId } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const viewer = useViewer();
  const { data: service, error } = useQuery({ ...bookableServiceQuery(serviceId), retry: false });

  if (error) {
    return isNotFound(error) || /uuid/i.test(error.message) ? (
      <Message title="This service isn't available" body="It may have been removed or hidden by the provider." />
    ) : (
      <Message title="Something went wrong" body="We couldn't load this service. Please try again." />
    );
  }
  if (!service || !viewer) {
    return (
      <CustomerShell>
        <div className="mx-auto mt-10 h-64 max-w-md animate-pulse rounded-3xl bg-secondary" aria-label="Loading" />
      </CustomerShell>
    );
  }
  if (service.provider.is_sample || !service.provider.owner_user_id) {
    return <Message title="This is a sample listing" body="Sample listings show how providers appear on BUSTOP and can't be booked." />;
  }
  if (service.provider.owner_user_id === userId) {
    return <Message title="This is your own service" body="Customers book it from your public page." />;
  }
  return <BookingForm key={service.id} service={service} userId={userId} initialPhone={formatPhone(viewer.phone)} />;
}

function BookingForm({ service, userId, initialPhone }: { service: BookableService; userId: string; initialPhone: string }) {
  const provider = service.provider;
  const timeZone = provider.country.timezone;
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const modes: LocationMode[] =
    service.service_location_type === "both"
      ? ["at_provider", "at_customer"]
      : [service.service_location_type];
  const [mode, setMode] = useState<LocationMode>(modes[0] ?? "at_provider");
  const instant = service.booking_type === "instant";
  const travels = mode !== "at_provider";

  const days = upcomingDays(timeZone, 14);
  const [day, setDay] = useState(days[0]?.key ?? "");
  const [slot, setSlot] = useState<string | null>(null);
  const { data: slots } = useQuery({ ...slotsQuery(service.id, day), enabled: !instant && Boolean(day) });

  const branches = provider.branches.filter((b) => b.is_active).sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
  const [branch, setBranch] = useState(branches[0]?.id ?? "");

  // Where the provider travels: their listed areas, or their home city when none are listed.
  const cityOptions =
    provider.areas.length > 0
      ? [...new Map(provider.areas.map((a) => [a.city.slug, { value: a.city.slug, label: a.city.name }])).values()]
      : [{ value: provider.city.slug, label: provider.city.name }];
  const [city, setCity] = useState(cityOptions[0]?.value ?? "");
  const [neighborhood, setNeighborhood] = useState("");
  const [address, setAddress] = useState("");
  const [sameDelivery, setSameDelivery] = useState(true);
  const [dCity, setDCity] = useState(cityOptions[0]?.value ?? "");
  const [dNeighborhood, setDNeighborhood] = useState("");
  const [dAddress, setDAddress] = useState("");
  const [phone, setPhone] = useState(initialPhone);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Shown as a guide; the amounts on the booking are worked out again when it is created.
  const amount =
    service.pricing_model === "fixed"
      ? service.price_minor
      : service.pricing_model === "hourly" && service.price_minor !== null && service.duration_minutes
        ? Math.round((service.price_minor * service.duration_minutes) / 60)
        : null;
  const area = provider.areas.find((a) => a.city.slug === city);
  const travelFee = travels ? (area?.travel_fee_minor ?? provider.travel_fee_minor ?? 0) : 0;
  const duration = durationLabel(service.duration_minutes);

  // Opening the booking form after tapping an ad for this business counts as a follow-up for that ad.
  useEffect(() => {
    const campaignId = lastAdClick(provider.slug);
    if (campaignId) void recordAdEvent(campaignId, "engagement");
  }, [provider.slug]);

  const create = useMutation({
    mutationFn: createBooking,
    onSuccess: async (id, input) => {
      if (!initialPhone) {
        // Saving the number for next time must never get in the way of the booking itself.
        await rememberPhone(userId, input.phone).catch(() => undefined);
        await queryClient.invalidateQueries({ queryKey: ["viewer"] });
      }
      // Credits the booking to an ad the customer tapped, if there was one. Never blocks the booking.
      await attributeBooking(id);
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      void navigate({ to: "/bookings/$bookingId", params: { bookingId: id } });
    },
    onError: async (e) => {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setSlot(null);
      await queryClient.invalidateQueries({ queryKey: ["bookings", "slots"] });
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!instant && !slot) return setError("Choose a time.");
    if (travels && (!city || !address.trim())) return setError("Add your city and address.");
    if (mode === "pickup_delivery" && !sameDelivery && (!dCity || !dAddress.trim())) {
      return setError("Add the delivery city and address.");
    }
    const e164 = normalizePhone(phone, provider.country.phone_code);
    if (!e164) return setError("Enter a phone number the provider can reach you on.");
    create.mutate({
      serviceId: service.id,
      mode,
      start: instant ? null : slot,
      phone: e164,
      citySlug: travels ? city : null,
      neighborhood: travels ? neighborhood.trim() || null : null,
      addressLine: travels ? address.trim() : null,
      deliveryCitySlug: mode === "pickup_delivery" && !sameDelivery ? dCity : null,
      deliveryNeighborhood: mode === "pickup_delivery" && !sameDelivery ? dNeighborhood.trim() || null : null,
      deliveryAddressLine: mode === "pickup_delivery" && !sameDelivery ? dAddress.trim() : null,
      note: note.trim() || null,
      branchId: mode === "at_provider" && branch ? branch : null,
    });
  }

  const chip = "rounded-2xl border px-3 py-2.5 text-sm font-semibold transition-colors";
  const chipOn = "border-primary bg-primary text-primary-foreground";
  const chipOff = "bg-card hover:bg-accent";

  return (
    <CustomerShell>
      <form onSubmit={onSubmit} noValidate className="mx-auto grid max-w-2xl gap-6 px-4 py-5 md:py-10">
        <div>
          <Link to="/providers/$slug" params={{ slug: provider.slug }} className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground">
            <ChevronLeft className="size-4" aria-hidden="true" /> {provider.display_name}
          </Link>
          <h1 className="mt-2 text-3xl font-extrabold md:text-4xl">{service.pricing_model === "quote" ? "Request" : "Book"} {service.name}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
            <span className="font-display font-bold text-foreground">{priceLabel(service)}</span>
            {duration ? (
              <span className="inline-flex items-center gap-1 text-sm">
                <Clock className="size-4" aria-hidden="true" /> {duration}
              </span>
            ) : null}
          </p>
        </div>

        {modes.length > 1 ? (
          <fieldset>
            <legend className="text-lg font-bold">Where?</legend>
            <div className="mt-3 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Where the service happens">
              {modes.map((m) => (
                <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)} className={cn(chip, mode === m ? chipOn : chipOff)}>
                  {m === "at_provider" ? "I'll visit" : MODE_LABEL[m]}
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="rounded-2xl bg-surface p-4 text-sm font-semibold">{MODE_LABEL[mode]}</p>
        )}

        {mode === "at_provider" ? (
          branches.length > 1 ? (
            <Field label="Branch" htmlFor="bk-branch">
              <OptionSelect
                id="bk-branch"
                value={branch}
                onChange={setBranch}
                placeholder="Choose a branch"
                options={branches.map((b) => ({ value: b.id, label: `${b.name}, ${b.neighborhood ?? b.city.name}` }))}
              />
            </Field>
          ) : (
            <p className="text-sm text-muted-foreground">
              At {[branches[0]?.address_line ?? provider.address_line, branches[0]?.neighborhood ?? provider.neighborhood, provider.city.name].filter(Boolean).join(", ")}
            </p>
          )
        ) : null}

        <section aria-labelledby="when-heading">
          <h2 id="when-heading" className="text-lg font-bold">{mode === "pickup_delivery" ? "Pickup time" : "When?"}</h2>
          {instant ? (
            <p className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-brand-soft p-4 text-sm font-semibold">
              <Zap className="size-4" aria-hidden="true" /> As soon as possible. The provider replies with when they can come.
            </p>
          ) : (
            <>
              <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4" role="radiogroup" aria-label="Date">
                {days.map((d) => (
                  <button
                    key={d.key}
                    type="button"
                    role="radio"
                    aria-checked={day === d.key}
                    aria-label={`${d.weekday} ${d.day} ${d.month}`}
                    onClick={() => {
                      setDay(d.key);
                      setSlot(null);
                    }}
                    className={cn("flex w-16 shrink-0 flex-col items-center rounded-2xl border py-2.5 transition-colors", day === d.key ? chipOn : chipOff)}
                  >
                    <span className="text-xs font-medium opacity-80">{d.weekday}</span>
                    <span className="font-display text-xl font-bold">{d.day}</span>
                    <span className="text-xs font-medium opacity-80">{d.month}</span>
                  </button>
                ))}
              </div>
              {slots === undefined ? (
                <div className="mt-3 h-24 animate-pulse rounded-2xl bg-secondary" aria-label="Loading times" />
              ) : slots.length === 0 ? (
                <p className="mt-3 rounded-2xl border border-dashed p-5 text-center text-sm text-muted-foreground">
                  No times left on this day. Try another day.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Time">
                  {slots.map((s) => (
                    <button key={s} type="button" role="radio" aria-checked={slot === s} onClick={() => setSlot(s)} className={cn(chip, slot === s ? chipOn : chipOff)}>
                      {formatClock(s, timeZone)}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        {travels ? (
          <section className="grid gap-4" aria-labelledby="address-heading">
            <h2 id="address-heading" className="text-lg font-bold">{mode === "pickup_delivery" ? "Pickup address" : "Your address"}</h2>
            <Field label="City" htmlFor="bk-city">
              <OptionSelect id="bk-city" value={city} onChange={setCity} placeholder="Choose a city" options={cityOptions} />
            </Field>
            <Field label="Neighbourhood" htmlFor="bk-neighborhood">
              <input id="bk-neighborhood" value={neighborhood} onChange={(e) => setNeighborhood(e.target.value)} maxLength={120} className={inputClass} />
            </Field>
            <Field label="Street address" htmlFor="bk-address">
              <input id="bk-address" value={address} onChange={(e) => setAddress(e.target.value)} maxLength={200} autoComplete="street-address" className={inputClass} />
            </Field>
            {mode === "pickup_delivery" ? (
              <>
                <label className="flex items-center gap-3 rounded-2xl bg-surface p-4 font-semibold">
                  <input type="checkbox" checked={sameDelivery} onChange={(e) => setSameDelivery(e.target.checked)} className="size-5 accent-primary" />
                  Deliver back to the same address
                </label>
                {sameDelivery ? null : (
                  <>
                    <Field label="Delivery city" htmlFor="bk-dcity">
                      <OptionSelect id="bk-dcity" value={dCity} onChange={setDCity} placeholder="Choose a city" options={cityOptions} />
                    </Field>
                    <Field label="Delivery neighbourhood" htmlFor="bk-dneighborhood">
                      <input id="bk-dneighborhood" value={dNeighborhood} onChange={(e) => setDNeighborhood(e.target.value)} maxLength={120} className={inputClass} />
                    </Field>
                    <Field label="Delivery street address" htmlFor="bk-daddress">
                      <input id="bk-daddress" value={dAddress} onChange={(e) => setDAddress(e.target.value)} maxLength={200} className={inputClass} />
                    </Field>
                  </>
                )}
              </>
            ) : null}
          </section>
        ) : null}

        <section className="grid gap-4" aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="text-lg font-bold">Your details</h2>
          <Field label="Phone number" htmlFor="bk-phone" hint="Shared with the provider for this booking only.">
            <input id="bk-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} className={inputClass} />
          </Field>
          <Field label="Note for the provider" htmlFor="bk-note" hint="Optional. Anything they should know.">
            <textarea id="bk-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} className={`${inputClass} h-auto py-3`} />
          </Field>
        </section>

        <section className="rounded-3xl border bg-card p-5 shadow-card" aria-labelledby="summary-heading">
          <h2 id="summary-heading" className="text-lg font-bold">Summary</h2>
          <dl className="mt-3 grid gap-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{service.name}</dt>
              <dd className="font-semibold">{amount === null ? priceLabel(service) : formatMoney(amount, service.currency_code)}</dd>
            </div>
            {travels && travelFee > 0 ? (
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">{mode === "pickup_delivery" ? "Pickup and delivery fee" : "Travel fee"}</dt>
                <dd className="font-semibold">{formatMoney(travelFee, service.currency_code)}</dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4 border-t pt-2 text-base">
              <dt className="font-bold">Total</dt>
              <dd className="font-display font-bold">
                {amount === null ? "Provider sends a price" : formatMoney(amount + travelFee, service.currency_code)}
              </dd>
            </div>
          </dl>
          <p className="mt-3 text-sm text-muted-foreground">
            {amount === null
              ? "The provider replies with a price. Your booking is confirmed only after you accept it."
              : "The provider confirms your request."}{" "}
            No payment is taken on BUSTOP yet.
          </p>
        </section>

        <FormError message={error} />
        <Button type="submit" disabled={create.isPending} className="h-14 rounded-full text-base">
          {create.isPending ? "Sending…" : amount === null ? "Request a price" : "Request booking"}
        </Button>
      </form>
    </CustomerShell>
  );
}
