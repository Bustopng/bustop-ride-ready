import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError, RouteNotFound } from "@/components/layout/RouteStates";
import { CitySelect } from "@/components/marketplace/CitySelect";
import { ProviderCard } from "@/components/marketplace/ProviderCard";
import { SearchForm } from "@/components/marketplace/SearchForm";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  categoriesQuery, citiesQuery, isSort, providerSearchQuery, SORTS,
} from "@/lib/marketplace";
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
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(citiesQuery),
      context.queryClient.ensureQueryData(providerSearchQuery(deps)),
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

function ExplorePage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: cities } = useSuspenseQuery(citiesQuery);
  const { data } = useSuspenseQuery(providerSearchQuery(search));

  const top = categories.filter((c) => c.parent_id === null);
  const where = isLocationFilter(search.where) ? search.where : undefined;
  const sort = isSort(search.sort) ? search.sort : "recommended";
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const hasFilters = Boolean(search.q || search.category || search.city || where);

  return (
    <CustomerShell>
      <div className="mx-auto max-w-6xl px-4 py-5 md:py-10">
        <h1 className="text-3xl font-extrabold md:text-4xl">Explore</h1>
        <SearchForm
          key={search.q ?? ""}
          initial={search.q ?? ""}
          filters={{ city: search.city, category: search.category, where: search.where, sort: search.sort }}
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
            <SelectTrigger aria-label="Sort by" className="col-span-2 h-11 rounded-full bg-card px-4 font-medium md:w-44">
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
        </div>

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
              Try a different city or service, or clear your filters.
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
