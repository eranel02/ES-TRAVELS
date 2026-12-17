"use client";
import Link from "next/link";
import { useActionState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { requestPasswordReset, signIn, signUp, updatePassword } from "@/lib/actions/auth";
import { idle, type ActionState } from "@/lib/validation/schemas";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/form-status";

function useAuthT() {
  return useTranslations("auth");
}

function fieldProps(state: ActionState<unknown>, name: string) {
  const error = state.status === "error" ? state.fieldErrors?.[name] : undefined;
  return {
    id: name,
    name,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${name}-error` : undefined,
    defaultValue: state.status === "error" ? state.values?.[name] : undefined,
  };
}

function errorOf(state: ActionState, name: string) {
  return state.status === "error" ? state.fieldErrors?.[name] : undefined;
}

function FormError({ state }: { state: ActionState }) {
  const t = useAuthT();
  const tv = useTranslations("validation");
  if (state.status !== "error" || !state.message) return null;
  const msg = state.message === "passwordMin" ? tv("passwordMin") : t(state.message as Parameters<typeof t>[0]);
  return <Alert tone="danger">{msg}</Alert>;
}

export function LoginForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const t = useAuthT();
  const [state, action] = useActionState(signIn, idle);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {linkError ? <Alert tone="warning">{t("linkInvalid")}</Alert> : null}
      <FormError state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field id="email" label={t("email")} error={errorOf(state, "email")}>
        <Input {...fieldProps(state, "email")} type="email" autoComplete="email" dir="ltr" required />
      </Field>
      <Field id="password" label={t("password")} error={errorOf(state, "password")}>
        <Input {...fieldProps(state, "password")} defaultValue={undefined} type="password" autoComplete="current-password" dir="ltr" required />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm text-accent hover:underline">
          {t("forgotPassword")}
        </Link>
      </div>
      <SubmitButton className="w-full">{t("login")}</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        {t("noAccount")}{" "}
        <Link href={next ? `/signup?next=${encodeURIComponent(next)}` : "/signup"} className="text-accent hover:underline">
          {t("signup")}
        </Link>
      </p>
    </form>
  );
}

export function SignupForm({ next }: { next?: string }) {
  const t = useAuthT();
  const locale = useLocale();
  const [state, action] = useActionState(signUp, idle);
  if (state.status === "success") {
    const email = state.data?.email ?? "";
    return (
      <Alert tone="success">
        <p className="font-medium">{t("checkEmailTitle")}</p>
        <p>{t.rich("checkEmail", { address: email, email: (chunks) => <bdi dir="ltr">{chunks}</bdi> })}</p>
      </Alert>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="locale" value={locale} />
      <Field id="fullName" label={t("fullName")} error={errorOf(state, "fullName")}>
        <Input {...fieldProps(state, "fullName")} autoComplete="name" required />
      </Field>
      <Field id="email" label={t("email")} error={errorOf(state, "email")}>
        <Input {...fieldProps(state, "email")} type="email" autoComplete="email" dir="ltr" required />
      </Field>
      <Field id="password" label={t("password")} error={errorOf(state, "password")} hint={t("passwordHint")}>
        <Input {...fieldProps(state, "password")} defaultValue={undefined} type="password" autoComplete="new-password" dir="ltr" minLength={10} required />
      </Field>
      <SubmitButton className="w-full">{t("signup")}</SubmitButton>
      <p className="text-center text-sm text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="text-accent hover:underline">
          {t("login")}
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const t = useAuthT();
  const [state, action] = useActionState(requestPasswordReset, idle);
  if (state.status === "success") return <Alert tone="success">{t("resetSent")}</Alert>;
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <Field id="email" label={t("email")} error={errorOf(state, "email")}>
        <Input {...fieldProps(state, "email")} type="email" autoComplete="email" dir="ltr" required />
      </Field>
      <SubmitButton className="w-full">{t("sendResetLink")}</SubmitButton>
      <Link href="/login" className="text-center text-sm text-accent hover:underline">
        {t("login")}
      </Link>
    </form>
  );
}

export function ResetPasswordForm() {
  const t = useAuthT();
  const [state, action] = useActionState(updatePassword, idle);
  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      <FormError state={state} />
      <Field id="password" label={t("newPassword")} error={errorOf(state, "password")} hint={t("passwordHint")}>
        <Input id="password" name="password" type="password" autoComplete="new-password" dir="ltr" minLength={10} required />
      </Field>
      <Field id="confirmPassword" label={t("confirmPassword")} error={errorOf(state, "confirmPassword")}>
        <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" dir="ltr" required />
      </Field>
      <SubmitButton className="w-full">{t("updatePassword")}</SubmitButton>
    </form>
  );
}
