// Accounts: who is signed in, their profile, roles and provider account.
// Every read and write runs as the signed-in person, so database access rules decide what is allowed.
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type AppRole = Database["public"]["Enums"]["app_role"];
export type ProviderType = Database["public"]["Enums"]["provider_type"];
type LocationType = Database["public"]["Enums"]["service_location_type"];

export const TEAM_SIZES = ["1", "2-5", "6-20", "21+"] as const;

export const viewerQuery = queryOptions({
  queryKey: ["viewer"],
  staleTime: 60_000,
  queryFn: async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const user = sessionData.session?.user;
    if (!user) return null;
    const [profile, roles, provider] = await Promise.all([
      supabase
        .from("profiles")
        .select("full_name, phone, phone_verified_at, avatar_url, neighborhood, city:cities(slug, name)")
        .eq("id", user.id)
        .maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", user.id),
      supabase
        .from("provider_profiles")
        .select("id, slug, display_name, provider_type, is_verified")
        .eq("owner_user_id", user.id)
        .maybeSingle(),
    ]);
    if (profile.error) throw new Error(profile.error.message);
    if (roles.error) throw new Error(roles.error.message);
    if (provider.error) throw new Error(provider.error.message);
    const roleList = roles.data.map((r) => r.role);
    return {
      id: user.id,
      email: user.email ?? "",
      emailVerified: Boolean(user.email_confirmed_at),
      fullName: profile.data?.full_name ?? "",
      phone: profile.data?.phone ?? null,
      phoneVerified: Boolean(profile.data?.phone_verified_at),
      avatarUrl: profile.data?.avatar_url ?? null,
      neighborhood: profile.data?.neighborhood ?? null,
      city: profile.data?.city ?? null,
      roles: roleList,
      isAdmin: roleList.includes("admin"),
      provider: provider.data,
    };
  },
});
export type Viewer = NonNullable<Awaited<ReturnType<NonNullable<typeof viewerQuery.queryFn>>>>;

export async function updateProfile(
  userId: string,
  input: { fullName: string; phone: string | null; citySlug: string | null; neighborhood: string | null },
) {
  let cityId: string | null = null;
  let countryId: string | null = null;
  if (input.citySlug) {
    const city = await supabase.from("cities").select("id, country_id").eq("slug", input.citySlug).maybeSingle();
    if (city.error) throw new Error(city.error.message);
    cityId = city.data?.id ?? null;
    countryId = city.data?.country_id ?? null;
  }
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: input.fullName,
      phone: input.phone,
      city_id: cityId,
      country_id: countryId,
      neighborhood: input.neighborhood,
    })
    .eq("id", userId);
  if (error) throw new Error(error.message);
}

export type ProviderOnboardingInput = {
  providerType: ProviderType;
  displayName: string;
  /** Every type of service offered; the first is the main one. */
  categorySlugs: string[];
  citySlug: string;
  serviceLocationType: LocationType;
  neighborhood: string;
  tagline: string;
  legalName: string;
  registrationNumber: string;
  businessPhone: string | null;
  addressLine: string;
  teamSize: string | null;
};

const ONBOARDING_ERRORS: Record<string, string> = {
  NOT_SIGNED_IN: "Please sign in again to continue.",
  ALREADY_PROVIDER: "You already have a provider account.",
  INVALID_NAME: "Enter a name between 2 and 80 characters.",
  TEXT_TOO_LONG: "One of the descriptions is too long.",
  INVALID_CITY: "Choose a city from the list.",
  INVALID_CATEGORY: "Choose a category from the list.",
  TOO_MANY_CATEGORIES: "Choose fewer service types.",
  CATEGORY_REQUIRED: "Choose at least one service you offer.",
};

/** Creates the provider listing, business and first branch, and grants the provider role, in one step. */
export async function createProviderAccount(input: ProviderOnboardingInput): Promise<string> {
  const isBusiness = input.providerType === "business";
  const args: Database["public"]["Functions"]["create_provider_account"]["Args"] = {
    p_provider_type: input.providerType,
    p_display_name: input.displayName,
    p_category_slug: input.categorySlugs[0] ?? "",
    p_category_slugs: input.categorySlugs,
    p_city_slug: input.citySlug,
    p_service_location_type: input.serviceLocationType,
    p_neighborhood: input.neighborhood,
    p_tagline: input.tagline,
    p_address_line: input.addressLine,
  };
  if (isBusiness) {
    args.p_legal_name = input.legalName;
    args.p_registration_number = input.registrationNumber;
    if (input.businessPhone) args.p_business_phone = input.businessPhone;
    if (input.teamSize) args.p_team_size = input.teamSize;
  }
  const { data, error } = await supabase.rpc("create_provider_account", args);
  if (error) {
    const code = Object.keys(ONBOARDING_ERRORS).find((k) => error.message.includes(k));
    throw new Error((code && ONBOARDING_ERRORS[code]) ?? "We couldn't create your provider account. Please try again.");
  }
  return data;
}

