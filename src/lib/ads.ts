// Advertising: accounts, campaigns, prices and reports. Every change goes through a checked database
// function; this module holds no payment-gateway code and never marks anything as paid by itself.
import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Enums = Database["public"]["Enums"];
export type AdPlacement = Enums["ad_placement"];
export type AdStatus = Enums["ad_status"];
export type AdvertiserType = Enums["advertiser_type"];

export type PlacementInfo = {
  value: AdPlacement;
  label: string;
  where: string;
  /** Shown as a business card, so only a business listed on BUSTOP can buy it. */
  needsBusiness: boolean;
  usesCopy: boolean;
  category: "required" | "optional";
  usesKeywords: boolean;
};

export const PLACEMENTS: readonly PlacementInfo[] = [
  { value: "featured_card", label: "Featured business card", where: "Your business card in the Featured row on the home page.", needsBusiness: true, usesCopy: false, category: "optional", usesKeywords: false },
  { value: "sponsored_section", label: "Sponsored category section", where: "Your business at the top of a service category page.", needsBusiness: true, usesCopy: false, category: "required", usesKeywords: false },
  { value: "sponsored_search", label: "Sponsored search result", where: "Your business above the results when customers search.", needsBusiness: true, usesCopy: false, category: "optional", usesKeywords: true },
  { value: "banner", label: "Promotional banner", where: "A large banner near the top of the home page.", needsBusiness: false, usesCopy: true, category: "optional", usesKeywords: false },
  { value: "sponsored_offer", label: "Sponsored offer", where: "An offer card on the home page and category pages.", needsBusiness: false, usesCopy: true, category: "optional", usesKeywords: false },
];

export function placementInfo(value: AdPlacement): PlacementInfo {
  const found = PLACEMENTS.find((p) => p.value === value);
  if (!found) throw new Error("Unknown ad type");
  return found;
}

/** The ad types this kind of advertiser may buy. */
export function placementsFor(type: AdvertiserType): PlacementInfo[] {
  return PLACEMENTS.filter((p) => type === "business" || !p.needsBusiness);
}

const DAY_MS = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date as the database sees it (UTC). */
export function todayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/** Days a campaign runs, counting both the first and last day; 0 when the dates are not valid. */
export function campaignDays(start: string, end: string): number {
  if (!ISO_DAY.test(start) || !ISO_DAY.test(end)) return 0;
  const days = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY_MS) + 1;
  return Number.isFinite(days) && days > 0 ? days : 0;
}

/** Cost in minor units: the daily price times the days. Null when there is no price or the dates are not valid. */
export function quoteCampaign(pricePerDayMinor: number | null, start: string, end: string): number | null {
  const days = campaignDays(start, end);
  if (pricePerDayMinor === null || pricePerDayMinor <= 0 || days === 0) return null;
  return pricePerDayMinor * days;
}

export type CampaignPhase =
  | "pending_review" | "rejected" | "awaiting_payment" | "scheduled" | "running" | "ended" | "paused" | "cancelled";

/** What the advertiser should read: a paid campaign is scheduled, running or ended depending on its dates. */
export function campaignPhase(status: AdStatus, start: string, end: string, today: string): CampaignPhase {
  if (status !== "active") return status;
  if (today < start) return "scheduled";
  if (today > end) return "ended";
  return "running";
}

export const PHASE_LABEL: Record<CampaignPhase, string> = {
  pending_review: "Waiting for review",
  rejected: "Needs changes",
  awaiting_payment: "Waiting for payment",
  scheduled: "Scheduled",
  running: "Running",
  ended: "Ended",
  paused: "Paused",
  cancelled: "Cancelled",
};

export function clickRate(impressions: number, clicks: number): string {
  if (impressions <= 0) return "—";
  return `${((clicks / impressions) * 100).toFixed(1)}%`;
}

export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
}

