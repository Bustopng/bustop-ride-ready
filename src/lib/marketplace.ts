// Data access for service discovery. Presentation components never query the database directly.
import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { isLocationFilter } from "@/lib/service-location";

export type ProviderResult =
  Database["public"]["Functions"]["search_providers"]["Returns"][number];

export const PAGE_SIZE = 12;
export const SORTS = [
  { value: "recommended", label: "Recommended" },
  { value: "rating", label: "Top rated" },
  { value: "price_low", label: "Lowest price" },
] as const;
export type SortValue = (typeof SORTS)[number]["value"];
export function isSort(value: string | undefined): value is SortValue {
  return SORTS.some((s) => s.value === value);
}

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("service_categories")
      .select("id, parent_id, name, slug, description, icon, image_url, default_booking_type, sort_order")
      .order("sort_order")
      .order("name");
    if (error) throw new Error(error.message);
    return data;
  },
});
export type Category = Awaited<ReturnType<NonNullable<typeof categoriesQuery.queryFn>>>[number];

export const citiesQuery = queryOptions({
  queryKey: ["cities"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("cities")
      .select("id, name, slug, is_featured, sort_order, regions(name)")
      .order("sort_order")
      .order("name");
    if (error) throw new Error(error.message);
    return data.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      isFeatured: c.is_featured,
      region: c.regions?.name ?? null,
    }));
  },
});

export type ProviderSearch = {
  q?: string | undefined;
  category?: string | undefined;
  city?: string | undefined;
  where?: string | undefined;
  sort?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
};

export function providerSearchQuery(input: ProviderSearch) {
  const q = input.q?.trim() ? input.q.trim().slice(0, 80) : null;
  const category = input.category ?? null;
  const city = input.city ?? null;
  const where = isLocationFilter(input.where) ? input.where : null;
  const sort = isSort(input.sort) ? input.sort : "recommended";
  const limit = input.limit ?? PAGE_SIZE;
  const page = Math.max(1, Math.floor(input.page ?? 1));
  return queryOptions({
    queryKey: ["providers", "search", { q, category, city, where, sort, page, limit }],
    queryFn: async () => {
      const args: Database["public"]["Functions"]["search_providers"]["Args"] = {
        p_sort: sort,
        p_limit: limit,
        p_offset: (page - 1) * limit,
      };
      if (q) args.p_query = q;
      if (category) args.p_category_slug = category;
      if (city) args.p_city_slug = city;
      if (where) args.p_location_type = where;
      const { data, error } = await supabase.rpc("search_providers", args);
      if (error) throw new Error(error.message);
      return { providers: data, total: Number(data[0]?.total_count ?? 0), page, limit };
    },
  });
}

export function providerQuery(slug: string) {
  return queryOptions({
    queryKey: ["providers", "detail", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("provider_profiles")
        .select(
          `id, slug, display_name, provider_type, tagline, bio, cover_url, logo_url, gallery, neighborhood,
           service_location_type, currency_code, travel_fee_minor, min_booking_minor, accepts_instant,
           is_verified, is_sample, rating_avg, rating_count, completed_bookings,
           city:cities(name, slug, regions(name)),
           category:service_categories(name, slug, image_url),
           branches:business_locations(id, name, neighborhood, address_line, is_primary, city:cities(name)),
           services:provider_services(id, name, description, pricing_model, price_minor, currency_code,
             duration_minutes, service_location_type, booking_type, sort_order,
             category:service_categories(name, slug))`,
        )
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw notFound();
      return {
        ...data,
        branches: [...data.branches].sort(
          (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.name.localeCompare(b.name),
        ),
        services: [...data.services].sort(
          (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
        ),
      };
    },
  });
}
