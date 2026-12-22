import { describe, expect, it } from "vitest";
import { validateMessage } from "@/lib/chat";
describe("chat message validation", () => {
  it("rejects blank messages", () => { expect(() => validateMessage(" \n ")).toThrow("Write a message first"); });
  it("allows up to 2,000 characters", () => {
    expect(validateMessage("a".repeat(2000))).toHaveLength(2000);
    expect(() => validateMessage("a".repeat(2001))).toThrow("2,000");
  });
  it("preserves content while trimming outer whitespace", () => { expect(validateMessage("  Hello\nPlease bring towels.  ")).toBe("Hello\nPlease bring towels."); });
});