const ERRORS: Record<string, string> = {
  NOT_SIGNED_IN: "Please sign in again to continue.",
  NOT_ALLOWED: "You don’t have permission to do that.",
  ALREADY_ADVERTISER: "You already have an advertiser account.",
  NO_BUSINESS: "Set up your business on BUSTOP first.",
  NO_ADVERTISER: "Create your advertiser account first.",
  ADVERTISER_SUSPENDED: "Your advertiser account is suspended. Contact BUSTOP support.",
  INVALID_NAME: "Enter a name between 2 and 80 characters.",
  INVALID_EMAIL: "Enter a valid contact email.",
  INVALID_WEBSITE: "Enter a website that starts with https://",
  INVALID_PHONE: "Enter a shorter phone number.",
  PLACEMENT_UNAVAILABLE: "This ad type is not on sale yet.",
  PLACEMENT_NEEDS_BUSINESS: "This ad type is only for businesses listed on BUSTOP.",
  INVALID_DATES: "Choose a start date from today onwards and an end date after it.",
  INVALID_LENGTH: "Choose a number of days within the allowed range.",
  INVALID_HEADLINE: "Enter a headline between 2 and 70 characters.",
  TEXT_TOO_LONG: "Shorten the text.",
  BUSINESS_NOT_LISTED: "Your business must be visible on BUSTOP before it can be advertised.",
  INVALID_URL: "Enter the web address customers should open, starting with https://",
  INVALID_IMAGE: "Upload the picture again.",
  INVALID_CATEGORY: "Choose a service from the list.",
  CATEGORY_REQUIRED: "Choose the service category this ad appears in.",
  INVALID_CITY: "Choose a city from the list.",
  TOO_MANY_KEYWORDS: "Use up to 8 search words.",
  CAMPAIGN_LOCKED: "This campaign can no longer be edited.",
  INVALID_ACTION: "That isn’t possible for this campaign right now. Refresh and try again.",
  NOTE_REQUIRED: "Explain what needs to change.",
  MANUAL_PAYMENT_OFF: "Bank-transfer payment is switched off in the ad settings.",
  INVALID_PRICE: "Enter a price above zero.",
  PRICE_REQUIRED: "Set a price before putting this ad type on sale.",
  INVALID_WINDOW: "Choose between 1 and 30 days.",
};

function friendly(message: string): Error {
  const code = Object.keys(ERRORS).find((key) => message.includes(key));
  return new Error((code && ERRORS[code]) || "Something went wrong. Please try again.");
}

// ---------- Prices and settings ----------

export const adPricesQuery = queryOptions({
  queryKey: ["ads", "prices"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("ad_placement_prices")
      .select("placement, currency_code, price_per_day_minor, min_days, max_days, is_enabled");
    if (error) throw new Error("We couldn’t load ad prices. Please try again.");
    return data;
  },
});
export type AdPrice = Awaited<ReturnType<NonNullable<typeof adPricesQuery.queryFn>>>[number];

export const adSettingsQuery = queryOptions({
  queryKey: ["ads", "settings"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("ad_settings")
      .select("manual_payment_enabled, payment_instructions, attribution_window_days")
      .maybeSingle();
    if (error || !data) throw new Error("We couldn’t load the ad settings. Please try again.");
    return data;
  },
});

// ---------- Advertiser account ----------

export function advertiserQuery(userId: string) {
  return queryOptions({
    queryKey: ["ads", "advertiser", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("advertisers")
        .select("id, advertiser_type, name, contact_email, contact_phone, website, is_suspended, provider_id")
        .eq("owner_user_id", userId)
        .maybeSingle();
      if (error) throw new Error("We couldn’t load your advertiser account. Please try again.");
      return data;
    },
  });
}

export async function createAdvertiser(input: {
  type: AdvertiserType; name: string; email: string; phone: string; website: string;
}) {
  const args: Database["public"]["Functions"]["create_advertiser_account"]["Args"] = {
    p_type: input.type, p_name: input.name, p_email: input.email,
  };
  if (input.phone.trim()) args.p_phone = input.phone.trim();
  if (input.website.trim()) args.p_website = input.website.trim();
  const { error } = await supabase.rpc("create_advertiser_account", args);
  if (error) throw friendly(error.message);
}

// ---------- Campaigns ----------

const CAMPAIGN_FIELDS = `id, advertiser_id, placement, status, name, headline, body, cta_label, image_path, destination_url,
  keywords, start_date, end_date, price_per_day_minor, total_minor, currency_code, review_note, created_at,
  category:service_categories(name, slug), city:cities(name, slug),
  provider:provider_profiles(slug, display_name),
  advertiser:advertisers(id, name, advertiser_type, contact_email, is_suspended),
  payment:ad_payments(reference, status, amount_minor, currency_code, method, confirmed_at)` as const;

