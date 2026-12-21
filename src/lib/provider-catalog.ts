// What a provider manages about their own listing: services, working hours and service areas.
// Runs as the signed-in owner; database access rules reject anyone else.
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import type { Slot } from "@/lib/hours";

type Enums = Database["public"]["Enums"];

export function myServicesQuery(providerId: string) {
  return queryOptions({
    queryKey: ["provider-account", "services", providerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("provider_services")
        .select(
          "id, name, description, pricing_model, price_minor, currency_code, duration_minutes, service_location_type, booking_type, is_active, sort_order, category:service_categories(slug, name)",
        )
        .eq("provider_id", providerId)
        .order("sort_order")
        .order("name");
      if (error) throw new Error(error.message);
      return data;
    },
  });
}
export type MyService = Awaited<ReturnType<NonNullable<ReturnType<typeof myServicesQuery>["queryFn"]>>>[number];

export type ServiceInput = {
  name: string;
  description: string | null;
  categorySlug: string;
  pricingModel: Enums["pricing_model"];
  priceMinor: number | null;
  durationMinutes: number | null;
  serviceLocationType: Enums["service_location_type"];
  bookingType: Enums["booking_type"];
  isActive: boolean;
};

export async function saveService(providerId: string, serviceId: string | null, input: ServiceInput) {
  const category = await supabase.from("service_categories").select("id").eq("slug", input.categorySlug).maybeSingle();
  if (category.error) throw new Error(category.error.message);
  if (!category.data) throw new Error("Choose a category from the list.");
  const row = {
    category_id: category.data.id,
    name: input.name,
    description: input.description,
    pricing_model: input.pricingModel,
    price_minor: input.pricingModel === "quote" ? null : input.priceMinor,
    duration_minutes: input.durationMinutes,
    service_location_type: input.serviceLocationType,
    booking_type: input.bookingType,
    is_active: input.isActive,
  };
  const { error } = serviceId
    ? await supabase.from("provider_services").update(row).eq("id", serviceId)
    : await supabase.from("provider_services").insert({ ...row, provider_id: providerId });
  if (error) throw new Error(error.message);
}

export async function deleteService(serviceId: string) {
  const { error } = await supabase.from("provider_services").delete().eq("id", serviceId);
  if (error) throw new Error(error.message);
}

export function myHoursQuery(providerId: string) {
  return queryOptions({
    queryKey: ["provider-account", "hours", providerId],
    queryFn: async (): Promise<Slot[]> => {
      const { data, error } = await supabase
        .from("provider_availability")
        .select("weekday, start_time, end_time")
        .eq("provider_id", providerId);
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

/** Replaces the whole week in one step. */
export async function saveHours(slots: Slot[]) {
  const { error } = await supabase.rpc("set_provider_availability", { p_slots: slots });
  if (error) {
    throw new Error(
      error.message.includes("OVERLAPPING_SLOTS")
        ? "Two sets of hours on the same day overlap."
        : "We couldn't save your hours. Check that each closing time is after the opening time.",
    );
  }
}

export function myAreasQuery(providerId: string) {
  return queryOptions({
    queryKey: ["provider-account", "areas", providerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("service_areas")
        .select("id, neighborhood, travel_fee_minor, city:cities(slug, name)")
        .eq("provider_id", providerId)
        .order("created_at");
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export async function addArea(
  providerId: string,
  input: { citySlug: string; neighborhood: string | null; travelFeeMinor: number | null },
) {
  const city = await supabase.from("cities").select("id").eq("slug", input.citySlug).maybeSingle();
  if (city.error) throw new Error(city.error.message);
  if (!city.data) throw new Error("Choose a city from the list.");
  const { error } = await supabase.from("service_areas").insert({
    provider_id: providerId,
    city_id: city.data.id,
    neighborhood: input.neighborhood,
    travel_fee_minor: input.travelFeeMinor,
  });
  if (error) {
    throw new Error(error.code === "23505" ? "You already cover that area." : "We couldn't add that area. Please try again.");
  }
}

export async function removeArea(areaId: string) {
  const { error } = await supabase.from("service_areas").delete().eq("id", areaId);
  if (error) throw new Error(error.message);
}

export async function updateCoverage(
  providerId: string,
  input: { travelFeeMinor: number | null; minBookingMinor: number | null; acceptsInstant: boolean },
) {
  const { error } = await supabase
    .from("provider_profiles")
    .update({
      travel_fee_minor: input.travelFeeMinor,
      min_booking_minor: input.minBookingMinor,
      accepts_instant: input.acceptsInstant,
    })
    .eq("id", providerId);
  if (error) throw new Error(error.message);
}
