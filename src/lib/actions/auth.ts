"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { safeNextPath } from "@/lib/utils";
import {
  forgotPasswordSchema,
  loginSchema,
  signupSchema,
  toFieldErrors,
  updatePasswordSchema,
  type ActionState,
} from "@/lib/validation/schemas";

async function siteOrigin(): Promise<string> {
  if (publicEnv?.NEXT_PUBLIC_SITE_URL) return publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

function formValues(fd: FormData, keys: string[]): Record<string, string> {
  return Object.fromEntries(keys.map((k) => [k, String(fd.get(k) ?? "")]));
}

export async function signIn(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = formValues(fd, ["email"]);
  const parsed = loginSchema.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const message =
      error.code === "invalid_credentials"
        ? "invalidCredentials"
        : error.code === "email_not_confirmed"
          ? "emailNotConfirmed"
          : "genericError";
    return { status: "error", message, values };
  }
  redirect(safeNextPath(String(fd.get("next") ?? ""), "/"));
}

export async function signUp(
  _prev: ActionState<{ email: string }>,
  fd: FormData,
): Promise<ActionState<{ email: string }>> {
  const values = formValues(fd, ["fullName", "email"]);
  const parsed = signupSchema.safeParse({
    fullName: fd.get("fullName"),
    email: fd.get("email"),
    password: fd.get("password"),
  });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const next = safeNextPath(String(fd.get("next") ?? ""), "/");
  const supabase = await createClient();
  const locale = String(fd.get("locale")) === "en" ? "en" : "he";
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName, locale },
      emailRedirectTo: `${await siteOrigin()}/auth/confirm?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    return { status: "error", message: error.code === "weak_password" ? "passwordMin" : "genericError", values };
  }
  // With email confirmation disabled (local dev) a session exists immediately.
  if (data.session) redirect(next);
  return { status: "success", data: { email: parsed.data.email } };
}

export async function requestPasswordReset(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({ email: fd.get("email") });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error) };
  const supabase = await createClient();
  // Always report success so the form cannot be used to enumerate accounts.
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await siteOrigin()}/auth/confirm?next=/reset-password`,
  });
  return { status: "success" };
}

export async function updatePassword(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = updatePasswordSchema.safeParse({
    password: fd.get("password"),
    confirmPassword: fd.get("confirmPassword"),
  });
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { status: "error", message: error.code === "weak_password" ? "passwordMin" : "linkInvalid" };
  redirect("/");
}

/** Server Action (POST-only by construction, so it cannot be triggered cross-site via GET). */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
