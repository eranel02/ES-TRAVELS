import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth-card";
import { safeNextPath } from "@/lib/utils";
import { LoginForm } from "../auth-forms";

export async function generateMetadata() {
  return { title: (await getTranslations("auth"))("login") };
}

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const t = await getTranslations("auth");
  const next = typeof sp.next === "string" ? safeNextPath(sp.next, "") : "";
  return (
    <AuthCard title={t("loginTitle")} subtitle={t("loginSubtitle")}>
      <LoginForm next={next || undefined} linkError={sp.error === "link"} />
    </AuthCard>
  );
}