export function providerAccountQuery(userId: string) {
  return queryOptions({
    queryKey: ["provider-account", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("provider_profiles")
        .select(
          `id, slug, display_name, provider_type, tagline, bio, neighborhood, address_line, service_location_type,
           is_verified, is_active, country_id, currency_code, travel_fee_minor, min_booking_minor, accepts_instant,
           city:cities(slug, name),
           category:service_categories!primary_category_id(slug, name),
           offered:provider_categories(category:service_categories(slug, name, sort_order)),
           business:businesses(id, legal_name, registration_number, business_email, business_phone, website, team_size),
           branches:business_locations(id, name, neighborhood, address_line, phone, is_primary, is_active, city:cities(slug, name)),
           services:provider_services(count),
           hours:provider_availability(count)`,
        )
        .eq("owner_user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      return {
        ...data,
        offered: sortOffered(data.offered, data.category?.slug),
        serviceCount: data.services[0]?.count ?? 0,
        hoursCount: data.hours[0]?.count ?? 0,
        branches: [...data.branches].sort(
          (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.name.localeCompare(b.name),
        ),
      };
    },
  });
}
export type ProviderAccount = NonNullable<
  Awaited<ReturnType<NonNullable<ReturnType<typeof providerAccountQuery>["queryFn"]>>>
>;

/** Main service first, then the order categories are shown everywhere else. */
export function sortOffered(
  rows: readonly { category: { slug: string; name: string; sort_order: number } }[],
  mainSlug: string | undefined,
) {
  return rows
    .map((r) => r.category)
    .sort((a, b) => Number(b.slug === mainSlug) - Number(a.slug === mainSlug) || a.sort_order - b.sort_order)
    .map((c) => ({ slug: c.slug, name: c.name }));
}

/** Replaces the service types a provider offers; the first becomes their main service. */
export async function setProviderCategories(slugs: string[]) {
  const { error } = await supabase.rpc("set_provider_categories", { p_slugs: slugs });
  if (error) {
    const code = Object.keys(ONBOARDING_ERRORS).find((k) => error.message.includes(k));
    throw new Error((code && ONBOARDING_ERRORS[code]) ?? "We couldn't save the services you offer. Please try again.");
  }
}

async function cityBySlug(slug: string) {
  const { data, error } = await supabase.from("cities").select("id, country_id").eq("slug", slug).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error("Choose a city from the list.");
  return data;
}

export async function updateProviderProfile(
  providerId: string,
  input: {
    displayName: string;
    tagline: string | null;
    bio: string | null;
    citySlug: string;
    neighborhood: string | null;
    serviceLocationType: LocationType;
  },
) {
  const city = await cityBySlug(input.citySlug);
  const { error } = await supabase
    .from("provider_profiles")
    .update({
      display_name: input.displayName,
      tagline: input.tagline,
      bio: input.bio,
      city_id: city.id,
      neighborhood: input.neighborhood,
      service_location_type: input.serviceLocationType,
    })
    .eq("id", providerId);
  if (error) throw new Error(error.message);
}

export async function updateBusiness(
  businessId: string,
  input: {
    legalName: string;
    registrationNumber: string | null;
    businessEmail: string | null;
    businessPhone: string | null;
    website: string | null;
    teamSize: string | null;
  },
) {
  const { error } = await supabase
    .from("businesses")
    .update({
      legal_name: input.legalName,
      registration_number: input.registrationNumber,
      business_email: input.businessEmail,
      business_phone: input.businessPhone,
      website: input.website,
      team_size: input.teamSize,
    })
    .eq("id", businessId);
  if (error) throw new Error(error.message);
}

export async function addBranch(
  account: { id: string; businessId: string },
  input: { name: string; citySlug: string; neighborhood: string | null; addressLine: string | null; phone: string | null },
) {
  const city = await cityBySlug(input.citySlug);
  const { error } = await supabase.from("business_locations").insert({
    business_id: account.businessId,
    provider_id: account.id,
    name: input.name,
    country_id: city.country_id,
    city_id: city.id,
    neighborhood: input.neighborhood,
    address_line: input.addressLine,
    phone: input.phone,
  });
  if (error) throw new Error(error.message);
}

export async function removeBranch(branchId: string) {
  const { error, count } = await supabase
    .from("business_locations")
    .delete({ count: "exact" })
    .eq("id", branchId);
  if (error) throw new Error(error.message);
  if (!count) throw new Error("The main branch can't be removed.");
}

/** Remembers the phone number from a first booking so the customer isn't asked for it again. */
export async function rememberPhone(userId: string, phone: string) {
  const { error } = await supabase.from("profiles").update({ phone }).eq("id", userId).is("phone", null);
  if (error) throw new Error(error.message);
}
