// Bookings: reads for customers and providers, and the steps each side may take.
// Every step is a database function that checks who is asking and what state the booking is in;
// nothing here changes a booking directly. Payments are a separate module (Phase 5).
import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

type Enums = Database["public"]["Enums"];
export type BookingStatus = Enums["booking_status"];
export type LocationMode = Enums["booking_location_mode"];
export type BookingRole = "customer" | "provider";

export const STATUS_LABEL: Record<BookingStatus, string> = {
  requested: "Waiting for provider",
  quoted: "Price sent",
  confirmed: "Confirmed",
  in_progress: "In progress",
  collected: "Collected",
  processing: "Processing",
  out_for_delivery: "Out for delivery",
  awaiting_confirmation: "Awaiting confirmation",
  completed: "Completed",
  declined: "Declined",
  cancelled: "Cancelled",
};

export const MODE_LABEL: Record<LocationMode, string> = {
  at_provider: "At the provider's location",
  at_customer: "Home service",
  pickup_delivery: "Pickup and delivery",
};

const OPEN: BookingStatus[] = [
  "requested", "quoted", "confirmed", "in_progress", "collected", "processing", "out_for_delivery", "awaiting_confirmation",
];
export function isOpen(status: BookingStatus): boolean {
  return OPEN.includes(status);
}

/** The steps a booking goes through, in order, for its kind of service. */
export function statusSteps(mode: LocationMode): BookingStatus[] {
  return mode === "pickup_delivery"
    ? ["requested", "confirmed", "collected", "processing", "out_for_delivery", "awaiting_confirmation", "completed"]
    : ["requested", "confirmed", "in_progress", "awaiting_confirmation", "completed"];
}

/** What the provider's "next step" button says, or null when there is nothing for them to move forward. */
export function providerNextStep(status: BookingStatus, mode: LocationMode): string | null {
  if (mode === "pickup_delivery") {
    if (status === "confirmed") return "Mark as collected";
    if (status === "collected") return "Start processing";
    if (status === "processing") return "Out for delivery";
    if (status === "out_for_delivery") return "Mark as delivered";
    return null;
  }
  if (status === "confirmed") return "Start service";
  if (status === "in_progress") return "Mark as done";
  return null;
}

/** Either side can cancel before the service starts; a provider answers a new request by declining instead. */
export function canCancel(status: BookingStatus, role: BookingRole): boolean {
  if (role === "customer") return status === "requested" || status === "quoted" || status === "confirmed";
  return status === "quoted" || status === "confirmed";
}

/** The amount is known up front only for fixed prices and hourly services with a set duration. */
export function needsQuote(booking: { service_amount_minor: number | null }): boolean {
  return booking.service_amount_minor === null;
}

const MESSAGES: Record<string, string> = {
  NOT_SIGNED_IN: "Sign in to book.",
  SERVICE_UNAVAILABLE: "This service can't be booked right now.",
  OWN_SERVICE: "You can't book your own service.",
  INVALID_PHONE: "Enter a phone number the provider can reach you on.",
  MODE_NOT_OFFERED: "This service isn't offered that way.",
  BRANCH_UNAVAILABLE: "That branch isn't available. Choose another.",
  ADDRESS_REQUIRED: "Add your city and address.",
  OUTSIDE_COVERAGE: "This provider doesn't cover that area.",
  SLOT_UNAVAILABLE: "That time was just taken. Choose another time.",
  BELOW_MINIMUM: "This service is below the provider's minimum booking amount.",
  PRICE_REQUIRED: "Enter your price for this job. It can't be below your starting price.",
  INVALID_STATE: "This booking has moved on. Refresh to see its latest status.",
  NOT_ALLOWED: "You can't do that on this booking.",
  NOT_FOUND: "We couldn't find that booking.",
  NOTE_TOO_LONG: "Keep the note under 500 characters.",
};
function friendly(message: string): Error {
  const code = Object.keys(MESSAGES).find((k) => message.includes(k));
  return new Error(code ? MESSAGES[code] : "Something went wrong. Please try again.");
}

// ---------- Booking a service ----------

export function bookableServiceQuery(serviceId: string) {
  return queryOptions({
    queryKey: ["bookings", "service", serviceId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("provider_services")
        .select(
          `id, name, description, pricing_model, price_minor, currency_code, duration_minutes, service_location_type, booking_type,
           provider:provider_profiles(id, slug, display_name, owner_user_id, is_sample, travel_fee_minor, min_booking_minor,
             neighborhood, address_line,
             city:cities(slug, name), country:countries(timezone, phone_code),
             branches:business_locations(id, name, neighborhood, address_line, is_primary, is_active, city:cities(name)),
             areas:service_areas(neighborhood, travel_fee_minor, city:cities(slug, name)))`,
        )
        .eq("id", serviceId)
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) throw notFound();
      return data;
    },
  });
}
export type BookableService = Awaited<ReturnType<NonNullable<ReturnType<typeof bookableServiceQuery>["queryFn"]>>>;

export function slotsQuery(serviceId: string, date: string) {
  return queryOptions({
    queryKey: ["bookings", "slots", serviceId, date],
    staleTime: 15_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_available_slots", { p_service_id: serviceId, p_date: date });
      if (error) throw new Error(error.message);
      return data.map((r) => r.slot_start);
    },
  });
}

