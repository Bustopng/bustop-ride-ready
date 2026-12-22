// Counting ad views, taps and bookings. Tracking must never get in the way of the page, so nothing here throws.
import { supabase } from "@/integrations/supabase/client";

const SESSION_KEY = "bustop_ad_sid";
const CLICK_KEY = "bustop_ad_click";
const CLICK_MEMORY_MS = 30 * 86_400_000;

/** An anonymous id for this browser, used only to avoid counting the same person twice. */
export function adSessionId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    let id = window.localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

export async function recordAdEvent(campaignId: string, type: "impression" | "click" | "engagement"): Promise<boolean> {
  const session = adSessionId();
  if (!session) return false;
  try {
    const { data, error } = await supabase.rpc("record_ad_event", {
      p_campaign_id: campaignId, p_event_type: type, p_session_id: session,
    });
    return !error && data === true;
  } catch {
    return false;
  }
}

/** Remembers which ad led to a business, so a later booking form can be counted as a follow-up. */
export function rememberAdClick(campaignId: string, providerSlug: string) {
  try {
    window.localStorage.setItem(CLICK_KEY, JSON.stringify({ c: campaignId, s: providerSlug, t: Date.now() }));
  } catch {
    // Private browsing: the tap itself is still counted.
  }
}

export function lastAdClick(providerSlug: string, now = Date.now()): string | null {
  try {
    const raw = window.localStorage.getItem(CLICK_KEY);
    if (!raw) return null;
    const saved: unknown = JSON.parse(raw);
    if (typeof saved !== "object" || saved === null) return null;
    const { c, s, t } = saved as { c?: unknown; s?: unknown; t?: unknown };
    if (typeof c !== "string" || s !== providerSlug || typeof t !== "number" || now - t > CLICK_MEMORY_MS) return null;
    return c;
  } catch {
    return null;
  }
}

/** Asks the database to link a new booking to the ad that led to it; the database decides whether it counts. */
export async function attributeBooking(bookingId: string): Promise<void> {
  // Without a browser id the database can still match a tap made while signed in.
  const session = adSessionId() ?? "";
  try {
    await supabase.rpc("attribute_booking_to_ad", { p_booking_id: bookingId, p_session_id: session });
  } catch {
    // The booking is already made; attribution is best effort.
  }
}
