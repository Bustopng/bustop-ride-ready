import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Building2, ChevronLeft, Clock, MapPin, Share2, UserRound, Zap } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";

import { CustomerShell } from "@/components/layout/CustomerShell";
import { RouteError, RouteNotFound } from "@/components/layout/RouteStates";
import { RatingLine } from "@/components/marketplace/ProviderCard";
import { ProviderReviews } from "@/components/reviews/ProviderReviews";
import { Button } from "@/components/ui/button";
import { hoursByDay } from "@/lib/hours";
import { categoriesQuery, providerQuery } from "@/lib/marketplace";
import { durationLabel, formatMoney, priceLabel } from "@/lib/pricing";
import { locationLabels } from "@/lib/service-location";
import { providerReviewsQuery } from "@/lib/reviews";

export const Route = createFileRoute("/providers/$slug")({
  validateSearch: (raw: Record<string, unknown>): { reviewService?: string; reviewPage?: number } => {
    const service = z.uuid().safeParse(raw["reviewService"]);
    const page = Number(raw["reviewPage"]);
    return { ...(service.success ? { reviewService: service.data } : {}), reviewPage: Number.isInteger(page) && page > 0 ? Math.min(page, 10000) : 1 };
  },
  loaderDeps: ({ search }) => ({ reviewService: search.reviewService, reviewPage: search.reviewPage }),
  loader: async ({ context, params, deps }) => {
    const [p] = await Promise.all([
      context.queryClient.ensureQueryData(providerQuery(params.slug)),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]);
    await context.queryClient.ensureQueryData(providerReviewsQuery(p.id, deps.reviewService, deps.reviewPage));
    return { name: p.display_name, tagline: p.tagline, city: p.city.name };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Provider | BUSTOP" }, { name: "robots", content: "noindex" }] };
    const title = `${loaderData.name} in ${loaderData.city} | BUSTOP`;
    const description = loaderData.tagline ?? `See services and prices for ${loaderData.name} on BUSTOP.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: ProviderPage,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <RouteNotFound title="We couldn't find that provider">
      They may have changed their name or left BUSTOP.
    </RouteNotFound>
  ),
});

function ProviderPage() {
  const { slug } = Route.useParams();
  const { data: p } = useSuspenseQuery(providerQuery(slug));
  const image = p.cover_url ?? p.category?.image_url;
  const isBusiness = p.provider_type === "business";

  const { data: categories } = useSuspenseQuery(categoriesQuery);

  // Services sit under the type of service they belong to, in the same order as "What we offer".
  const topName = (s: (typeof p.services)[number]) =>
    categories.find((c) => c.id === s.category.parent_id)?.name ?? s.category.name;
  const groups = new Map<string, typeof p.services>();
  for (const o of p.offered) groups.set(o.name, []);
  for (const s of p.services) {
    const key = topName(s);
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  for (const [name, list] of groups) if (list.length === 0) groups.delete(name);

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${p.display_name} on BUSTOP`, url });
      } else {
        await navigator.clipboard.writeText(url);
        toast.success("Link copied");
      }
    } catch {
      // The visitor closed the share sheet.
    }
  }

  return (
    <CustomerShell>
      <div className="mx-auto max-w-4xl md:px-4 md:pt-6">
        <div className="relative aspect-[16/10] overflow-hidden bg-secondary md:aspect-[21/9] md:rounded-[2rem]">
          {image ? <img src={image} alt="" className="size-full object-cover" fetchPriority="high" /> : null}
          <Link
            to="/explore"
            aria-label="Back to Explore"
            className="absolute left-4 top-4 flex size-11 items-center justify-center rounded-full bg-background/90 shadow-card"
          >
            <ChevronLeft className="size-5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => void share()}
            aria-label="Share this provider"
            className="absolute right-4 top-4 flex size-11 items-center justify-center rounded-full bg-background/90 shadow-card"
          >
            <Share2 className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-4 pb-10 pt-5 md:px-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs font-semibold">
              {isBusiness ? <Building2 className="size-3.5" aria-hidden="true" /> : <UserRound className="size-3.5" aria-hidden="true" />}
              {isBusiness ? "Business" : "Independent professional"}
            </span>
            {p.is_verified ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-verified/10 px-3 py-1 text-xs font-semibold text-verified">
                <BadgeCheck className="size-3.5" aria-hidden="true" /> Verified
              </span>
            ) : null}
            {p.accepts_instant ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold">
                <Zap className="size-3.5" aria-hidden="true" /> Takes same-day requests
              </span>
            ) : null}
            {p.is_sample ? (
              <span className="rounded-full border px-3 py-1 text-xs font-semibold text-muted-foreground">
                Sample listing
              </span>
            ) : null}
          </div>

          <h1 className="mt-3 text-3xl font-extrabold md:text-5xl">{p.display_name}</h1>
          {p.tagline ? <p className="mt-2 text-lg text-muted-foreground">{p.tagline}</p> : null}

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
            <RatingLine avg={Number(p.rating_avg)} count={p.rating_count} />
            <span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-4" aria-hidden="true" />
              {p.neighborhood ? `${p.neighborhood}, ` : ""}
              {p.city.name}
              {p.city.regions && p.city.regions.name !== p.city.name ? `, ${p.city.regions.name}` : ""}
            </span>
          </div>

          {p.offered.length > 0 ? (
            <section className="mt-6" aria-labelledby="offered-heading">
              <h2 id="offered-heading" className="text-lg font-bold">
                {isBusiness ? "What we offer" : "What I offer"}
              </h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {p.offered.map((o) => (
                  <li key={o.slug}>
                    <Link
                      to="/categories/$slug"
                      params={{ slug: o.slug }}
                      className="inline-flex min-h-10 items-center rounded-full bg-brand-soft px-4 py-2 text-sm font-semibold"
                    >
                      {o.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="mt-6 rounded-3xl bg-surface p-5">
            <h2 className="text-lg font-bold">Where the service happens</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {locationLabels(p.service_location_type).map((l) => (
                <span key={l} className="rounded-full bg-card px-3.5 py-2 text-sm font-semibold shadow-card">
                  {l}
                </span>
              ))}
            </div>
            {p.travel_fee_minor !== null && p.service_location_type !== "at_provider" ? (
              <p className="mt-3 text-sm text-muted-foreground">
                {p.service_location_type === "pickup_delivery" ? "Pickup and delivery fee" : "Travel fee"} from{" "}
                <span className="font-semibold text-foreground">
                  {formatMoney(Number(p.travel_fee_minor), p.currency_code)}
                </span>
              </p>
            ) : null}
            {p.areas.length > 0 && p.service_location_type !== "at_provider" ? (
              <div className="mt-4">
                <h3 className="text-sm font-semibold">Areas covered</h3>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {p.areas.map((a) => (
                    <li key={a.id} className="rounded-full border bg-card px-3 py-1.5 text-sm">
                      {a.neighborhood ? `${a.neighborhood}, ${a.city.name}` : a.city.name}
                      {a.travel_fee_minor !== null ? (
                        <span className="text-muted-foreground"> · {formatMoney(Number(a.travel_fee_minor), p.currency_code)}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          {p.hours.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-2xl font-bold">Working hours</h2>
              <dl className="mt-3 max-w-md divide-y rounded-3xl border bg-card px-4 shadow-card">
                {hoursByDay(p.hours).map((d) => (
                  <div key={d.weekday} className="flex justify-between gap-4 py-2.5 text-sm">
                    <dt className="font-semibold">{d.label}</dt>
                    <dd className={d.hours ? "" : "text-muted-foreground"}>{d.hours ?? "Closed"}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}

          {p.bio ? (
            <section className="mt-8">
              <h2 className="text-2xl font-bold">About</h2>
              <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">{p.bio}</p>
            </section>
          ) : null}

          {p.branches.length > 0 ? (
            <section className="mt-8">
              <h2 className="text-2xl font-bold">{p.branches.length === 1 ? "Location" : "Branches"}</h2>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {p.branches.map((b) => (
                  <li key={b.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 rounded-2xl border bg-card p-4">
                    <MapPin className="mt-0.5 size-5 text-muted-foreground" aria-hidden="true" />
                    <div>
                      <p className="font-semibold">{b.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {[b.address_line, b.neighborhood, b.city.name].filter(Boolean).join(", ")}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="mt-8">
            <h2 className="text-2xl font-bold">Services and prices</h2>
            {p.services.length === 0 ? (
              <p className="mt-2 text-muted-foreground">This provider hasn't listed any services yet.</p>
            ) : (
              [...groups.entries()].map(([group, services]) => (
                <div key={group} className="mt-5">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{group}</h3>
                  <ul className="mt-2 divide-y rounded-3xl border bg-card shadow-card">
                    {services.map((s) => {
                      const duration = durationLabel(s.duration_minutes);
                      return (
                        <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 p-4">
                          <div className="min-w-0">
                            <p className="font-semibold">{s.name}</p>
                            {s.description ? (
                              <p className="mt-0.5 text-sm text-muted-foreground">{s.description}</p>
                            ) : null}
                            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                              {duration ? (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="size-3.5" aria-hidden="true" /> {duration}
                                </span>
                              ) : null}
                              {s.category.name !== group ? <span>{s.category.name}</span> : null}
                              <span>{locationLabels(s.service_location_type).join(" or ")}</span>
                            </p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-2">
                            <p className="text-right font-display text-base font-bold">{priceLabel(s)}</p>
                            {p.is_sample ? null : (
                              <Button asChild size="sm" className="h-9 rounded-full px-4">
                                <Link to="/book/$serviceId" params={{ serviceId: s.id }} aria-label={`Book ${s.name}`}>
                                  {s.pricing_model === "quote" ? "Request" : "Book"}
                                </Link>
                              </Button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))
            )}
          </section>

          <ProviderReviews providerId={p.id} services={p.services} isSample={p.is_sample} />

          <section className="mt-8 rounded-3xl bg-surface p-5 text-sm text-muted-foreground">
            {p.is_sample
              ? "This is a sample listing that shows how providers appear on BUSTOP. It can't be booked."
              : "Choose a service above to book. The provider confirms your request, and no payment is taken on BUSTOP yet."}
          </section>
        </div>
      </div>
    </CustomerShell>
  );
}
