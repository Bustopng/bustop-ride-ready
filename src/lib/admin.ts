// Operations administration for the BUSTOP team: businesses, people, bookings, categories and cities.
// Every read and change is a database function that checks the caller is an administrator and records the action.
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { isOpen, type BookingStatus } from "@/lib/bookings";

type Fn = Database["public"]["Functions"];
type Enums = Database["public"]["Enums"];
export type OpsProvider = Fn["admin_list_providers"]["Returns"][number];
export type OpsPerson = Fn["admin_list_people"]["Returns"][number];
export type OpsBooking = Fn["admin_list_bookings"]["Returns"][number];
export type OpsCategory = Fn["admin_list_categories"]["Returns"][number];
export type OpsCity = Fn["admin_list_cities"]["Returns"][number];
export type ProviderAction = "verify" | "unverify" | "show" | "hide";

export const OPS_PAGE_SIZE = 25;

// ---------- Rules (pure, tested) ----------

/** What an administrator may do to a business right now. Sample listings can never carry the verified badge. */
export function providerActions(p: { is_active: boolean; is_verified: boolean; is_sample: boolean }): ProviderAction[] {
  const actions: ProviderAction[] = [];
  if (p.is_verified) actions.push("unverify");
  else if (!p.is_sample) actions.push("verify");
  actions.push(p.is_active ? "hide" : "show");
  return actions;
}

/** A hidden business can be shown only when customers have something to book. */
export function canShowProvider(p: { service_count: number }): boolean {
  return Number(p.service_count) > 0;
}

/** Administrators can step in on any booking that hasn't finished. */
export function canAdminCancel(status: BookingStatus): boolean {
  return isOpen(status);
}

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / OPS_PAGE_SIZE));
}

export function groupCategories(rows: OpsCategory[]): { parent: OpsCategory; children: OpsCategory[] }[] {
  return rows
    .filter((c) => c.parent_id === null)
    .map((parent) => ({ parent, children: rows.filter((c) => c.parent_id === parent.id) }));
}

const ERRORS: Record<string, string> = {
  NOT_SIGNED_IN: "Please sign in again.",
  NOT_ALLOWED: "Only BUSTOP administrators can do this.",
  NOT_FOUND: "That record no longer exists. Refresh and try again.",
  NOTE_REQUIRED: "Give a reason.",
  NOTE_TOO_LONG: "That text is too long.",
  NO_SERVICES: "This business has no services customers can book yet, so it can’t be shown.",
  SAMPLE_BUSINESS: "Sample listings can’t be verified.",
  INVALID_STATE: "This booking has already finished.",
  EMAIL_NOT_CONFIRMED: "This person hasn’t confirmed their email address yet.",
  CANNOT_REMOVE_SELF: "You can’t remove your own administrator access.",
  INVALID_NAME: "Enter a name between 2 and 60 characters.",
  DUPLICATE_NAME: "That name is already in use.",
  INVALID_PARENT: "Choose a main category from the list.",
  INVALID_REGION: "Choose a state or region from the list.",
};
function friendly(message: string): Error {
  const code = Object.keys(ERRORS).find((key) => message.includes(key));
  return new Error((code && ERRORS[code]) || "Something went wrong. Please try again.");
}
// The database functions accept empty values where the generated types don't say so.
const orNull = <T,>(value: T | null): T => value as T;

// ---------- Overview ----------

const OVERVIEW_KEYS = [
  "people", "new_people_7d", "businesses", "businesses_visible", "businesses_hidden", "businesses_unverified",
  "sample_businesses", "bookings_open", "bookings_waiting", "bookings_completed", "bookings_cancelled", "bookings_7d", "reviews",
] as const;
type OverviewKey = (typeof OVERVIEW_KEYS)[number];

export const opsOverviewQuery = queryOptions({
  queryKey: ["ops", "overview"],
  queryFn: async () => {
    const [overview, activity] = await Promise.all([
      supabase.rpc("admin_ops_overview"),
      supabase.from("admin_actions").select("id, admin_name, action, target_label, note, created_at")
        .order("created_at", { ascending: false }).order("id").limit(15),
    ]);
    if (overview.error) throw friendly(overview.error.message);
    if (activity.error) throw friendly(activity.error.message);
    const raw = (overview.data && typeof overview.data === "object" && !Array.isArray(overview.data) ? overview.data : {}) as Record<string, unknown>;
    const counts = Object.fromEntries(OVERVIEW_KEYS.map((k) => [k, Number(raw[k] ?? 0)])) as Record<OverviewKey, number>;
    const value = Array.isArray(raw["completed_value"]) ? raw["completed_value"] : [];
    const completedValue = value.flatMap((v) => {
      const row = v as { currency?: unknown; minor?: unknown } | null;
      return row && typeof row.currency === "string" ? [{ currency: row.currency, minor: Number(row.minor ?? 0) }] : [];
    });
    return { counts, completedValue, activity: activity.data };
  },
});

