import { describe, expect, it } from "vitest";

import { canCancel, providerNextStep, statusSteps } from "@/lib/bookings";
import { dateKey, formatDayTime, upcomingDays } from "@/lib/datetime";

describe("booking steps", () => {
  it("appointments go from confirmed to in progress to done", () => {
    expect(providerNextStep("confirmed", "at_provider")).toBe("Start service");
    expect(providerNextStep("in_progress", "at_customer")).toBe("Mark as done");
  });
  it("pickup and delivery tracks collection, processing and delivery", () => {
    expect(statusSteps("pickup_delivery")).toEqual([
      "requested", "confirmed", "collected", "processing", "out_for_delivery", "awaiting_confirmation", "completed",
    ]);
    expect(providerNextStep("confirmed", "pickup_delivery")).toBe("Mark as collected");
    expect(providerNextStep("out_for_delivery", "pickup_delivery")).toBe("Mark as delivered");
  });
  it("only the customer completes a booking", () => {
    expect(providerNextStep("awaiting_confirmation", "at_provider")).toBeNull();
    expect(providerNextStep("completed", "pickup_delivery")).toBeNull();
  });
  it("either side can cancel only before the service starts", () => {
    expect(canCancel("requested", "customer")).toBe(true);
    expect(canCancel("confirmed", "provider")).toBe(true);
    expect(canCancel("requested", "provider")).toBe(false);
    expect(canCancel("in_progress", "customer")).toBe(false);
    expect(canCancel("collected", "provider")).toBe(false);
  });
});

describe("appointment times use the provider's time zone", () => {
  it("shows a time in Lagos regardless of the viewer's clock", () => {
    expect(formatDayTime("2026-12-21T08:30:00Z", "Africa/Lagos")).toBe("Mon 21 Dec, 9:30am");
  });
  it("starts the date picker on the provider's today", () => {
    const lateEvening = new Date("2026-12-21T23:30:00Z"); // already the 22nd in Lagos
    expect(dateKey(lateEvening, "Africa/Lagos")).toBe("2026-12-22");
    const days = upcomingDays("Africa/Lagos", 14, lateEvening);
    expect(days).toHaveLength(14);
    expect(days[0]?.key).toBe("2026-12-22");
    expect(days[13]?.key).toBe("2027-01-04");
  });
});
