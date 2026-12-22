import { describe, expect, it } from "vitest";

import { canAdminCancel, canShowProvider, groupCategories, pageCount, providerActions, type OpsCategory } from "@/lib/admin";

describe("what an administrator may do to a business", () => {
  it("offers verification only to real businesses that aren't verified yet", () => {
    expect(providerActions({ is_active: true, is_verified: false, is_sample: false })).toEqual(["verify", "hide"]);
    expect(providerActions({ is_active: true, is_verified: false, is_sample: true })).toEqual(["hide"]);
  });
  it("lets verification be removed", () => {
    expect(providerActions({ is_active: false, is_verified: true, is_sample: false })).toEqual(["unverify", "show"]);
  });
  it("shows a hidden business only when it has something to book", () => {
    expect(canShowProvider({ service_count: 0 })).toBe(false);
    expect(canShowProvider({ service_count: 2 })).toBe(true);
  });
});

describe("stepping in on bookings", () => {
  it("allows cancelling any booking that hasn't finished", () => {
    expect(canAdminCancel("requested")).toBe(true);
    expect(canAdminCancel("in_progress")).toBe(true);
    expect(canAdminCancel("awaiting_confirmation")).toBe(true);
  });
  it("never cancels a finished booking", () => {
    expect(canAdminCancel("completed")).toBe(false);
    expect(canAdminCancel("declined")).toBe(false);
    expect(canAdminCancel("cancelled")).toBe(false);
  });
});

describe("lists", () => {
  it("pages 25 at a time", () => {
    expect(pageCount(0)).toBe(1);
    expect(pageCount(25)).toBe(1);
    expect(pageCount(26)).toBe(2);
  });
  it("puts each category under its main category", () => {
    const cat = (id: string, parent_id: string | null): OpsCategory => ({
      id, parent_id: parent_id as string, name: id, slug: id, description: "", default_booking_type: "scheduled",
      sort_order: 1, is_active: true, service_count: 0,
    });
    const groups = groupCategories([cat("spa", null), cat("massage", "spa"), cat("cleaning", null)]);
    expect(groups.map((g) => [g.parent.id, g.children.map((c) => c.id)])).toEqual([["spa", ["massage"]], ["cleaning", []]]);
  });
});