export const ACTION_LABEL: Record<string, string> = {
  business_verify: "Verified",
  business_unverify: "Removed verification from",
  business_show: "Showed",
  business_hide: "Hid",
  admin_granted: "Made an administrator:",
  admin_removed: "Removed administrator access from",
  booking_cancelled: "Cancelled booking",
  category_added: "Added category",
  category_changed: "Changed category",
  city_added: "Added city",
  city_changed: "Changed city",
};

// ---------- Lists ----------

type ListInput = { q: string; filter: string; page: number };
const range = (page: number) => ({ p_limit: OPS_PAGE_SIZE, p_offset: (Math.max(1, page) - 1) * OPS_PAGE_SIZE });

export function opsProvidersQuery(input: ListInput) {
  return queryOptions({
    queryKey: ["ops", "providers", input],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_providers", { p_query: input.q, p_filter: input.filter, ...range(input.page) });
      if (error) throw friendly(error.message);
      return { rows: data, total: Number(data[0]?.total_count ?? 0) };
    },
  });
}

export function opsPeopleQuery(input: ListInput) {
  return queryOptions({
    queryKey: ["ops", "people", input],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_people", { p_query: input.q, p_filter: input.filter, ...range(input.page) });
      if (error) throw friendly(error.message);
      return { rows: data, total: Number(data[0]?.total_count ?? 0) };
    },
  });
}

export function opsBookingsQuery(input: ListInput) {
  return queryOptions({
    queryKey: ["ops", "bookings", input],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("admin_list_bookings", { p_query: input.q, p_group: input.filter, ...range(input.page) });
      if (error) throw friendly(error.message);
      return { rows: data, total: Number(data[0]?.total_count ?? 0) };
    },
  });
}

export function opsBookingDetailQuery(bookingId: string) {
  return queryOptions({
    queryKey: ["ops", "booking", bookingId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select(
          `id, neighborhood, address_line, delivery_neighborhood, delivery_address_line, customer_note, provider_note,
           events:booking_events(id, status, actor_role, note, created_at)`,
        )
        .eq("id", bookingId)
        .maybeSingle();
      if (error || !data) throw new Error("We couldn’t load this booking. Please try again.");
      return { ...data, events: [...data.events].sort((a, b) => a.created_at.localeCompare(b.created_at)) };
    },
  });
}

export const opsCategoriesQuery = queryOptions({
  queryKey: ["ops", "categories"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("admin_list_categories");
    if (error) throw friendly(error.message);
    return data;
  },
});

export const opsCitiesQuery = queryOptions({
  queryKey: ["ops", "cities"],
  queryFn: async () => {
    const [cities, regions] = await Promise.all([
      supabase.rpc("admin_list_cities"),
      supabase.from("regions").select("id, name").order("name").order("id"),
    ]);
    if (cities.error) throw friendly(cities.error.message);
    if (regions.error) throw new Error("We couldn’t load the list of states. Please try again.");
    return { cities: cities.data, regions: regions.data };
  },
});

// ---------- Changes ----------

export async function setProviderState(input: { providerId: string; action: ProviderAction; note?: string }) {
  const { error } = await supabase.rpc("admin_set_provider_state", {
    p_provider_id: input.providerId, p_action: input.action, ...(input.note ? { p_note: input.note } : {}),
  });
  if (error) throw friendly(error.message);
}

export async function setAdministrator(input: { userId: string; grant: boolean }) {
  const { error } = await supabase.rpc("admin_set_admin", { p_user_id: input.userId, p_grant: input.grant });
  if (error) throw friendly(error.message);
}

export async function adminCancelBooking(input: { bookingId: string; reason: string }) {
  const { error } = await supabase.rpc("admin_cancel_booking", { p_booking_id: input.bookingId, p_reason: input.reason });
  if (error) throw friendly(error.message);
}

export type CategoryInput = {
  id: string | null; name: string; description: string; parentId: string | null;
  bookingType: Enums["booking_type"]; sortOrder: number; isActive: boolean;
};
export async function saveCategory(input: CategoryInput) {
  const { error } = await supabase.rpc("admin_save_category", {
    p_id: orNull(input.id), p_name: input.name, p_description: input.description, p_parent_id: orNull(input.parentId),
    p_default_booking_type: input.bookingType, p_sort_order: input.sortOrder, p_is_active: input.isActive,
  });
  if (error) throw friendly(error.message);
}

export type CityInput = { id: string | null; name: string; regionId: string; isFeatured: boolean; isActive: boolean; sortOrder: number };
export async function saveCity(input: CityInput) {
  const { error } = await supabase.rpc("admin_save_city", {
    p_id: orNull(input.id), p_name: input.name, p_region_id: input.regionId,
    p_is_featured: input.isFeatured, p_is_active: input.isActive, p_sort_order: input.sortOrder,
  });
  if (error) throw friendly(error.message);
}
