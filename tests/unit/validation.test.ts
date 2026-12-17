import { describe, expect, it } from "vitest";
import { agencySettingsSchema, createAgencySchema, signupSchema, toFieldErrors, updatePasswordSchema } from "@/lib/validation/schemas";

describe("validation schemas", () => {
  it("returns translation keys, not English text", () => {
    const r = signupSchema.safeParse({ fullName: "A", email: "nope", password: "short" });
    expect(r.success).toBe(false);
    expect(toFieldErrors(r.error!)).toEqual({ fullName: "nameLength", email: "email", password: "passwordMin" });
  });

  it("normalizes email and slug", () => {
    expect(signupSchema.parse({ fullName: "Dana Levi", email: " Dana@Example.COM ", password: "0123456789" }).email).toBe(
      "dana@example.com",
    );
    const a = createAgencySchema.parse({
      name: "ES Travels",
      slug: "ES-Travels",
      defaultLocale: "he",
      defaultCurrency: "ILS",
      timezone: "Asia/Jerusalem",
    });
    expect(a.slug).toBe("es-travels");
  });

  it("rejects bad slugs", () => {
    for (const slug of ["a", "-abc", "abc-", "with space", "עברית"]) {
      expect(createAgencySchema.shape.slug.safeParse(slug).success, slug).toBe(false);
    }
  });

  it("checks password confirmation", () => {
    const r = updatePasswordSchema.safeParse({ password: "0123456789", confirmPassword: "0123456780" });
    expect(toFieldErrors(r.error!)).toEqual({ confirmPassword: "passwordsMismatch" });
  });

  it("turns empty optional settings into null and validates colors", () => {
    const base = {
      name: "ES",
      contactEmail: "",
      contactPhone: "",
      address: "",
      website: "",
      brandPrimary: "#0B2545",
      brandAccent: "#0f9fb5",
      defaultCurrency: "ILS",
      timezone: "Asia/Jerusalem",
      defaultLocale: "he",
    };
    const ok = agencySettingsSchema.parse(base);
    expect(ok.contactEmail).toBeNull();
    expect(ok.address).toBeNull();
    const bad = agencySettingsSchema.safeParse({ ...base, brandAccent: "teal", website: "ftp://x" });
    expect(toFieldErrors(bad.error!)).toEqual({ brandAccent: "color", website: "url" });
  });
});
