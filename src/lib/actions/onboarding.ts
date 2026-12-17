"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth/context";
import { createAgencySchema, toFieldErrors, type ActionState } from "@/lib/validation/schemas";

export async function createAgency(_prev: ActionState, fd: FormData): Promise<ActionState> {
  await requireUser("/onboarding");
  const values = Object.fromEntries(
    ["name", "slug", "defaultLocale", "defaultCurrency", "timezone"].map((k) => [k, String(fd.get(k) ?? "")]),
  );
  const parsed = createAgencySchema.safeParse(values);
  if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_agency", {
    p_name: parsed.data.name,
    p_slug: parsed.data.slug,
    p_default_locale: parsed.data.defaultLocale,
    p_default_currency: parsed.data.defaultCurrency,
    p_timezone: parsed.data.timezone,
  });
  if (error) {
    if (error.code === "23505") return { status: "error", fieldErrors: { slug: "slugTaken" }, values };
    if (error.code === "54000") return { status: "error", message: "limitReached", values };
    return { status: "error", message: "genericError", values };
  }
  redirect(`/a/${parsed.data.slug}`);
}
