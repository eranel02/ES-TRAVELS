import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth-card";
import { isSupabaseConfigured } from "@/lib/env";
import { requireUser } from "@/lib/auth/context";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage() {
  if (!isSupabaseConfigured()) redirect("/setup");
  await requireUser("/onboarding");
  const t = await getTranslations("onboarding");
  return (
    <AuthCard title={t("title")} subtitle={t("subtitle")}>
      <OnboardingForm />
    </AuthCard>
  );
}
