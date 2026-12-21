import { useQuery } from "@tanstack/react-query";

import { BookingCard } from "@/components/bookings/BookingCard";
import { isOpen, providerBookingsQuery, type BookingSummary } from "@/lib/bookings";

function Group({ id, title, hint, bookings }: { id: string; title: string; hint?: string; bookings: BookingSummary[] }) {
  if (bookings.length === 0) return null;
  return (
    <section className="mt-8" aria-labelledby={id}>
      <h2 id={id} className="text-xl font-bold">
        {title} <span className="text-muted-foreground">({bookings.length})</span>
      </h2>
      {hint ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
      <div className="mt-3 grid gap-3">
        {bookings.map((b) => <BookingCard key={b.id} booking={b} as="provider" />)}
      </div>
    </section>
  );
}

export function ProviderBookings({ providerId }: { providerId: string }) {
  const { data: bookings } = useQuery(providerBookingsQuery(providerId));
  const requests = bookings?.filter((b) => b.status === "requested") ?? [];
  const active = (bookings?.filter((b) => isOpen(b.status) && b.status !== "requested") ?? []).reverse();
  const past = bookings?.filter((b) => !isOpen(b.status)) ?? [];

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 md:px-8 md:py-10">
      <h1 className="text-3xl font-extrabold md:text-4xl">Bookings</h1>
      <p className="mt-1 text-muted-foreground">Answer new requests and move each booking along as you work.</p>
      {bookings === undefined ? (
        <div className="mt-6 h-48 animate-pulse rounded-3xl bg-secondary" aria-label="Loading bookings" />
      ) : bookings.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-dashed p-8 text-center">
          <p className="text-lg font-semibold">No bookings yet</p>
          <p className="mt-1 text-muted-foreground">New requests appear here the moment a customer books you.</p>
        </div>
      ) : (
        <>
          <Group id="requests-heading" title="New requests" hint="Accept or decline so the customer isn't left waiting." bookings={requests} />
          <Group id="active-heading" title="Active" bookings={active} />
          <Group id="past-heading" title="Past" bookings={past} />
        </>
      )}
    </div>
  );
}
