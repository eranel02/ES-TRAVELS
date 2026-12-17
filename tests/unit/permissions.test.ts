import { describe, expect, it } from "vitest";
import { PERMISSIONS, PermissionSet, resolveEffectivePermissions } from "@/lib/auth/permissions";

describe("permissions", () => {
  it("owners have everything regardless of overrides", () => {
    const p = resolveEffectivePermissions({
      roleKey: "owner",
      rolePermissions: [],
      overrides: [{ permission: "finance.manage", granted: false }],
    });
    expect(p).toEqual([...PERMISSIONS]);
  });

  it("applies grants then revocations", () => {
    const p = resolveEffectivePermissions({
      roleKey: "agent",
      rolePermissions: ["leads.manage", "finance.costs.view"],
      overrides: [
        { permission: "reports.view", granted: true },
        { permission: "finance.costs.view", granted: false },
      ],
    });
    expect(p).toContain("leads.manage");
    expect(p).toContain("reports.view");
    expect(p).not.toContain("finance.costs.view");
  });

  it("ignores unknown permission keys", () => {
    const set = new PermissionSet(["leads.manage", "root.everything"]);
    expect(set.toArray()).toEqual(["leads.manage"]);
    expect(set.hasAny("team.manage", "leads.manage")).toBe(true);
    expect(set.hasAll("team.manage", "leads.manage")).toBe(false);
  });
});
