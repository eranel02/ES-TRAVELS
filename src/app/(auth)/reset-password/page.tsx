import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth-card";
import { requireUser } from "@/lib/auth/context";
import { ResetPasswordForm } from "../auth-forms";

export default async function ResetPasswordPage() {
  // The recovery link establishes a session via /auth/confirm first.
  await requireUser("/reset-password");
  const t = await getTranslations("auth");
  return (
    <AuthCard title={t("updatePasswordTitle")}>
      <ResetPasswordForm />
    </AuthCard>
  );
}
