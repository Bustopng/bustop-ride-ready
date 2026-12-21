import { describe, expect, it } from "vitest";

import { durationLabel, minorToInput, parseMoneyInput, priceLabel } from "@/lib/pricing";

describe("price labels follow each service's pricing model", () => {
  it("shows a fixed price as the amount in Naira", () => {
    expect(priceLabel({ pricing_model: "fixed", price_minor: 500000, currency_code: "NGN" })).toBe("₦5,000");
  });
  it("shows an hourly price per hour", () => {
    expect(priceLabel({ pricing_model: "hourly", price_minor: 350000, currency_code: "NGN" })).toBe("₦3,500/hr");
  });
  it("shows a starting price with From", () => {
    expect(priceLabel({ pricing_model: "starting_from", price_minor: 8000000, currency_code: "NGN" })).toBe("From ₦80,000");
  });
  it("shows quote-based services without a price", () => {
    expect(priceLabel({ pricing_model: "quote", price_minor: null, currency_code: "NGN" })).toBe("Request a quote");
  });
  it("shows duration only where it applies", () => {
    expect(durationLabel(90)).toBe("1 hr 30 min");
    expect(durationLabel(null)).toBeNull();
  });
});

describe("prices providers type in Naira are stored in kobo", () => {
  it("reads whole amounts, with or without commas", () => {
    expect(parseMoneyInput("5000")).toBe(500000);
    expect(parseMoneyInput("25,000")).toBe(2500000);
  });
  it("reads kobo", () => {
    expect(parseMoneyInput("3500.5")).toBe(350050);
  });
  it("rejects anything that is not an amount", () => {
    expect(parseMoneyInput("")).toBeNull();
    expect(parseMoneyInput("-200")).toBeNull();
    expect(parseMoneyInput("five thousand")).toBeNull();
  });
  it("shows a stored price back as typed", () => {
    expect(minorToInput(500000)).toBe("5000");
  });
});
