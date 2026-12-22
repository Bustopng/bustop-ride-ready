import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ChevronLeft, SlidersHorizontal } from "lucide-react";

import { SponsoredOffers, SponsoredProviders } from "@/components/ads/AdSlots";
import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError, RouteNotFound } from "@/components/layout/RouteStates";
import { ProviderCard } from "@/components/marketplace/ProviderCard";
import { categoriesQuery, providerSearchQuery } from "@/lib/marketplace";

const LIMIT = 24;

export const Route = createFileRoute("/categories/$slug")({
  loader: async ({ context, params }) => {
    const [categories] = await Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(providerSearchQuery({ category: params.slug, limit: LIMIT })),
    ]);
    const category = categories.find((c) => c.slug === params.slug);
    if (!category) throw notFound();
    return { name: category.name, description: category.description };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Services | BUSTOP" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.name} near you | BUSTOP`;
    const description =
      loaderData.description ?? `Compare and book ${loaderData.name} providers across Nigeria on BUSTOP.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: CategoryPage,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <RouteNotFound title="We couldn't find that service">Try browsing all services instead.</RouteNotFound>
  ),
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data } = useSuspenseQuery(providerSearchQuery({ category: slug, limit: LIMIT }));
  const category = categories.find((c) => c.slug === slug);
  if (!category) return null;
  const parent = category.parent_id ? categories.find((c) => c.id === category.parent_id) : undefined;
  const subs = categories.filter((c) => c.parent_id === (parent ? parent.id : category.id));
  const image = category.image_url ?? parent?.image_url;

  return (
    <CustomerShell>
      <div className="relative overflow-hidden bg-primary text-primary-foreground">
        {image ? (
          <img src={image} alt="" className="absolute inset-0 size-full object-cover opacity-45" fetchPriority="high" />
        ) : null}
        <div className="relative mx-auto max-w-6xl px-4 pb-8 pt-5 md:pb-14 md:pt-10">
          <Link to="/categories" className="inline-flex items-center gap-1 text-sm font-medium opacity-90">
            <ChevronLeft className="size-4" aria-hidden="true" /> All services
          </Link>
          <h1 className="mt-10 max-w-2xl text-4xl font-extrabold md:mt-16 md:text-5xl">{category.name}</h1>
          {category.description ?? parent?.description ? (
            <p className="mt-2 max-w-xl opacity-90">{category.description ?? parent?.description}</p>
          ) : null}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
        {subs.length > 0 ? (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
            {subs.map((s) => (
              <Link
                key={s.id}
                to="/categories/$slug"
                params={{ slug: s.slug }}
                className="shrink-0 rounded-full border bg-card px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-accent"
                activeProps={{ className: "border-primary bg-primary text-primary-foreground hover:bg-primary" }}
              >
                {s.name}
              </Link>
            ))}
          </div>
        ) : null}

        <SponsoredProviders
          placement="sponsored_section"
          title={`Sponsored in ${category.name}`}
          category={slug}
          className="mt-6"
        />

        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">
            {data.total} {data.total === 1 ? "provider" : "providers"}
          </p>
          <Link
            to="/explore"
            search={{ category: slug }}
            className="inline-flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm font-semibold hover:bg-accent"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" /> Filter by city
          </Link>
        </div>

        {data.providers.length > 0 ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.providers.map((p) => (
              <ProviderCard key={p.id} provider={p} />
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-3xl border border-dashed p-10 text-center">
            <p className="text-lg font-semibold">No providers here yet</p>
            <p className="mt-1 text-muted-foreground">
              Offer {category.name.toLowerCase()}?{" "}
              <Link to="/provider" className="font-semibold text-foreground underline">
                List your business on BUSTOP
              </Link>
            </p>
          </div>
        )}

        <SponsoredOffers category={slug} className="mt-10" />
      </div>
    </CustomerShell>
  );
}
