import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarCheck, Home, Search, ShieldCheck, Store, Truck } from "lucide-react";
import { z } from "zod";

import { AdBanner, SponsoredOffers, SponsoredProviders } from "@/components/ads/AdSlots";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError, RouteNotFound } from "@/components/layout/RouteStates";
import { CategoryTile } from "@/components/marketplace/CategoryTile";
import { CitySelect } from "@/components/marketplace/CitySelect";
import { ProviderCard } from "@/components/marketplace/ProviderCard";
import { SearchForm } from "@/components/marketplace/SearchForm";
import { categoriesQuery, citiesQuery, providerSearchQuery } from "@/lib/marketplace";

const HOME_LIMIT = 6;

export const Route = createFileRoute("/")({
  validateSearch: z.object({ city: z.string().optional() }),
  loaderDeps: ({ search }) => ({ city: search.city }),
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(citiesQuery),
      context.queryClient.ensureQueryData(providerSearchQuery({ city: deps.city, limit: HOME_LIMIT })),
    ]);
  },
  head: () => ({
    meta: [
      { title: "BUSTOP — Book trusted services across Nigeria" },
      {
        name: "description",
        content:
          "Find, compare and book hair stylists, barbers, cleaners, plumbers, electricians and more. Visit a provider or get home service anywhere in Nigeria.",
      },
      { property: "og:title", content: "BUSTOP — Book trusted services across Nigeria" },
      {
        property: "og:description",
        content: "Visit a provider or get home service. Clear prices, trusted professionals.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Page not found" />,
});

const ways = [
  { where: "at_provider", icon: Store, title: "Visit a provider", body: "Salons, studios and shops near you" },
  { where: "at_customer", icon: Home, title: "Home service", body: "Professionals who come to you" },
  { where: "pickup_delivery", icon: Truck, title: "Pickup and delivery", body: "Collected, done and returned" },
] as const;

const steps = [
  { icon: Search, title: "Find", body: "Search or browse services and compare providers, prices and locations." },
  { icon: CalendarCheck, title: "Book", body: "Choose a time that suits you, at their place or yours." },
  { icon: ShieldCheck, title: "Relax", body: "Pay securely and confirm when the job is done." },
] as const;

function HomePage() {
  const { city } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: cities } = useSuspenseQuery(citiesQuery);
  const { data: featured } = useSuspenseQuery(providerSearchQuery({ city, limit: HOME_LIMIT }));

  const top = categories.filter((c) => c.parent_id === null);
  const cityName = cities.find((c) => c.slug === city)?.name;

  return (
    <CustomerShell>
      <section className="bg-brand">
        <div className="mx-auto max-w-6xl px-4 pb-10 pt-6 md:pb-16 md:pt-14">
          <CitySelect
            cities={cities}
            value={city}
            onChange={(slug) => void navigate({ to: ".", search: { city: slug } })}
            className="w-auto border-primary/15 bg-background/60"
          />
          <h1 className="mt-5 max-w-2xl text-4xl font-extrabold leading-[1.05] text-brand-foreground md:text-6xl">
            Get things done.
            <span className="mt-2 block font-display tracking-tight">
              <span className="text-[1.35em]">B</span>ustop.
            </span>
          </h1>
          <p className="mt-3 max-w-xl text-base text-brand-foreground/80 md:text-lg">
            Book trusted professionals and businesses{cityName ? ` in ${cityName}` : " across Nigeria"}. Go to
            them, or have them come to you.
          </p>
          <SearchForm filters={{ city }} className="mt-6 max-w-2xl" />
        </div>
      </section>

      <AdBanner city={city} className="mx-auto max-w-6xl px-4 pt-6 md:pt-10" />

      <section className="mx-auto max-w-6xl px-4 pt-8 md:pt-12">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold md:text-3xl">Browse services</h2>
          <Link to="/categories" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold">
            See all <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="no-scrollbar -mx-4 mt-4 flex snap-x gap-3 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-6 md:overflow-visible md:px-0">
          {top.slice(0, 12).map((c, i) => (
            <CategoryTile key={c.id} category={c} eager={i < 3} className="w-36 shrink-0 snap-start md:w-auto" />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-10 md:pt-14">
        <h2 className="text-2xl font-bold md:text-3xl">How would you like it done?</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {ways.map((w) => (
            <Link
              key={w.where}
              to="/explore"
              search={{ where: w.where, city }}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-card p-4 shadow-card transition-colors hover:bg-accent"
            >
              <span className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft">
                <w.icon className="size-6" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-lg font-bold">{w.title}</span>
                <span className="block text-sm text-muted-foreground">{w.body}</span>
              </span>
              <ArrowRight className="size-5 text-muted-foreground" aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <SponsoredProviders
        placement="featured_card"
        title="Featured businesses"
        city={city}
        className="mx-auto max-w-6xl px-4 pt-10 md:pt-14"
      />

      <section className="mx-auto max-w-6xl px-4 pt-10 md:pt-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-2xl font-bold md:text-3xl">
            {cityName ? `Providers in ${cityName}` : "Providers on BUSTOP"}
          </h2>
          <Link
            to="/explore"
            search={{ city }}
            className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold"
          >
            See all <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        {featured.providers.length > 0 ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.providers.map((p) => (
              <ProviderCard key={p.id} provider={p} />
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-3xl border border-dashed p-8 text-center">
            <p className="font-semibold">No providers in {cityName ?? "this city"} yet.</p>
            <p className="mt-1 text-sm text-muted-foreground">
              We're growing city by city.{" "}
              <Link to="/" className="font-semibold text-foreground underline">
                See all of Nigeria
              </Link>
            </p>
          </div>
        )}
      </section>

      <SponsoredOffers city={city} className="mx-auto max-w-6xl px-4 pt-10 md:pt-14" />

      <section className="mx-auto max-w-6xl px-4 pt-10 md:pt-14">
        <h2 className="text-2xl font-bold md:text-3xl">Popular cities</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {cities
            .filter((c) => c.isFeatured)
            .map((c) => (
              <Link
                key={c.slug}
                to="/explore"
                search={{ city: c.slug }}
                className="rounded-full border bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-accent"
              >
                {c.name}
              </Link>
            ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-10 md:pt-14">
        <h2 className="text-2xl font-bold md:text-3xl">How BUSTOP works</h2>
        <p className="mt-1 text-muted-foreground">Whatever you need done, there's a stop for it.</p>
        <ol className="mt-4 grid gap-3 md:grid-cols-3">
          {steps.map((s, i) => (
            <li key={s.title} className="rounded-3xl bg-surface p-5">
              <div className="flex items-center gap-3">
                <span className="flex size-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <s.icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="text-xl font-bold">
                  {i + 1}. {s.title}
                </h3>
              </div>
              <p className="mt-3 text-muted-foreground">{s.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 md:py-16">
        <div className="grid gap-5 rounded-[2rem] bg-primary p-6 text-primary-foreground md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:p-10">
          <div>
            <h2 className="text-2xl font-bold md:text-4xl">Do you offer a service?</h2>
            <p className="mt-2 max-w-xl text-primary-foreground/75">
              Whether you work alone or run a business with staff and branches, BUSTOP helps customers find
              and book you.
            </p>
          </div>
          <Link
            to="/provider"
            className="inline-flex h-12 items-center justify-center rounded-full bg-brand px-7 font-semibold text-brand-foreground transition-opacity hover:opacity-90"
          >
            List your business
          </Link>
        </div>
      </section>
    </CustomerShell>
  );
}