export type CampaignStats = {
  impressions: number; clicks: number; engagements: number; bookings: number; completed: number; bookingValueMinor: number;
};
const NO_STATS: CampaignStats = { impressions: 0, clicks: 0, engagements: 0, bookings: 0, completed: 0, bookingValueMinor: 0 };

async function loadStats(advertiserId?: string): Promise<Map<string, CampaignStats>> {
  const { data, error } = await supabase.rpc("get_ad_campaign_stats", advertiserId ? { p_advertiser_id: advertiserId } : {});
  if (error) throw new Error("We couldn’t load ad results. Please try again.");
  return new Map(
    data.map((r) => [r.campaign_id, {
      impressions: Number(r.impressions), clicks: Number(r.clicks), engagements: Number(r.engagements),
      bookings: Number(r.booking_count), completed: Number(r.completed_count), bookingValueMinor: Number(r.booking_value_minor),
    }]),
  );
}

function shape<T extends { id: string }>(row: T, stats: Map<string, CampaignStats>) {
  return { ...row, stats: stats.get(row.id) ?? NO_STATS };
}

export function myCampaignsQuery(advertiserId: string) {
  return queryOptions({
    queryKey: ["ads", "campaigns", "mine", advertiserId],
    queryFn: async () => {
      const [rows, stats] = await Promise.all([
        supabase.from("ad_campaigns").select(CAMPAIGN_FIELDS).eq("advertiser_id", advertiserId)
          .order("created_at", { ascending: false }).order("id").limit(200),
        loadStats(advertiserId),
      ]);
      if (rows.error) throw new Error("We couldn’t load your campaigns. Please try again.");
      return rows.data.map((r) => shape(r, stats));
    },
  });
}
export type Campaign = Awaited<ReturnType<NonNullable<ReturnType<typeof myCampaignsQuery>["queryFn"]>>>[number];

export function campaignQuery(campaignId: string) {
  return queryOptions({
    queryKey: ["ads", "campaigns", "detail", campaignId],
    queryFn: async () => {
      const row = await supabase.from("ad_campaigns").select(CAMPAIGN_FIELDS).eq("id", campaignId).maybeSingle();
      if (row.error) throw new Error("We couldn’t load this campaign. Please try again.");
      if (!row.data) return null;
      const [stats, daily] = await Promise.all([
        loadStats(row.data.advertiser_id),
        supabase.rpc("get_ad_campaign_daily", { p_campaign_id: campaignId }),
      ]);
      if (daily.error) throw new Error("We couldn’t load this campaign’s results. Please try again.");
      return {
        campaign: shape(row.data, stats),
        daily: daily.data.map((d) => ({
          day: d.day, impressions: Number(d.impressions), clicks: Number(d.clicks),
          engagements: Number(d.engagements), bookings: Number(d.booking_count),
        })),
      };
    },
  });
}

export type CampaignInput = {
  campaignId?: string | undefined;
  placement: AdPlacement;
  name: string;
  headline: string;
  body: string;
  ctaLabel: string;
  imagePath: string | null;
  destinationUrl: string;
  categorySlug: string | null;
  citySlug: string | null;
  keywords: string[];
  startDate: string;
  endDate: string;
};

export async function saveCampaign(input: CampaignInput): Promise<string> {
  const args: Database["public"]["Functions"]["save_ad_campaign"]["Args"] = {
    p_placement: input.placement, p_name: input.name, p_headline: input.headline,
    p_start_date: input.startDate, p_end_date: input.endDate, p_keywords: input.keywords,
  };
  if (input.body.trim()) args.p_body = input.body.trim();
  if (input.ctaLabel.trim()) args.p_cta_label = input.ctaLabel.trim();
  if (input.imagePath) args.p_image_path = input.imagePath;
  if (input.destinationUrl.trim()) args.p_destination_url = input.destinationUrl.trim();
  if (input.categorySlug) args.p_category_slug = input.categorySlug;
  if (input.citySlug) args.p_city_slug = input.citySlug;
  if (input.campaignId) args.p_campaign_id = input.campaignId;
  const { data, error } = await supabase.rpc("save_ad_campaign", args);
  if (error) throw friendly(error.message);
  return data;
}

