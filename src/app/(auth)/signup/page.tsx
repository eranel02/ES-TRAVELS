import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth-card";
import { safeNextPath } from "@/lib/utils";
import { SignupForm } from "../auth-forms";

export async function generateMetadata() {
  return { title: (await getTranslations("auth"))("signup") };
}

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const sp = await searchParams;
  const t = await getTranslations("auth");
  const next = typeof sp.next === "string" ? safeNextPath(sp.next, "") : "";
  return (
    <AuthCard title={t("signupTitle")} subtitle={t("signupSubtitle")}>
      <SignupForm next={next || undefined} />
    </AuthCard>
  );
}
