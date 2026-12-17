import { describe, expect, it } from "vitest";
import he from "../../messages/he.json";
import en from "../../messages/en.json";
import { PERMISSIONS, permissionMessageKey } from "@/lib/auth/permissions";
import { ALL_NAV_ITEMS } from "@/lib/nav";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("translations", () => {
  it("message keys never contain dots (next-intl reads them as nesting)", () => {
    const dotted = (obj: object): string[] =>
      Object.entries(obj).flatMap(([k, v]) => [...(k.includes(".") ? [k] : []), ...(v && typeof v === "object" ? dotted(v) : [])]);
    expect(dotted(he)).toEqual([]);
  });

  it("Hebrew and English have identical keys", () => {
    expect(keys(he).sort()).toEqual(keys(en).sort());
  });

  it("no empty strings", () => {
    const values = (obj: object): unknown[] =>
      Object.values(obj).flatMap((v) => (v && typeof v === "object" ? values(v) : [v]));
    for (const dict of [he, en]) {
      expect(values(dict).filter((v) => typeof v !== "string" || v.trim() === "")).toEqual([]);
    }
  });

  it("every permission and navigation item has a label", () => {
    for (const p of PERMISSIONS) {
      expect((he.permissions as Record<string, string>)[permissionMessageKey(p)], p).toBeTruthy();
      expect((en.permissions as Record<string, string>)[permissionMessageKey(p)], p).toBeTruthy();
    }
    for (const item of ALL_NAV_ITEMS) expect((he.nav as Record<string, unknown>)[item.key], item.key).toBeTruthy();
  });
});