export type NewBooking = {
  serviceId: string;
  mode: LocationMode;
  /** ISO time of the chosen slot; ignored for as-soon-as-possible services. */
  start: string | null;
  phone: string;
  citySlug: string | null;
  neighborhood: string | null;
  addressLine: string | null;
  deliveryCitySlug: string | null;
  deliveryNeighborhood: string | null;
  deliveryAddressLine: string | null;
  note: string | null;
  branchId: string | null;
};

export async function createBooking(input: NewBooking): Promise<string> {
  const args: Database["public"]["Functions"]["create_booking"]["Args"] = {
    p_service_id: input.serviceId,
    p_location_mode: input.mode,
    p_scheduled_start: input.start ?? new Date().toISOString(),
    p_contact_phone: input.phone,
  };
  if (input.citySlug) args.p_city_slug = input.citySlug;
  if (input.neighborhood) args.p_neighborhood = input.neighborhood;
  if (input.addressLine) args.p_address_line = input.addressLine;
  if (input.deliveryCitySlug) args.p_delivery_city_slug = input.deliveryCitySlug;
  if (input.deliveryNeighborhood) args.p_delivery_neighborhood = input.deliveryNeighborhood;
  if (input.deliveryAddressLine) args.p_delivery_address_line = input.deliveryAddressLine;
  if (input.note) args.p_note = input.note;
  if (input.branchId) args.p_branch_id = input.branchId;
  const { data, error } = await supabase.rpc("create_booking", args);
  if (error) throw friendly(error.message);
  return data;
}

// ---------- Lists and detail ----------

const LIST_FIELDS = `id, reference, status, booking_type, location_mode, scheduled_start, timezone, service_name,
  total_minor, currency_code, customer_name, created_at,
  provider:provider_profiles(slug, display_name, cover_url)` as const;

export function myBookingsQuery(userId: string) {
  return queryOptions({
    queryKey: ["bookings", "mine", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select(LIST_FIELDS)
        .eq("customer_id", userId)
        .order("created_at", { ascending: false })
        .order("id")
        .limit(50);
      if (error) throw new Error(error.message);
      return data;
    },
  });
}

export function providerBookingsQuery(providerId: string) {
  return queryOptions({
    queryKey: ["bookings", "provider", providerId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select(LIST_FIELDS)
        .eq("provider_id", providerId)
        .order("scheduled_start", { ascending: false })
        .order("id")
        .limit(100);
      if (error) throw new Error(error.message);
      return data;
    },
  });
}
export type BookingSummary = Awaited<ReturnType<NonNullable<ReturnType<typeof myBookingsQuery>["queryFn"]>>>[number];

export function bookingQuery(bookingId: string) {
  return queryOptions({
    queryKey: ["bookings", "detail", bookingId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select(
          `id, reference, status, booking_type, location_mode, scheduled_start, scheduled_end, timezone, service_name,
           pricing_model, unit_price_minor, duration_minutes, currency_code, service_amount_minor, travel_fee_minor, total_minor,
           customer_id, customer_name, contact_phone, neighborhood, address_line, delivery_neighborhood, delivery_address_line,
           customer_note, provider_note, cancelled_by, created_at, provider_id,
           city:cities!bookings_city_id_fkey(name),
           delivery_city:cities!bookings_delivery_city_id_fkey(name),
           branch:business_locations(name, neighborhood, address_line, phone, city:cities(name)),
           provider:provider_profiles(slug, display_name, neighborhood, address_line, city:cities(name)),
           events:booking_events(id, status, actor_role, note, created_at)`,
        )
        .eq("id", bookingId)
        .maybeSingle();
      if (error) {
        // A malformed id is simply a booking that doesn't exist.
        if (error.code === "22P02") throw notFound();
        throw new Error(error.message);
      }
      if (!data) throw notFound();
      return { ...data, events: [...data.events].sort((a, b) => a.created_at.localeCompare(b.created_at)) };
    },
  });
}
export type BookingDetail = Awaited<ReturnType<NonNullable<ReturnType<typeof bookingQuery>["queryFn"]>>>;

// ---------- Steps ----------

export async function respondToBooking(bookingId: string, input: { accept: boolean; priceMinor: number | null; note: string | null }) {
  const args: Database["public"]["Functions"]["provider_respond_booking"]["Args"] = { p_booking_id: bookingId, p_accept: input.accept };
  if (input.priceMinor !== null) args.p_price_minor = input.priceMinor;
  if (input.note) args.p_note = input.note;
  const { error } = await supabase.rpc("provider_respond_booking", args);
  if (error) throw friendly(error.message);
}

export async function acceptQuote(bookingId: string) {
  const { error } = await supabase.rpc("customer_accept_quote", { p_booking_id: bookingId });
  if (error) throw friendly(error.message);
}

export async function advanceBooking(bookingId: string) {
  const { error } = await supabase.rpc("provider_advance_booking", { p_booking_id: bookingId });
  if (error) throw friendly(error.message);
}

export async function confirmCompletion(bookingId: string) {
  const { error } = await supabase.rpc("customer_confirm_completion", { p_booking_id: bookingId });
  if (error) throw friendly(error.message);
}

export async function cancelBooking(bookingId: string, reason: string | null) {
  const args: Database["public"]["Functions"]["cancel_booking"]["Args"] = { p_booking_id: bookingId };
  if (reason) args.p_reason = reason;
  const { error } = await supabase.rpc("cancel_booking", args);
  if (error) throw friendly(error.message);
}
