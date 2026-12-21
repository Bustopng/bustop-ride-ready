import { describe, expect, it } from "vitest";

import { normalizePhone } from "@/lib/phone";

describe("Nigerian phone numbers are stored with the +234 country code", () => {
  it("accepts a local number starting with 0", () => {
    expect(normalizePhone("0803 123 4567")).toBe("+2348031234567");
  });
  it("accepts a number already written with +234 or 234", () => {
    expect(normalizePhone("+234 803 123 4567")).toBe("+2348031234567");
    expect(normalizePhone("2348031234567")).toBe("+2348031234567");
  });
  it("accepts the 10 digits without the leading 0", () => {
    expect(normalizePhone("8031234567")).toBe("+2348031234567");
  });
  it("rejects numbers that are too short or are not mobile numbers", () => {
    expect(normalizePhone("080312345")).toBeNull();
    expect(normalizePhone("0123456789")).toBeNull();
    expect(normalizePhone("call me")).toBeNull();
  });
  it("keeps a valid number from another country", () => {
    expect(normalizePhone("+447911123456")).toBe("+447911123456");
  });
});
