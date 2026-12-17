"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ForbiddenError, requirePermission } from "@/lib/auth/context";
import { publicEnv } from "@/lib/env";
import { inviteSchema, toFieldErrors, type ActionState } from "@/lib/validation/schemas";
import { headers } from "next/headers";

async function origin() {
  if (publicEnv?.NEXT_PUBLIC_SITE_URL) return publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
}

function dbError(code: string | undefined): { status: "error"; message: string } {
  if (code === "42501") return { status: "error", message: "forbidden" };
  if (code === "54000") return { status: "error", message: "limit" };
  return { status: "error", message: "generic" };
}

export async function inviteMember(slug: string, _prev: ActionState<{ link: string }>, fd: FormData): Promise<ActionState<{ link: string }>> {
  const values = { email: String(fd.get("email") ?? ""), roleId: String(fd.get("roleId") ?? "") };
  try {
    const ctx = await requirePermission(slug, "team.manage");
    const parsed = inviteSchema.safeParse(values);
    if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("create_invitation", {
      p_agency_id: ctx.agency.id,
      p_email: parsed.data.email,
      p_role_id: parsed.data.roleId,
    });
    if (error || typeof data !== "string") return { ...dbError(error?.code), values };
    revalidatePath(`/a/${slug}/team`);
    return { status: "success", data: { link: `${await origin()}/invite/${data}` } };
  } catch (e) {
    if (e instanceof ForbiddenError) return { status: "error", message: "forbidden" };
    throw e;
  }
}

const idSchema = z.uuid();

export async function revokeInvitation(slug: string, invitationId: string): Promise<ActionState> {
  try {
    const ctx = await requirePermission(slug, "team.manage");
    if (!idSchema.safeParse(invitationId).success) return { status: "error", message: "generic" };
    const supabase = await createClient();
    const { error } = await supabase
      .from("invitations")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", invitationId)
      .eq("agency_id", ctx.agency.id);
    if (error) return dbError(error.code);
    revalidatePath(`/a/${slug}/team`);
    return { status: "success" };
  } catch (e) {
    if (e instanceof ForbiddenError) return { status: "error", message: "forbidden" };
    throw e;
  }
}

export async function updateMember(
  slug: string,
  membershipId: string,
  patch: { roleId?: string; status?: "active" | "suspended" },
): Promise<ActionState> {
  try {
    const ctx = await requirePermission(slug, "team.manage");
    const parsed = z
      .object({ membershipId: z.uuid(), roleId: z.uuid().optional(), status: z.enum(["active", "suspended"]).optional() })
      .safeParse({ membershipId, ...patch });
    if (!parsed.success || (!parsed.data.roleId && !parsed.data.status)) return { status: "error", message: "generic" };
    const update: { role_id?: string; status?: string } = {};
    if (parsed.data.roleId) update.role_id = parsed.data.roleId;
    if (parsed.data.status) update.status = parsed.data.status;
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("agency_memberships")
      .update(update, { count: "exact" })
      .eq("id", parsed.data.membershipId)
      .eq("agency_id", ctx.agency.id);
    if (error) return dbError(error.code);
    if (!count) return { status: "error", message: "forbidden" };
    revalidatePath(`/a/${slug}/team`);
    return { status: "success" };
  } catch (e) {
    if (e instanceof ForbiddenError) return { status: "error", message: "forbidden" };
    throw e;
  }
}
