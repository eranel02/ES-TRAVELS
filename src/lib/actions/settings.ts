"use server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ForbiddenError, requirePermission } from "@/lib/auth/context";
import { agencySettingsSchema, toFieldErrors, type ActionState } from "@/lib/validation/schemas";

const FIELDS = [
  "name",
  "contactEmail",
  "contactPhone",
  "address",
  "website",
  "brandPrimary",
  "brandAccent",
  "defaultCurrency",
  "timezone",
  "defaultLocale",
] as const;

export async function updateAgencySettings(slug: string, _prev: ActionState, fd: FormData): Promise<ActionState> {
  const values = Object.fromEntries(FIELDS.map((k) => [k, String(fd.get(k) ?? "")]));
  try {
    const ctx = await requirePermission(slug, "agency.settings.manage");
    const parsed = agencySettingsSchema.safeParse(values);
    if (!parsed.success) return { status: "error", fieldErrors: toFieldErrors(parsed.error), values };
    const v = parsed.data;
    const supabase = await createClient();
    const { error, count } = await supabase
      .from("agencies")
      .update(
        {
          name: v.name,
          contact_email: v.contactEmail,
          contact_phone: v.contactPhone,
          address: v.address ?? null,
          website: v.website,
          brand_primary: v.brandPrimary.toLowerCase(),
          brand_accent: v.brandAccent.toLowerCase(),
          default_currency: v.defaultCurrency,
          timezone: v.timezone,
          default_locale: v.defaultLocale,
        },
        { count: "exact" },
      )
      .eq("id", ctx.agency.id);
    if (error || !count) return { status: "error", message: error?.code === "42501" || !count ? "forbidden" : "generic", values };
    revalidatePath(`/a/${slug}`, "layout");
    return { status: "success" };
  } catch (e) {
    if (e instanceof ForbiddenError) return { status: "error", message: "forbidden", values };
    throw e;
  }
}
