"use client";
import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { acceptInvitation } from "@/lib/actions/invitations";
import { idle } from "@/lib/validation/schemas";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/form-status";

export function AcceptInviteForm({ token }: { token: string }) {
  const t = useTranslations("invite");
  const [state, action] = useActionState(acceptInvitation, idle);
  return (
    <form action={action} className="flex flex-col gap-4">
      {state.status === "error" ? (
        <Alert tone="danger">{state.message === "wrongEmail" ? t("wrongEmail") : t("invalid")}</Alert>
      ) : null}
      <input type="hidden" name="token" value={token} />
      <SubmitButton className="w-full">{t("accept")}</SubmitButton>
    </form>
  );
}
