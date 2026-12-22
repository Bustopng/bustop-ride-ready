import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BarChart3, MousePointerClick, ShieldCheck } from "lucide-react";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError, RouteNotFound } from "@/components/layout/RouteStates";
import { adPricesQuery, PLACEMENTS } from "@/lib/ads";
import { formatMoney } from "@/lib/pricing";

export const Route = createFileRoute("/advertise")({
  loader: ({ context }) => context.queryClient.ensureQueryData(adPricesQuery),
  head: () => ({
    meta: [
      { title: "Advertise on BUSTOP — reach customers ready to book" },
      { name: "description", content: "Promote your business or brand on BUSTOP with featured cards, banners, offers and sponsored search results, and see the bookings they bring." },
      { property: "og:title", content: "Advertise on BUSTOP" },
      { property: "og:description", content: "Featured cards, banners, offers and sponsored search results, with clear results." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdvertisePage,
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Page not found" />,
});

const points = [
  { icon: MousePointerClick, title: "Seen where people book", body: "Your ad appears on the home page, in categories and in search, clearly marked as sponsored." },
  { icon: BarChart3, title: "Real results", body: "See how many people viewed and tapped your ad, and the bookings that followed." },
  { icon: ShieldCheck, title: "Reviewed before it runs", body: "Every ad is checked by BUSTOP first. You pay only once it is approved." },
] as const;

function AdvertisePage() {
  const { data: prices } = useSuspenseQuery(adPricesQuery);
  return (
    <CustomerShell>
      <section className="bg-brand">
        <div className="mx-auto max-w-6xl px-4 py-10 md:py-16">
          <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.05] text-brand-foreground md:text-6xl">
            Advertise on BUSTOP
          </h1>
          <p className="mt-3 max-w-xl text-base text-brand-foreground/80 md:text-lg">
            Put your business or brand in front of customers who are ready to book a service.
          </p>
          <Link
            to="/ads"
            className="mt-6 inline-flex h-12 items-center justify-center rounded-full bg-primary px-7 font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Start advertising
          </Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-8 md:pt-12">
        <ul className="grid gap-3 md:grid-cols-3">
          {points.map((p) => (
            <li key={p.title} className="rounded-3xl bg-surface p-5">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <p.icon className="size-5" aria-hidden="true" />
              </span>
              <h2 className="mt-3 text-xl font-bold">{p.title}</h2>
              <p className="mt-1 text-muted-foreground">{p.body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 md:py-14">
        <h2 className="text-2xl font-bold md:text-3xl">Ad types and prices</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {PLACEMENTS.map((info) => {
            const price = prices.find((p) => p.placement === info.value);
            const onSale = price?.is_enabled && price.price_per_day_minor !== null;
            return (
              <li key={info.value} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 rounded-3xl border bg-card p-5 shadow-card">
                <div className="min-w-0">
                  <h3 className="text-lg font-bold">{info.label}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{info.where}</p>
                  <p className="mt-2 text-xs font-semibold text-muted-foreground">
                    {info.needsBusiness ? "For businesses listed on BUSTOP" : "For listed businesses and outside advertisers"}
                  </p>
                </div>
                <p className="text-right">
                  {onSale && price ? (
                    <>
                      <span className="block font-display text-xl font-extrabold">
                        {formatMoney(Number(price.price_per_day_minor), price.currency_code)}
                      </span>
                      <span className="block text-xs text-muted-foreground">a day</span>
                    </>
                  ) : (
                    <span className="text-sm font-semibold text-muted-foreground">Not on sale yet</span>
                  )}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </CustomerShell>
  );
}
