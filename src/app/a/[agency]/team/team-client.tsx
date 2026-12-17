"use client";
import { useActionState, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Check, Copy, Link2 } from "lucide-react";
import { inviteMember, revokeInvitation, updateMember } from "@/lib/actions/team";
import { idle, type ActionState } from "@/lib/validation/schemas";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/form-status";

export type RoleOption = { id: string; label: string };

function useErrorText() {
  const t = useTranslations("team");
  return (state: ActionState<unknown>) => {
    if (state.status !== "error" || !state.message) return null;
    return state.message === "forbidden" ? t("errorForbidden") : state.message === "limit" ? t("errorLimit") : t("errorGeneric");
  };
}

export function InviteForm({ slug, roles }: { slug: string; roles: RoleOption[] }) {
  const t = useTranslations("team");
  const tc = useTranslations("common");
  const errorText = useErrorText();
  const [state, action] = useActionState(inviteMember.bind(null, slug), idle);
  const [copied, setCopied] = useState(false);
  const values = state.status === "error" ? state.values : undefined;
  const err = (k: string) => (state.status === "error" ? state.fieldErrors?.[k] : undefined);
  const link = state.status === "success" ? state.data?.link : undefined;

  return (
    <div className="flex flex-col gap-4">
      <form action={action} className="grid gap-3 sm:grid-cols-[1fr_12rem_auto] sm:items-end" noValidate>
        <Field id="invite-email" label={t("inviteEmail")} error={err("email")}>
          <Input id="invite-email" name="email" type="email" dir="ltr" autoComplete="off" defaultValue={values?.email} required />
        </Field>
        <Field id="invite-role" label={t("inviteRole")} error={err("roleId")}>
          <NativeSelect id="invite-role" name="roleId" defaultValue={values?.roleId ?? roles.find((r) => r.label)?.id}>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </NativeSelect>
        </Field>
        <SubmitButton>{t("sendInvite")}</SubmitButton>
      </form>
      {errorText(state) ? <Alert tone="danger">{errorText(state)}</Alert> : null}
      {link ? (
        <Alert tone="success">
          <p className="font-medium">{t("inviteCreated")}</p>
          <p className="mt-1 text-xs">{t("inviteLinkNotice")}</p>
          <div className="mt-2 flex items-center gap-2">
            <Link2 className="size-4 shrink-0" aria-hidden />
            <code dir="ltr" className="min-w-0 flex-1 truncate rounded bg-surface px-2 py-1 text-xs" aria-label={t("link")}>
              {link}
            </code>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={async () => {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              }}
            >
              {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
              {copied ? tc("copied") : tc("copy")}
            </Button>
          </div>
        </Alert>
      ) : null}
    </div>
  );
}

export function MemberControls({
  slug,
  membershipId,
  roleId,
  status,
  roles,
  disabled,
}: {
  slug: string;
  membershipId: string;
  roleId: string;
  status: "active" | "suspended";
  roles: RoleOption[];
  disabled: boolean;
}) {
  const t = useTranslations("team");
  const errorText = useErrorText();
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionState>(idle);
  const run = (patch: Parameters<typeof updateMember>[2]) =>
    start(async () => setResult(await updateMember(slug, membershipId, patch)));

  return (
    <div className="flex flex-wrap items-center gap-2">
      <NativeSelect
        aria-label={t("changeRole")}
        className="h-8 w-40"
        defaultValue={roleId}
        disabled={disabled || pending}
        onChange={(e) => run({ roleId: e.target.value })}
      >
        {roles.map((r) => (
          <option key={r.id} value={r.id}>
            {r.label}
          </option>
        ))}
      </NativeSelect>
      <Button
        size="sm"
        variant="outline"
        disabled={disabled || pending}
        onClick={() => run({ status: status === "active" ? "suspended" : "active" })}
      >
        {status === "active" ? t("suspend") : t("activate")}
      </Button>
      {errorText(result) ? <span role="alert" className="text-xs text-danger">{errorText(result)}</span> : null}
    </div>
  );
}

export function RevokeButton({ slug, invitationId }: { slug: string; invitationId: string }) {
  const t = useTranslations("team");
  const [pending, start] = useTransition();
  return (
    <Button size="sm" variant="ghost" className="text-danger" disabled={pending} onClick={() => start(async () => void (await revokeInvitation(slug, invitationId)))}>
      {t("revoke")}
    </Button>
  );
}
