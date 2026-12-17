/**
 * Permission catalog — mirrors `public.permissions` in
 * supabase/migrations/20261217000200_permission_catalog.sql.
 * tests/db/catalog.test.ts fails if the two drift apart.
 *
 * The database is the authority (RLS + private.has_permission). This module is
 * used for server-side guards and for deciding what the UI offers.
 */
export const PERMISSIONS = [
  "agency.settings.manage",
  "team.view",
  "team.manage",
  "audit.view",
  "leads.view_all",
  "leads.manage",
  "leads.assign",
  "customers.view_all",
  "customers.manage",
  "customers.merge",
  "passengers.sensitive.view",
  "quotations.manage",
  "bookings.manage",
  "itineraries.manage",
  "suppliers.manage",
  "documents.manage",
  "documents.sensitive.view",
  "finance.view",
  "finance.manage",
  "finance.costs.view",
  "commissions.view_all",
  "reports.view",
  "templates.manage",
  "portal.manage",
  "ai.use",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const SYSTEM_ROLES = ["owner", "manager", "agent", "finance"] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}

/** Immutable set of permissions held by the current member. */
export class PermissionSet {
  private readonly set: ReadonlySet<Permission>;

  constructor(keys: Iterable<string>) {
    const valid: Permission[] = [];
    for (const k of keys) if (isPermission(k)) valid.push(k);
    this.set = new Set(valid);
  }

  has(p: Permission): boolean {
    return this.set.has(p);
  }

  hasAll(...ps: Permission[]): boolean {
    return ps.every((p) => this.set.has(p));
  }

  hasAny(...ps: Permission[]): boolean {
    return ps.some((p) => this.set.has(p));
  }

  toArray(): Permission[] {
    return [...this.set];
  }
}

/**
 * Pure re-implementation of private.effective_permissions for unit tests and
 * UI previews ("what would this member be able to do?").
 */
export function resolveEffectivePermissions(input: {
  roleKey: string;
  rolePermissions: readonly string[];
  overrides: readonly { permission: string; granted: boolean }[];
}): Permission[] {
  if (input.roleKey === "owner") return [...PERMISSIONS];
  const result = new Set<string>(input.rolePermissions);
  for (const o of input.overrides) if (o.granted) result.add(o.permission);
  for (const o of input.overrides) if (!o.granted) result.delete(o.permission);
  return PERMISSIONS.filter((p) => result.has(p));
}

/** next-intl treats "." as nesting, so permission labels use "_" in messages. */
export function permissionMessageKey(p: Permission): string {
  return p.replaceAll(".", "_");
}
