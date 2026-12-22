import { Link } from "@tanstack/react-router";
import { BadgeCheck, MapPin, Star } from "lucide-react";

import type { Database } from "@/integrations/supabase/types";
import { formatMoney } from "@/lib/pricing";
import { locationLabels } from "@/lib/service-location";

export function RatingLine({ avg, count }: { avg: number; count: number }) {
  if (count <= 0) {
    return <span className="text-sm font-medium text-muted-foreground">New on BUSTOP</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold" aria-label={`${avg.toFixed(1)} out of 5 from ${count} reviews`}>
      <Star className="size-4 fill-brand text-brand" aria-hidden="true" />
      {avg.toFixed(1)}
      <span className="font-normal text-muted-foreground">({count})</span>
    </span>
  );
}

/** What a card shows. Search results and sponsored businesses both fit this shape. */
export type ProviderCardData = {
  slug: string;
  display_name: string;
  cover_url: string | null;
  category_image_url: string | null;
  is_sample: boolean;
  is_verified: boolean;
  neighborhood: string | null;
  city_name: string;
  matched_services: string[];
  tagline: string | null;
  service_location_type: Database["public"]["Enums"]["service_location_type"];
  rating_avg: number;
  rating_count: number;
  from_price_minor: number | null;
  currency_code: string;
};

export function ProviderCard({
  provider,
  eager = false,
  sponsored = false,
  onNavigate,
}: {
  provider: ProviderCardData;
  eager?: boolean;
  /** Paid placements are always labelled so customers can tell them from ordinary results. */
  sponsored?: boolean;
  onNavigate?: () => void;
}) {
  const image = provider.cover_url ?? provider.category_image_url;
  return (
    <Link
      to="/providers/$slug"
      params={{ slug: provider.slug }}
      {...(onNavigate ? { onClick: onNavigate } : {})}
      className="group flex flex-col overflow-hidden rounded-3xl border bg-card shadow-card transition-shadow hover:shadow-float"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-secondary">
        {image ? (
          <img
            src={image}
            alt=""
            loading={eager ? "eager" : "lazy"}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : null}
        {sponsored ? (
          <span className="absolute left-3 top-3 rounded-full bg-brand px-2.5 py-1 text-[11px] font-bold text-brand-foreground">
            Sponsored
          </span>
        ) : null}
        {provider.is_sample ? (
          <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-semibold">
            Sample listing
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="min-w-0 text-lg font-bold leading-snug">
            <span className="line-clamp-2">{provider.display_name}</span>
          </h3>
          {provider.is_verified ? (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-verified">
              <BadgeCheck className="size-4" aria-hidden="true" /> Verified
            </span>
          ) : null}
        </div>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {provider.neighborhood ? `${provider.neighborhood}, ` : ""}
            {provider.city_name}
          </span>
        </p>
        {provider.matched_services.length > 0 ? (
          <p className="line-clamp-1 text-sm">{provider.matched_services.join(" · ")}</p>
        ) : provider.tagline ? (
          <p className="line-clamp-1 text-sm text-muted-foreground">{provider.tagline}</p>
        ) : null}
        <div className="flex flex-wrap gap-1.5">
          {locationLabels(provider.service_location_type).map((l) => (
            <span key={l} className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
              {l}
            </span>
          ))}
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3">
          <RatingLine avg={Number(provider.rating_avg)} count={provider.rating_count} />
          <span className="text-sm font-bold">
            {provider.from_price_minor === null
              ? "Quote on request"
              : `From ${formatMoney(Number(provider.from_price_minor), provider.currency_code)}`}
          </span>
        </div>
      </div>
    </Link>
  );
}
