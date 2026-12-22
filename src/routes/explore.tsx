import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Zap } from "lucide-react";
import { useState, type FormEvent } from "react";
import { z } from "zod";

import { SponsoredProviders } from "@/components/ads/AdSlots";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError, RouteNotFound } from "@/components/layout/RouteStates";
import { CitySelect } from "@/components/marketplace/CitySelect";
import { ProviderCard } from "@/components/marketplace/ProviderCard";
import { SearchForm } from "@/components/marketplace/SearchForm";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { WEEKDAYS, WEEK_ORDER } from "@/lib/hours";
import {
  categoriesQuery, citiesQuery, isSort, providerSearchQuery, SORTS,
} from "@/lib/marketplace";
import { parseMoneyInput } from "@/lib/pricing";
import { isLocationFilter, LOCATION_FILTERS } from "@/lib/service-location";
import { cn } from "@/lib/utils";

const ALL = "__all";

export const Route = createFileRoute("/explore")({
  validateSearch: z.object({
    q: z.string().optional(),
    category: z.string().optional(),
    city: z.string().optional(),
    where: z.string().optional(),
    sort: z.string().optional(),
    page: z.number().optional().catch(undefined),
    day: z.number().optional().catch(undefined),
    max: z.number().optional().catch(undefined),
    verified: z.boolean().optional().catch(undefined),
    instant: z.boolean().optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(citiesQuery),
      context.queryClient.ensureQueryData(providerSearchQuery(toSearchInput(deps))),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Explore services and providers | BUSTOP" },
      {
        name: "description",
        content:
          "Search and compare service providers across Nigeria by city, category, price and whether they come to you.",
      },
      { property: "og:title", content: "Explore services and providers | BUSTOP" },
      {
        property: "og:description",
        content: "Search and compare trusted service providers across Nigeria.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ExplorePage,
  errorComponent: RouteError,
  notFoundComponent: () => <RouteNotFound title="Page not found" />,
});

/** The URL keeps the budget as the visitor typed it; matching works in minor units. */
function toSearchInput<T extends { max?: number | undefined }>(search: T) {
  return { ...search, max: search.max === undefined ? undefined : (parseMoneyInput(String(search.max)) ?? undefined) };
}

function BudgetInput({ value, onChange }: { value: number | undefined; onChange: (max: number | undefined) => void }) {
  const [text, setText] = useState(value === undefined ? "" : String(value));
  function apply(e?: FormEvent) {
    e?.preventDefault();
    const minor = parseMoneyInput(text);
    const next = minor === null || minor <= 0 ? undefined : Number(text.replace(/[,\s]/g, ""));
    if (next === undefined) setText("");
    if (next !== value) onChange(next);
  }
  return (
    <form onSubmit={apply}>
      <input
        inputMode="decimal"
        aria-label="Maximum price"
        placeholder="Max price"
        value={text}
        maxLength={12}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => apply()}
        className="h-11 w-full rounded-full border bg-card px-4 text-sm font-medium outline-hidden placeholder:text-foreground focus-visible:ring-3 focus-visible:ring-ring md:w-36"
      />
    </form>
  );
}

function ExplorePage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: cities } = useSuspenseQuery(citiesQuery);
  const { data } = useSuspenseQuery(providerSearchQuery(toSearchInput(search)));

  const top = categories.filter((c) => c.parent_id === null);
  const where = isLocationFilter(search.where) ? search.where : undefined;
  const sort = isSort(search.sort) ? search.sort : "recommended";
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const day = search.day !== undefined && WEEKDAYS[search.day] ? search.day : undefined;
  const hasFilters = Boolean(
    search.q || search.category || search.city || where || day !== undefined || search.max || search.verified || search.instant,
  );
  const toggles = [
    { key: "instant" as const, label: "Same-day", icon: Zap, active: search.instant === true },
    { key: "verified" as const, label: "Verified only", icon: BadgeCheck, active: search.verified === true },
  ];

  return (
    <CustomerShell>
      <div className="mx-auto max-w-6xl px-4 py-5 md:py-10">
        <h1 className="text-3xl font-extrabold md:text-4xl">Explore</h1>
        <SearchForm
          key={search.q ?? ""}
          initial={search.q ?? ""}
          filters={{
            city: search.city, category: search.category, where: search.where, sort: search.sort,
            day: search.day, max: search.max, verified: search.verified, instant: search.instant,
          }}
          className="mt-4 max-w-2xl"
        />

        <div className="mt-4 grid grid-cols-2 gap-2 md:flex md:flex-wrap">
          <CitySelect
            cities={cities}
            value={search.city}
            onChange={(city) => void navigate({ to: ".", search: (prev) => ({ ...prev, city, page: undefined }) })}
            className="md:w-48"
          />
          <Select
            value={search.category ?? ALL}
            onValueChange={(v) =>
              void navigate({
                to: ".",
                search: (prev) => ({ ...prev, category: v === ALL ? undefined : v, page: undefined }),
              })
            }
          >
            <SelectTrigger aria-label="Category" className="h-11 rounded-full bg-card px-4 font-medium md:w-56">
              <SelectValue>{categories.find((c) => c.slug === search.category)?.name ?? "All services"}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All services</SelectItem>
              {top.map((c) => (
                <SelectItem key={c.slug} value={c.slug}>
                  {c.name}
                </SelectItem>
              ))}
              {search.category && !top.some((c) => c.slug === search.category)
                ? categories
                    .filter((c) => c.slug === search.category)
                    .map((c) => (
                      <SelectItem key={c.slug} value={c.slug}>
                        {c.name}
                      </SelectItem>
                    ))
                : null}
            </SelectContent>
          </Select>
          <Select
            value={sort}
            onValueChange={(v) =>
              void navigate({ to: ".", search: (prev) => ({ ...prev, sort: v, page: undefined }) })
            }
          >
            <SelectTrigger aria-label="Sort by" className="h-11 rounded-full bg-card px-4 font-medium md:w-44">
              <SelectValue>{SORTS.find((x) => x.value === sort)?.label}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {SORTS.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={day === undefined ? ALL : String(day)}
            onValueChange={(v) =>
              void navigate({
                to: ".",
                search: (prev) => ({ ...prev, day: v === ALL ? undefined : Number(v), page: undefined }),
              })
            }
          >
            <SelectTrigger aria-label="Day" className="h-11 rounded-full bg-card px-4 font-medium md:w-40">
              <SelectValue>{day === undefined ? "Any day" : WEEKDAYS[day]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Any day</SelectItem>
              {WEEK_ORDER.map((d) => (
                <SelectItem key={d} value={String(d)}>
                  {WEEKDAYS[d]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <BudgetInput
            key={search.max ?? "none"}
            value={search.max}
            onChange={(max) => void navigate({ to: ".", search: (prev) => ({ ...prev, max, page: undefined }) })}
          />
        </div>

        <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0" role="group" aria-label="Where the service happens">
          {LOCATION_FILTERS.map((f) => {
            const active = where === f.value;
            return (
              <Link
                key={f.value}
                to="."
                from={Route.fullPath}
                search={(prev) => ({ ...prev, where: active ? undefined : f.value, page: undefined })}
                aria-pressed={active}
                className={cn(
                  "shrink-0 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors",
                  active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
                )}
              >
                {f.label}
              </Link>
            );
          })}
          {toggles.map((t) => (
            <Link
              key={t.key}
              to="."
              from={Route.fullPath}
              search={(prev) => ({ ...prev, [t.key]: t.active ? undefined : true, page: undefined })}
              aria-pressed={t.active}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors",
                t.active ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
              )}
            >
              <t.icon className="size-4" aria-hidden="true" /> {t.label}
            </Link>
          ))}
        </div>

        {data.page === 1 ? (
          <SponsoredProviders
            placement="sponsored_search"
            title="Sponsored results"
            category={search.category}
            city={search.city}
            q={search.q}
            limit={2}
            className="mt-6"
          />
        ) : null}

        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground" data-testid="result-count">
            {data.total} {data.total === 1 ? "provider" : "providers"} found
          </p>
          {hasFilters ? (
            <Link to="/explore" className="text-sm font-semibold underline">
              Clear filters
            </Link>
          ) : null}
        </div>

        {data.providers.length > 0 ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.providers.map((p, i) => (
              <ProviderCard key={p.id} provider={p} eager={i < 2} />
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-3xl border border-dashed p-10 text-center">
            <p className="text-lg font-semibold">No providers match yet</p>
            <p className="mt-1 text-muted-foreground">
              Try a different city, day or budget, or clear your filters.
            </p>
          </div>
        )}

        {pages > 1 ? (
          <nav aria-label="Pages" className="mt-8 flex items-center justify-center gap-3">
            {data.page > 1 ? (
              <Link
                to="."
                from={Route.fullPath}
                search={(prev) => ({ ...prev, page: data.page - 1 })}
                className="rounded-full border bg-card px-5 py-2.5 text-sm font-semibold hover:bg-accent"
              >
                Previous
              </Link>
            ) : null}
            <span className="text-sm text-muted-foreground">
              Page {data.page} of {pages}
            </span>
            {data.page < pages ? (
              <Link
                to="."
                from={Route.fullPath}
                search={(prev) => ({ ...prev, page: data.page + 1 })}
                className="rounded-full border bg-card px-5 py-2.5 text-sm font-semibold hover:bg-accent"
              >
                Next
              </Link>
            ) : null}
          </nav>
        ) : null}
      </div>
    </CustomerShell>
  );
}
