"use client";
import { useActionState, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { createAgency } from "@/lib/actions/onboarding";
import { CURRENCIES, idle, TIMEZONES } from "@/lib/validation/schemas";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { SubmitButton } from "@/components/form-status";

function slugify(v: string) {
  return v
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function OnboardingForm() {
  const t = useTranslations("onboarding");
  const ta = useTranslations("auth");
  const locale = useLocale();
  const [state, action] = useActionState(createAgency, idle);
  const values = state.status === "error" ? state.values : undefined;
  const [slug, setSlug] = useState(values?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(false);
  const err = (k: string) => (state.status === "error" ? state.fieldErrors?.[k] : undefined);
  const slugError = err("slug");

  return (
    <form action={action} className="flex flex-col gap-4" noValidate>
      {state.status === "error" && state.message ? (
        <Alert tone="danger">
          {state.message === "limitReached" ? t("limitReached") : ta("genericError")}
        </Alert>
      ) : null}
      <Field id="name" label={t("agencyName")} error={err("name")}>
        <Input
          id="name"
          name="name"
          defaultValue={values?.name}
          required
          onChange={(e) => {
            if (!slugEdited) setSlug(slugify(e.target.value));
          }}
        />
      </Field>
      <div className="flex flex-col gap-1.5">
        <Field
          id="slug"
          label={t("slug")}
          error={slugError === "slugTaken" ? undefined : slugError}
          hint={t("slugHint", { slug: slug || "my-agency" })}
        >
          <Input
            id="slug"
            name="slug"
            dir="ltr"
            value={slug}
            aria-invalid={slugError ? true : undefined}
            onChange={(e) => {
              setSlugEdited(true);
              setSlug(e.target.value.toLowerCase());
            }}
            required
          />
        </Field>
        {slugError === "slugTaken" ? <p className="text-xs text-danger">{t("slugTaken")}</p> : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="defaultLocale" label={t("defaultLocale")} error={err("defaultLocale")}>
          <NativeSelect id="defaultLocale" name="defaultLocale" defaultValue={values?.defaultLocale ?? locale}>
            <option value="he">עברית</option>
            <option value="en">English</option>
          </NativeSelect>
        </Field>
        <Field id="defaultCurrency" label={t("defaultCurrency")} error={err("defaultCurrency")}>
          <NativeSelect id="defaultCurrency" name="defaultCurrency" dir="ltr" defaultValue={values?.defaultCurrency ?? "ILS"}>
            {CURRENCIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </NativeSelect>
        </Field>
      </div>
      <Field id="timezone" label={t("timezone")} error={err("timezone")}>
        <NativeSelect id="timezone" name="timezone" dir="ltr" defaultValue={values?.timezone ?? "Asia/Jerusalem"}>
          {TIMEZONES.map((z) => (
            <option key={z}>{z}</option>
          ))}
        </NativeSelect>
      </Field>
      <SubmitButton className="w-full">{t("create")}</SubmitButton>
    </form>
  );
}
