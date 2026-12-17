import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth-card";
import { isSupabaseConfigured } from "@/lib/env";

/** Shown when required configuration is missing — never a fake login. */
export default async function SetupPage() {
  if (isSupabaseConfigured()) redirect("/");
  const t = await getTranslations("setup");
  return (
    <AuthCard title={t("title")}>
      <p className="text-sm">{t("body")}</p>
      <pre dir="ltr" className="mt-4 overflow-x-auto rounded-md bg-muted p-3 text-xs">
        {`NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
NEXT_PUBLIC_SITE_URL=http://localhost:3000`}
      </pre>
      <p className="mt-4 text-sm text-muted-foreground">{t("docs")}</p>
    </AuthCard>
  );
}
