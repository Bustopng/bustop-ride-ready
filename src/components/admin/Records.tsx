import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useState } from "react";

import { EmptyList, ListControls, LoadFailed, NoteAction, Pager, Pill, shortDate, useOpsAction, type ListProps } from "@/components/admin/shared";
import { ConfirmButton, LoadingBlock } from "@/components/ads/shared";
import { Button } from "@/components/ui/button";
import {
  adminCancelBooking, canAdminCancel, canShowProvider, opsBookingDetailQuery, opsBookingsQuery, opsPeopleQuery, opsProvidersQuery,
  providerActions, setAdministrator, setProviderState, type OpsBooking, type OpsPerson, type OpsProvider,
} from "@/lib/admin";
import { MODE_LABEL, STATUS_LABEL } from "@/lib/bookings";
import { formatDayTime } from "@/lib/datetime";
import { formatMoney } from "@/lib/pricing";

const card = "rounded-3xl border bg-card p-4 shadow-card";

// ---------- Businesses ----------

const PROVIDER_FILTERS = [
  { value: "all", label: "All" },
  { value: "unverified", label: "Not verified" },
  { value: "verified", label: "Verified" },
  { value: "hidden", label: "Hidden" },
  { value: "sample", label: "Sample listings" },
] as const;

export function Businesses(props: ListProps) {
  const { data, isPending, isError } = useQuery(opsProvidersQuery({ q: props.q, filter: props.filter, page: props.page }));
  return (
    <section aria-label="Businesses">
      <ListControls {...props} searchLabel="Search by business, owner or email" filters={PROVIDER_FILTERS} />
      {isError ? <LoadFailed /> : isPending ? <div className="mt-4"><LoadingBlock label="Loading businesses" /></div> : data.rows.length === 0 ? (
        <EmptyList>No businesses match.</EmptyList>
      ) : (
        <>
          <p className="mt-4 text-sm text-muted-foreground">{data.total} {data.total === 1 ? "business" : "businesses"}</p>
          <ul className="mt-3 grid grid-cols-1 gap-3">
            {data.rows.map((p) => <BusinessCard key={p.id} p={p} />)}
          </ul>
          <Pager {...props} total={data.total} />
        </>
      )}
    </section>
  );
}

