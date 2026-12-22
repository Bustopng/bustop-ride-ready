// Where paid placements appear to customers. Each one is labelled "Sponsored", counts a view when it is
// actually on screen and a tap when it is opened. An empty slot renders nothing.
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { ProviderCard } from "@/components/marketplace/ProviderCard";
import { useAdImpression } from "@/hooks/use-ad-impression";
import { recordAdEvent, rememberAdClick } from "@/lib/ad-tracking";
import { activeAdsQuery, type ActiveAd, type AdPlacement } from "@/lib/ads";
import { cn } from "@/lib/utils";

function trackClick(ad: ActiveAd) {
  void recordAdEvent(ad.campaignId, "click");
  if (ad.provider) rememberAdClick(ad.campaignId, ad.provider.slug);
}

function SponsoredCard({ ad }: { ad: ActiveAd & { provider: NonNullable<ActiveAd["provider"]> } }) {
  const ref = useAdImpression<HTMLDivElement>(ad.campaignId);
  return (
    <div ref={ref} data-testid="sponsored-card" className="flex">
      <div className="flex w-full flex-col [&>a]:flex-1">
        <ProviderCard
          sponsored
          provider={{ ...ad.provider, is_sample: false, matched_services: [], tagline: ad.headline }}
          onNavigate={() => trackClick(ad)}
        />
      </div>
    </div>
  );
}

/** Sponsored business cards: the featured row, a category's sponsored section and sponsored search results. */
export function SponsoredProviders({
  placement, title, category, city, q, limit = 3, className,
}: {
  placement: Extract<AdPlacement, "featured_card" | "sponsored_section" | "sponsored_search">;
  title: string;
  category?: string | undefined;
  city?: string | undefined;
  q?: string | undefined;
  limit?: number;
  className?: string;
}) {
  const { data } = useQuery(activeAdsQuery({ placement, category, city, q, limit }));
  const ads = (data ?? []).filter((a): a is ActiveAd & { provider: NonNullable<ActiveAd["provider"]> } => a.provider !== null);
  if (ads.length === 0) return null;
  return (
    <section aria-label={title} className={className}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="text-2xl font-bold md:text-3xl">{title}</h2>
        <span className="shrink-0 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Sponsored</span>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {ads.map((ad) => (
          <SponsoredCard key={ad.campaignId} ad={ad} />
        ))}
      </div>
    </section>
  );
}

function PromoLink({ ad, className, children }: { ad: ActiveAd; className: string; children: ReactNode }) {
  if (ad.provider) {
    return (
      <Link to="/providers/$slug" params={{ slug: ad.provider.slug }} onClick={() => trackClick(ad)} className={className}>
        {children}
      </Link>
    );
  }
  if (!ad.destinationUrl) return null;
  return (
    <a href={ad.destinationUrl} target="_blank" rel="sponsored noopener noreferrer" onClick={() => trackClick(ad)} className={className}>
      {children}
    </a>
  );
}

function Banner({ ad }: { ad: ActiveAd }) {
  const ref = useAdImpression<HTMLDivElement>(ad.campaignId);
  return (
    <div ref={ref} data-testid="ad-banner">
      <PromoLink
        ad={ad}
        className="relative block overflow-hidden rounded-[2rem] bg-primary text-primary-foreground shadow-card transition-shadow hover:shadow-float"
      >
        {ad.imageUrl ? (
          <img src={ad.imageUrl} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-45" />
        ) : null}
        <div className="relative grid gap-4 p-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end md:p-10">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide opacity-80">
              Sponsored · {ad.provider?.display_name ?? ad.advertiserName}
            </p>
            <p className="mt-2 font-display text-2xl font-extrabold leading-tight md:text-4xl">{ad.headline}</p>
            {ad.body ? <p className="mt-2 max-w-xl opacity-90">{ad.body}</p> : null}
          </div>
          <span className="inline-flex h-12 items-center justify-center gap-2 justify-self-start rounded-full bg-brand px-6 font-semibold text-brand-foreground md:justify-self-end">
            {ad.ctaLabel ?? (ad.provider ? "View and book" : "Learn more")} <ArrowRight className="size-4" aria-hidden="true" />
          </span>
        </div>
      </PromoLink>
    </div>
  );
}

/** The promotional banner near the top of the home page. */
export function AdBanner({ city, className }: { city?: string | undefined; className?: string }) {
  const { data } = useQuery(activeAdsQuery({ placement: "banner", city, limit: 1 }));
  const ad = data?.[0];
  if (!ad) return null;
  return (
    <section aria-label="Sponsored" className={className}>
      <Banner ad={ad} />
    </section>
  );
}

function Offer({ ad }: { ad: ActiveAd }) {
  const ref = useAdImpression<HTMLDivElement>(ad.campaignId);
  return (
    <div ref={ref} data-testid="sponsored-offer" className="flex">
      <PromoLink
        ad={ad}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-3xl border bg-brand-soft p-4 shadow-card transition-shadow hover:shadow-float"
      >
        <span className="min-w-0">
          <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            Sponsored · {ad.provider?.display_name ?? ad.advertiserName}
          </span>
          <span className="mt-1 block font-display text-lg font-bold leading-snug">{ad.headline}</span>
          {ad.body ? <span className="mt-1 block text-sm text-muted-foreground">{ad.body}</span> : null}
          <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold underline">
            {ad.ctaLabel ?? (ad.provider ? "View and book" : "Learn more")}
          </span>
        </span>
        {ad.imageUrl ? (
          <img src={ad.imageUrl} alt="" loading="lazy" className="size-20 shrink-0 rounded-2xl object-cover" />
        ) : null}
      </PromoLink>
    </div>
  );
}

/** Sponsored offers, on the home page and on category pages. */
export function SponsoredOffers({
  category, city, className,
}: { category?: string | undefined; city?: string | undefined; className?: string }) {
  const { data } = useQuery(activeAdsQuery({ placement: "sponsored_offer", category, city, limit: 3 }));
  if (!data || data.length === 0) return null;
  return (
    <section aria-label="Sponsored offers" className={className}>
      <h2 className="text-2xl font-bold md:text-3xl">Offers</h2>
      <div className={cn("mt-4 grid gap-3", data.length > 1 && "md:grid-cols-2", data.length > 2 && "lg:grid-cols-3")}>
        {data.map((ad) => (
          <Offer key={ad.campaignId} ad={ad} />
        ))}
      </div>
    </section>
  );
}
