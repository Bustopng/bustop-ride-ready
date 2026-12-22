import { describe, expect, it } from "vitest";

import { MAX_OFFERED_CATEGORIES, offeredWithoutServices, toggleOffered } from "@/lib/offered-categories";

describe("offered categories", () => {
  it("lets a business pick several service types and keeps the first as the main one", () => {
    const picked = toggleOffered(toggleOffered([], "spa-wellness"), "cleaning");
    expect(picked).toEqual(["spa-wellness", "cleaning"]);
    expect(picked[0]).toBe("spa-wellness");
  });

  it("removes a service type when it is picked again", () => {
    expect(toggleOffered(["spa-wellness", "cleaning"], "spa-wellness")).toEqual(["cleaning"]);
  });

  it("ignores picks beyond the limit", () => {
    const full = Array.from({ length: MAX_OFFERED_CATEGORIES }, (_, i) => `c${i}`);
    expect(toggleOffered(full, "extra")).toEqual(full);
  });

  it("flags offered types that have no visible service yet", () => {
    const offered = [{ slug: "spa-wellness" }, { slug: "cleaning" }];
    expect(offeredWithoutServices(offered, ["spa-wellness"])).toEqual([{ slug: "cleaning" }]);
    expect(offeredWithoutServices(offered, ["spa-wellness", "cleaning"])).toEqual([]);
  });
});