export async function setCampaignState(campaignId: string, action: "pause" | "resume" | "cancel") {
  const { error } = await supabase.rpc("advertiser_set_campaign_state", { p_campaign_id: campaignId, p_action: action });
  if (error) throw friendly(error.message);
}

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Stores an ad picture in the advertiser's own private folder and returns where it was saved. */
export async function uploadCreative(userId: string, file: File): Promise<string> {
  const ext = IMAGE_TYPES[file.type];
  if (!ext) throw new Error("Use a JPG, PNG or WebP picture.");
  if (file.size > MAX_IMAGE_BYTES) throw new Error("Use a picture smaller than 2 MB.");
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("ad-creatives").upload(path, file, { contentType: file.type });
  if (error) throw new Error("We couldn’t upload that picture. Please try again.");
  return path;
}

/** A short-lived private link so the advertiser and reviewers can see a picture before the ad is live. */
export function creativePreviewQuery(path: string | null) {
  return queryOptions({
    queryKey: ["ads", "creative", path],
    staleTime: 30 * 60_000,
    queryFn: async () => {
      if (!path) return null;
      const { data, error } = await supabase.storage.from("ad-creatives").createSignedUrl(path, 3600);
      if (error) return null;
      return data.signedUrl;
    },
  });
}

// ---------- What visitors see ----------

export type ActiveAd = {
  campaignId: string;
  headline: string;
  body: string | null;
  ctaLabel: string | null;
  imageUrl: string | null;
  destinationUrl: string | null;
  advertiserName: string;
  provider: {
    id: string; slug: string; display_name: string; tagline: string | null; cover_url: string | null;
    category_image_url: string | null; neighborhood: string | null; city_name: string;
    service_location_type: Enums["service_location_type"]; currency_code: string; is_verified: boolean;
    rating_avg: number; rating_count: number; from_price_minor: number | null;
  } | null;
};

export function activeAdsQuery(input: {
  placement: AdPlacement; category?: string | undefined; city?: string | undefined; q?: string | undefined; limit?: number;
}) {
  const q = input.q?.trim() ? input.q.trim().slice(0, 80) : null;
  return queryOptions({
    queryKey: ["ads", "active", input.placement, input.category ?? null, input.city ?? null, q, input.limit ?? 3],
    staleTime: 60_000,
    queryFn: async (): Promise<ActiveAd[]> => {
      const args: Database["public"]["Functions"]["get_active_ads"]["Args"] = { p_placement: input.placement, p_limit: input.limit ?? 3 };
      if (input.category) args.p_category_slug = input.category;
      if (input.city) args.p_city_slug = input.city;
      if (q) args.p_query = q;
      const { data, error } = await supabase.rpc("get_active_ads", args);
      // An ad that fails to load must never break the page it sits on.
      if (error) return [];
      return data.map((r) => {
        const slug = r.slug as string | null;
        return {
          campaignId: r.campaign_id,
          headline: r.headline,
          body: r.body as string | null,
          ctaLabel: r.cta_label as string | null,
          imageUrl: r.has_image ? `/api/public/ad-image/${r.campaign_id}` : null,
          destinationUrl: r.destination_url as string | null,
          advertiserName: r.advertiser_name,
          provider: slug
            ? {
                id: r.id, slug, display_name: r.display_name, tagline: r.tagline as string | null,
                cover_url: r.cover_url as string | null, category_image_url: r.category_image_url as string | null,
                neighborhood: r.neighborhood as string | null, city_name: r.city_name,
                service_location_type: r.service_location_type, currency_code: r.currency_code,
                is_verified: r.is_verified, rating_avg: Number(r.rating_avg), rating_count: r.rating_count,
                from_price_minor: (r.from_price_minor as number | null) === null ? null : Number(r.from_price_minor),
              }
            : null,
        };
      });
    },
  });
}

// ---------- Administrators ----------

export const ADMIN_PAGE_SIZE = 25;

