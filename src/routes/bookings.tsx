import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarCheck } from "lucide-react";

import { BookingCard } from "@/components/bookings/BookingCard";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { Button } from "@/components/ui/button";
import { useViewer } from "@/hooks/use-viewer";
import { isOpen, myBookingsQuery } from "@/lib/bookings";

export const Route = createFileRoute("/bookings")({
  head: () => ({
    meta: [
      { title: "Your bookings | BUSTOP" },
      { name: "description", content: "Track upcoming and past service bookings on BUSTOP." },
      { property: "og:title", content: "Your bookings | BUSTOP" },
      { property: "og:description", content: "Track upcoming and past service bookings on BUSTOP." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: BookingsPage,
});

function Empty({ title, body, to, cta, search }: { title: string; body: string; to: "/explore" | "/auth"; cta: string; search?: { redirect: string } }) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <div className="flex size-16 items-center justify-center rounded-3xl bg-brand-soft">
        <CalendarCheck className="size-7" aria-hidden="true" />
      </div>
      <h2 className="mt-6 text-2xl font-bold">{title}</h2>
      <p className="mt-2 max-w-sm text-muted-foreground">{body}</p>
      <Button asChild size="lg" className="mt-8 h-12 rounded-full px-8">
        {to === "/auth" ? <Link to="/auth" search={search ?? { redirect: "/bookings" }}>{cta}</Link> : <Link to="/explore">{cta}</Link>}
      </Button>
    </div>
  );
}

function BookingsPage() {
  const viewer = useViewer();
  const { data: bookings } = useQuery({ ...myBookingsQuery(viewer?.id ?? ""), enabled: Boolean(viewer) });
  const open = bookings?.filter((b) => isOpen(b.status)) ?? [];
  const past = bookings?.filter((b) => !isOpen(b.status)) ?? [];

  return (
    <CustomerShell>
      <div className="mx-auto max-w-2xl px-4 py-5 md:py-10">
        <h1 className="text-3xl font-extrabold md:text-4xl">Bookings</h1>
        {viewer === undefined || (viewer && bookings === undefined) ? (
          <div className="mt-6 h-48 animate-pulse rounded-3xl bg-secondary" aria-label="Loading your bookings" />
        ) : viewer === null ? (
          <Empty title="Sign in to see your bookings" body="Your upcoming and past bookings live here once you sign in." to="/auth" cta="Sign in or create account" />
        ) : bookings?.length === 0 ? (
          <Empty title="No bookings yet" body="Find a provider, pick a service and a time, and your booking will appear here." to="/explore" cta="Find a service" />
        ) : (
          <>
            {open.length > 0 ? (
              <section className="mt-6" aria-labelledby="open-heading">
                <h2 id="open-heading" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Active</h2>
                <div className="mt-3 grid gap-3">
                  {open.map((b) => <BookingCard key={b.id} booking={b} as="customer" />)}
                </div>
              </section>
            ) : null}
            {past.length > 0 ? (
              <section className="mt-8" aria-labelledby="past-heading">
                <h2 id="past-heading" className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Past</h2>
                <div className="mt-3 grid gap-3">
                  {past.map((b) => <BookingCard key={b.id} booking={b} as="customer" />)}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </CustomerShell>
  );
}
