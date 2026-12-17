import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PermissionSet, type Permission } from "./permissions";

export type CurrentUser = { id: string; email: string; fullName: string; locale: "he" | "en" };

/** Verified user for this request (JWT validated via getClaims), or null. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (!sub) return null;
  const { data: profile } = await supabase
    .from("profiles")
    .select("email, full_name, locale")
    .eq("id", sub)
    .maybeSingle();
  return {
    id: sub,
    email: profile?.email ?? (data.claims.email as string | undefined) ?? "",
    fullName: profile?.full_name ?? "",
    locale: profile?.locale === "en" ? "en" : "he",
  };
});

export async function requireUser(nextPath?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  return user;
}

export type AgencySummary = { id: string; name: string; slug: string };

/** Agencies the current user can access (RLS filters to active memberships). */
export const getMyAgencies = cache(async (): Promise<AgencySummary[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase.from("agencies").select("id, name, slug").order("name");
  if (error) throw error;
  return data ?? [];
});

export type Agency = {
  id: string;
  name: string;
  slug: string;
  logo_path: string | null;
  brand_primary: string;
  brand_accent: string;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  website: string | null;
  default_currency: string;
  timezone: string;
  default_locale: "he" | "en";
};

export type AgencyContext = {
  user: CurrentUser;
  agency: Agency;
  roleKey: string;
  roleName: { he: string; en: string };
  membershipId: string;
  permissions: PermissionSet;
};

/**
 * Resolves the agency from the URL slug for the current user. RLS guarantees
 * that a non-member gets no row, which we turn into a 404 (no existence leak).
 */
export const getAgencyContext = cache(async (slug: string): Promise<AgencyContext> => {
  const user = await requireUser(`/a/${slug}`);
  const supabase = await createClient();

  const { data: agency } = await supabase
    .from("agencies")
    .select(
      "id, name, slug, logo_path, brand_primary, brand_accent, contact_email, contact_phone, address, website, default_currency, timezone, default_locale",
    )
    .eq("slug", slug)
    .maybeSingle<Agency>();
  if (!agency) notFound();

  const [{ data: membership }, { data: perms, error: permError }] = await Promise.all([
    supabase
      .from("agency_memberships")
      .select("id, role:roles(key, name_he, name_en)")
      .eq("agency_id", agency.id)
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle<{ id: string; role: { key: string; name_he: string; name_en: string } | null }>(),
    supabase.rpc("current_user_permissions", { p_agency_id: agency.id }),
  ]);
  if (!membership || permError) notFound();

  return {
    user,
    agency,
    roleKey: membership.role?.key ?? "",
    roleName: { he: membership.role?.name_he ?? "", en: membership.role?.name_en ?? "" },
    membershipId: membership.id,
    permissions: new PermissionSet((perms as string[] | null) ?? []),
  };
});

export class ForbiddenError extends Error {
  constructor(public readonly permission: Permission) {
    super(`Missing permission: ${permission}`);
  }
}

/** Server-side guard for Server Actions. The database re-checks via RLS. */
export async function requirePermission(slug: string, permission: Permission): Promise<AgencyContext> {
  const ctx = await getAgencyContext(slug);
  if (!ctx.permissions.has(permission)) throw new ForbiddenError(permission);
  return ctx;
}