export function adminCampaignsQuery(status: AdStatus | "all", page: number) {
  return queryOptions({
    queryKey: ["ads", "admin", "campaigns", status, page],
    queryFn: async () => {
      let query = supabase.from("ad_campaigns").select(CAMPAIGN_FIELDS, { count: "exact" });
      if (status !== "all") query = query.eq("status", status);
      const [rows, stats] = await Promise.all([
        query.order("created_at", { ascending: false }).order("id")
          .range((page - 1) * ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE - 1),
        loadStats(),
      ]);
      if (rows.error) throw new Error("We couldn’t load campaigns. Please try again.");
      return { campaigns: rows.data.map((r) => shape(r, stats)), total: rows.count ?? 0 };
    },
  });
}

export function adminAdvertisersQuery(page: number) {
  return queryOptions({
    queryKey: ["ads", "admin", "advertisers", page],
    queryFn: async () => {
      const { data, error, count } = await supabase
        .from("advertisers")
        .select("id, name, advertiser_type, contact_email, contact_phone, website, is_suspended, created_at", { count: "exact" })
        .order("created_at", { ascending: false }).order("id")
        .range((page - 1) * ADMIN_PAGE_SIZE, page * ADMIN_PAGE_SIZE - 1);
      if (error) throw new Error("We couldn’t load advertisers. Please try again.");
      return { advertisers: data, total: count ?? 0 };
    },
  });
}

export const adminOverviewQuery = queryOptions({
  queryKey: ["ads", "admin", "overview"],
  queryFn: async () => {
    const [overview, revenue] = await Promise.all([supabase.rpc("admin_ad_overview"), supabase.rpc("admin_ad_revenue_report")]);
    if (overview.error || revenue.error) throw new Error("We couldn’t load the advertising report. Please try again.");
    return {
      totals: overview.data.map((o) => ({
        currency: o.currency_code, confirmedMinor: Number(o.confirmed_minor), awaitingMinor: Number(o.awaiting_minor),
        pendingReview: Number(o.pending_review), awaitingPayment: Number(o.awaiting_payment),
        running: Number(o.running), advertisers: Number(o.advertiser_count),
      })),
      revenue: revenue.data.map((r) => ({
        month: r.month, placement: r.placement, currency: r.currency_code,
        payments: Number(r.payment_count), revenueMinor: Number(r.revenue_minor),
      })),
    };
  },
});

export async function reviewCampaign(input: { campaignId: string; approve: boolean; note: string }) {
  const { error } = await supabase.rpc("admin_review_ad_campaign", {
    p_campaign_id: input.campaignId, p_approve: input.approve, p_note: input.note,
  });
  if (error) throw friendly(error.message);
}

export async function confirmAdPayment(input: { campaignId: string; note: string }) {
  const { error } = await supabase.rpc("admin_confirm_ad_payment", { p_campaign_id: input.campaignId, p_note: input.note });
  if (error) throw friendly(error.message);
}

export async function adminSetCampaignState(input: { campaignId: string; action: "pause" | "resume" | "cancel" }) {
  const { error } = await supabase.rpc("admin_set_ad_campaign_state", { p_campaign_id: input.campaignId, p_action: input.action });
  if (error) throw friendly(error.message);
}

export async function setAdPrice(input: {
  placement: AdPlacement; pricePerDayMinor: number | null; minDays: number; maxDays: number; enabled: boolean;
}) {
  const { error } = await supabase.rpc("admin_set_ad_price", {
    p_placement: input.placement,
    // The generated type has no null here, but an empty price is how an ad type is taken off sale.
    p_price_per_day_minor: input.pricePerDayMinor as number,
    p_min_days: input.minDays, p_max_days: input.maxDays, p_enabled: input.enabled,
  });
  if (error) throw friendly(error.message);
}

export async function updateAdSettings(input: { manualPayment: boolean; instructions: string; windowDays: number }) {
  const { error } = await supabase.rpc("admin_update_ad_settings", {
    p_manual_payment_enabled: input.manualPayment, p_payment_instructions: input.instructions,
    p_attribution_window_days: input.windowDays,
  });
  if (error) throw friendly(error.message);
}

export async function setAdvertiserSuspended(input: { advertiserId: string; suspended: boolean }) {
  const { error } = await supabase.rpc("admin_set_advertiser_suspended", {
    p_advertiser_id: input.advertiserId, p_suspended: input.suspended,
  });
  if (error) throw friendly(error.message);
}
