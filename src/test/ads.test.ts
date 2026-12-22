import { describe, expect, it } from "vitest";

import { campaignDays, campaignPhase, clickRate, placementsFor, quoteCampaign } from "@/lib/ads";

describe("ad campaign cost", () => {
  it("counts the first and last day", () => {
    expect(campaignDays("2026-12-22", "2026-12-22")).toBe(1);
    expect(campaignDays("2026-12-22", "2026-12-28")).toBe(7);
    expect(campaignDays("2026-12-30", "2027-01-02")).toBe(4);
  });
  it("is the daily price times the days", () => {
    expect(quoteCampaign(500_000, "2026-12-22", "2026-12-28")).toBe(3_500_000);
  });
  it("gives no cost without a price or with dates the wrong way round", () => {
    expect(quoteCampaign(null, "2026-12-22", "2026-12-28")).toBeNull();
    expect(quoteCampaign(500_000, "2026-12-28", "2026-12-22")).toBeNull();
    expect(quoteCampaign(500_000, "", "2026-12-22")).toBeNull();
  });
});

describe("who can buy which ad", () => {
  it("lets outside advertisers buy only banners and offers", () => {
    expect(placementsFor("external").map((p) => p.value).sort()).toEqual(["banner", "sponsored_offer"]);
  });
  it("lets listed businesses buy every ad type", () => {
    expect(placementsFor("business")).toHaveLength(5);
  });
});

describe("campaign phase", () => {
  it("shows a paid campaign as scheduled, running or ended by its dates", () => {
    expect(campaignPhase("active", "2026-12-25", "2026-12-31", "2026-12-22")).toBe("scheduled");
    expect(campaignPhase("active", "2026-12-25", "2026-12-31", "2026-12-25")).toBe("running");
    expect(campaignPhase("active", "2026-12-25", "2026-12-31", "2026-12-31")).toBe("running");
    expect(campaignPhase("active", "2026-12-25", "2026-12-31", "2027-01-01")).toBe("ended");
  });
  it("never shows an unpaid campaign as running", () => {
    expect(campaignPhase("awaiting_payment", "2026-12-20", "2026-12-31", "2026-12-25")).toBe("awaiting_payment");
    expect(campaignPhase("pending_review", "2026-12-20", "2026-12-31", "2026-12-25")).toBe("pending_review");
  });
});

describe("tap rate", () => {
  it("is taps over views, and blank without views", () => {
    expect(clickRate(200, 5)).toBe("2.5%");
    expect(clickRate(0, 0)).toBe("—");
  });
});
