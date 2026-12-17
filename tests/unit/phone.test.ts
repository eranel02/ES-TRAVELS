import { describe, expect, it } from "vitest";
import { normalizePhone, whatsappLink } from "@/lib/phone";

describe("phone normalization", () => {
  it.each([
    ["050-123-4567", "+972501234567"],
    ["+972 50 123 4567", "+972501234567"],
    ["00972501234567", "+972501234567"],
    ["972501234567", "+972501234567"],
    ["+1 (212) 555-0100", "+12125550100"],
  ])("%s → %s", (input, expected) => {
    expect(normalizePhone(input)).toBe(expected);
  });

  it("rejects garbage", () => {
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone("12")).toBeNull();
    expect(normalizePhone("hello")).toBeNull();
  });

  it("builds wa.me links with an encoded Hebrew message", () => {
    expect(whatsappLink("+972501234567", "שלום דנה")).toBe(
      "https://wa.me/972501234567?text=%D7%A9%D7%9C%D7%95%D7%9D%20%D7%93%D7%A0%D7%94",
    );
  });
});
