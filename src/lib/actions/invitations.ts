"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/context";
import type { ActionState } from "@/lib/validation/schemas";

const TOKEN_RE = /^[0-9a-f]{64}$/;

export async function acceptInvitation(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const token = String(fd.get("token") ?? "");
  await requireUser(`/invite/${token}`);
  if (!TOKEN_RE.test(token)) return { status: "error", message: "invalid" };

  const supabase = await createClient();
  const { data: agencyId, error } = await supabase.rpc("accept_invitation", { p_token: token });
  if (error) return { status: "error", message: error.code === "42501" ? "wrongEmail" : "invalid" };

  const { data: agency } = await supabase.from("agencies").select("slug").eq("id", agencyId as string).single();
  redirect(agency ? `/a/${agency.slug}` : "/");
}
