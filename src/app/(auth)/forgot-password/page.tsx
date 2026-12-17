import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth-card";
import { ForgotPasswordForm } from "../auth-forms";

export default async function ForgotPasswordPage() {
  const t = await getTranslations("auth");
  return (
    <AuthCard title={t("resetTitle")} subtitle={t("resetSubtitle")}>
      <ForgotPasswordForm />
    </AuthCard>
  );
}