function BusinessCard({ p }: { p: OpsProvider }) {
  const act = useOpsAction(setProviderState, "Saved");
  const actions = providerActions(p);
  return (
    <li className={card} data-testid="business-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-bold">{p.display_name}</h3>
          <p className="text-sm text-muted-foreground">
            {p.provider_type === "business" ? "Business" : "Individual"} · {p.city_name}{p.category_name ? ` · ${p.category_name}` : ""}
          </p>
        </div>
        {p.is_active ? (
          <Link to="/providers/$slug" params={{ slug: p.slug }} className="shrink-0 text-sm font-semibold underline">View page</Link>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {p.is_verified ? <Pill tone="good">Verified</Pill> : <Pill>Not verified</Pill>}
        {p.is_active ? <Pill tone="good">Visible to customers</Pill> : <Pill tone="warn">Hidden</Pill>}
        {p.is_sample ? <Pill tone="soft">Sample listing</Pill> : null}
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
        <div className="min-w-0"><dt className="inline text-muted-foreground">Owner: </dt><dd className="inline break-words font-medium">{p.owner_name ?? "No owner account yet"}</dd></div>
        <div className="min-w-0"><dt className="inline text-muted-foreground">Email: </dt><dd className="inline break-all font-medium">{p.owner_email ?? "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">Phone: </dt><dd className="inline font-medium">{p.phone ?? "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">Joined: </dt><dd className="inline font-medium">{shortDate(p.created_at)}</dd></div>
        <div><dt className="inline text-muted-foreground">Services on offer: </dt><dd className="inline font-medium">{p.service_count}</dd></div>
        <div><dt className="inline text-muted-foreground">Bookings: </dt><dd className="inline font-medium">{p.booking_count}</dd></div>
        <div><dt className="inline text-muted-foreground">Rating: </dt><dd className="inline font-medium">{p.rating_count > 0 ? `${Number(p.rating_avg).toFixed(1)} from ${p.rating_count}` : "No reviews yet"}</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        {actions.includes("verify") ? (
          <ConfirmButton
            trigger="Mark as verified"
            title={`Verify ${p.display_name}?`}
            description="Only do this once the business’s identity and details have really been checked. Customers will see the verified badge."
            confirmLabel="Mark as verified"
            disabled={act.isPending}
            onConfirm={() => act.mutate({ providerId: p.id, action: "verify" })}
          />
        ) : null}
        {actions.includes("unverify") ? (
          <ConfirmButton
            trigger="Remove verification"
            title={`Remove the verified badge from ${p.display_name}?`}
            description="Customers will no longer see the verified badge on this business."
            confirmLabel="Remove verification"
            disabled={act.isPending}
            onConfirm={() => act.mutate({ providerId: p.id, action: "unverify" })}
          />
        ) : null}
        {actions.includes("hide") ? (
          <NoteAction
            label="Hide from customers"
            title={`Hide ${p.display_name}?`}
            description="Customers won’t find or book this business until you show it again. The owner is told the reason."
            noteLabel="Reason"
            confirmLabel="Hide business"
            disabled={act.isPending}
            onConfirm={(note) => act.mutate({ providerId: p.id, action: "hide", note })}
          />
        ) : null}
        {actions.includes("show") ? (
          <Button variant="outline" className="h-11 rounded-full" disabled={act.isPending || !canShowProvider(p)} onClick={() => act.mutate({ providerId: p.id, action: "show" })}>
            Show to customers
          </Button>
        ) : null}
      </div>
      {actions.includes("show") && !canShowProvider(p) ? (
        <p className="mt-2 text-sm text-muted-foreground">It can be shown once it has at least one service customers can book.</p>
      ) : null}
    </li>
  );
}

// ---------- People ----------

const PEOPLE_FILTERS = [
  { value: "all", label: "Everyone" },
  { value: "owners", label: "Business owners" },
  { value: "admins", label: "Administrators" },
] as const;

export function People(props: ListProps & { viewerId: string }) {
  const { data, isPending, isError } = useQuery(opsPeopleQuery({ q: props.q, filter: props.filter, page: props.page }));
  return (
    <section aria-label="People">
      <ListControls {...props} searchLabel="Search by name, email or phone" filters={PEOPLE_FILTERS} />
      {isError ? <LoadFailed /> : isPending ? <div className="mt-4"><LoadingBlock label="Loading people" /></div> : data.rows.length === 0 ? (
        <EmptyList>Nobody matches.</EmptyList>
      ) : (
        <>
          <p className="mt-4 text-sm text-muted-foreground">{data.total} {data.total === 1 ? "person" : "people"}</p>
          <ul className="mt-3 grid grid-cols-1 gap-3">
            {data.rows.map((p) => <PersonCard key={p.id} p={p} isSelf={p.id === props.viewerId} />)}
          </ul>
          <Pager {...props} total={data.total} />
        </>
      )}
    </section>
  );
}

function PersonCard({ p, isSelf }: { p: OpsPerson; isSelf: boolean }) {
  const act = useOpsAction(setAdministrator, "Saved");
  const name = p.full_name || "No name given";
  return (
    <li className={card} data-testid="person-card">
      <h3 className="truncate font-display text-lg font-bold">{name}{isSelf ? " (you)" : ""}</h3>
      <div className="mt-2 flex flex-wrap gap-2">
        {p.is_admin ? <Pill tone="soft">Administrator</Pill> : null}
        {p.provider_name ? <Pill>Business owner</Pill> : null}
        {p.email_confirmed ? null : <Pill tone="warn">Email not confirmed</Pill>}
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
        <div className="min-w-0"><dt className="inline text-muted-foreground">Email: </dt><dd className="inline break-all font-medium">{p.email ?? "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">Phone: </dt><dd className="inline font-medium">{p.phone ?? "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">City: </dt><dd className="inline font-medium">{p.city_name ?? "—"}</dd></div>
        <div><dt className="inline text-muted-foreground">Bookings made: </dt><dd className="inline font-medium">{p.booking_count}</dd></div>
        <div><dt className="inline text-muted-foreground">Joined: </dt><dd className="inline font-medium">{shortDate(p.created_at)}</dd></div>
        <div><dt className="inline text-muted-foreground">Last signed in: </dt><dd className="inline font-medium">{shortDate(p.last_sign_in_at)}</dd></div>
        {p.provider_name ? (
          <div className="min-w-0 sm:col-span-2"><dt className="inline text-muted-foreground">Business: </dt><dd className="inline break-words font-medium">{p.provider_name}</dd></div>
        ) : null}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        {p.is_admin ? (
          <ConfirmButton
            trigger="Remove administrator access"
            title={`Remove administrator access from ${name}?`}
            description="They will no longer be able to open the administration area."
            confirmLabel="Remove access"
            disabled={act.isPending || isSelf}
            onConfirm={() => act.mutate({ userId: p.id, grant: false })}
          />
        ) : (
          <ConfirmButton
            trigger="Make administrator"
            title={`Make ${name} an administrator?`}
            description="They will be able to manage every business, person, booking and ad on BUSTOP. Only give this to people on your team."
            confirmLabel="Make administrator"
            disabled={act.isPending || !p.email_confirmed}
            onConfirm={() => act.mutate({ userId: p.id, grant: true })}
          />
        )}
      </div>
    </li>
  );
}

// ---------- Bookings ----------

const BOOKING_FILTERS = [
  { value: "all", label: "All" },
  { value: "open", label: "In progress" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled or declined" },
] as const;

export function Bookings(props: ListProps) {
  const { data, isPending, isError } = useQuery(opsBookingsQuery({ q: props.q, filter: props.filter, page: props.page }));
  return (
    <section aria-label="Bookings">
      <ListControls {...props} searchLabel="Search by reference, customer, business or service" filters={BOOKING_FILTERS} />
      {isError ? <LoadFailed /> : isPending ? <div className="mt-4"><LoadingBlock label="Loading bookings" /></div> : data.rows.length === 0 ? (
        <EmptyList>No bookings match.</EmptyList>
      ) : (
        <>
          <p className="mt-4 text-sm text-muted-foreground">{data.total} {data.total === 1 ? "booking" : "bookings"}</p>
          <ul className="mt-3 grid grid-cols-1 gap-3">
            {data.rows.map((b) => <BookingCard key={b.id} b={b} />)}
          </ul>
          <Pager {...props} total={data.total} />
        </>
      )}
    </section>
  );
}

function BookingCard({ b }: { b: OpsBooking }) {
  const [open, setOpen] = useState(false);
  const cancel = useOpsAction(adminCancelBooking, "Booking cancelled");
  const finished = !canAdminCancel(b.status);
  return (
    <li className={card} data-testid="booking-card">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-bold">{b.service_name}</h3>
          <p className="text-sm text-muted-foreground">{b.reference}</p>
        </div>
        <Pill tone={b.status === "completed" ? "good" : finished ? "warn" : "soft"}>{STATUS_LABEL[b.status]}</Pill>
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
        <div className="min-w-0"><dt className="inline text-muted-foreground">Customer: </dt><dd className="inline break-words font-medium">{b.customer_name} · {b.contact_phone}</dd></div>
        <div className="min-w-0"><dt className="inline text-muted-foreground">Business: </dt><dd className="inline break-words font-medium">{b.provider_name}</dd></div>
        <div><dt className="inline text-muted-foreground">When: </dt><dd className="inline font-medium">{formatDayTime(b.scheduled_start, b.timezone)}</dd></div>
        <div><dt className="inline text-muted-foreground">Where: </dt><dd className="inline font-medium">{MODE_LABEL[b.location_mode]}</dd></div>
        <div><dt className="inline text-muted-foreground">Price: </dt><dd className="inline font-medium">{b.total_minor === null ? "Not set yet" : formatMoney(Number(b.total_minor), b.currency_code)}</dd></div>
        <div><dt className="inline text-muted-foreground">Booked: </dt><dd className="inline font-medium">{shortDate(b.created_at)}</dd></div>
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" className="h-11 rounded-full" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? "Hide details" : "Details and history"}
        </Button>
        {finished ? null : (
          <NoteAction
            label="Cancel booking"
            title={`Cancel booking ${b.reference}?`}
            description="The customer and the business are both told, with your reason. This can’t be undone."
            noteLabel="Reason"
            confirmLabel="Cancel booking"
            disabled={cancel.isPending}
            onConfirm={(reason) => cancel.mutate({ bookingId: b.id, reason })}
          />
        )}
      </div>
      {open ? <BookingDetail bookingId={b.id} timezone={b.timezone} /> : null}
    </li>
  );
}

function BookingDetail({ bookingId, timezone }: { bookingId: string; timezone: string }) {
  const { data, isPending, isError } = useQuery(opsBookingDetailQuery(bookingId));
  if (isError) return <p role="alert" className="mt-4 text-sm font-semibold">We couldn’t load the details. Please try again.</p>;
  if (isPending) return <p className="mt-4 text-sm text-muted-foreground" role="status">Loading details…</p>;
  const address = [data.address_line, data.neighborhood].filter(Boolean).join(", ");
  const delivery = [data.delivery_address_line, data.delivery_neighborhood].filter(Boolean).join(", ");
  return (
    <div className="mt-4 rounded-2xl bg-surface p-4 text-sm">
      {address ? <p><span className="text-muted-foreground">Address: </span>{address}</p> : null}
      {delivery ? <p><span className="text-muted-foreground">Delivery address: </span>{delivery}</p> : null}
      {data.customer_note ? <p><span className="text-muted-foreground">Customer’s note: </span>{data.customer_note}</p> : null}
      {data.provider_note ? <p><span className="text-muted-foreground">Business’s note: </span>{data.provider_note}</p> : null}
      <h4 className="mt-3 font-semibold">History</h4>
      <ol className="mt-1 grid grid-cols-1 gap-1">
        {data.events.map((e) => (
          <li key={e.id}>
            <span className="font-medium">{STATUS_LABEL[e.status]}</span>
            <span className="text-muted-foreground"> · {e.actor_role === "admin" ? "BUSTOP" : e.actor_role} · {formatDayTime(e.created_at, timezone)}</span>
            {e.note ? <span className="block text-muted-foreground">“{e.note}”</span> : null}
          </li>
        ))}
      </ol>
    </div>
  );
}
