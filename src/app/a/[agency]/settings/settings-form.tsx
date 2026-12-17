"use client";
import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { updateAgencySettings } from "@/lib/actions/settings";
import { CURRENCIES, idle, TIMEZONES } from "@/lib/validation/schemas";
import type { Agency } from "@/lib/auth/context";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SubmitButton } from "@/components/form-status";

export function SettingsForm({ slug, agency, canEdit }: { slug: string; agency: Agency; canEdit: boolean }) {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const tt = useTranslations("team");
  const [state, action] = useActionState(updateAgencySettings.bind(null, slug), idle);
  const v = state.status === "error" ? state.values : undefined;
  const err = (k: string) => (state.status === "error" ? state.fieldErrors?.[k] : undefined);
  const [primary, setPrimary] = useState(v?.brandPrimary ?? agency.brand_primary);
  const [accent, setAccent] = useState(v?.brandAccent ?? agency.brand_accent);
  const val = (k: string, fallback: string | null) => v?.[k] ?? fallback ?? "";

  return (
    <form action={action} className="flex flex-col gap-6" noValidate>
      {!canEdit ? <Alert tone="info">{t("noPermission")}</Alert> : null}
      {state.status === "success" ? <Alert tone="success">{tc("saved")}</Alert> : null}
      {state.status === "error" && state.message ? (
        <Alert tone="danger">{state.message === "forbidden" ? tt("errorForbidden") : tt("errorGeneric")}</Alert>
      ) : null}

      <fieldset disabled={!canEdit} className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{t("general")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field id="name" label={t("name")} error={err("name")}>
              <Input id="name" name="name" defaultValue={val("name", agency.name)} required />
            </Field>
            <Field id="website" label={t("website")} error={err("website")}>
              <Input id="website" name="website" dir="ltr" type="url" placeholder="https://" defaultValue={val("website", agency.website)} />
            </Field>
            <Field id="contactEmail" label={t("contactEmail")} error={err("contactEmail")}>
              <Input id="contactEmail" name="contactEmail" dir="ltr" type="email" defaultValue={val("contactEmail", agency.contact_email)} />
            </Field>
            <Field id="contactPhone" label={t("contactPhone")} error={err("contactPhone")}>
              <Input id="contactPhone" name="contactPhone" dir="ltr" type="tel" className="tabular-nums" defaultValue={val("contactPhone", agency.contact_phone)} />
            </Field>
            <div className="sm:col-span-2">
              <Field id="address" label={t("address")} error={err("address")}>
                <Textarea id="address" name="address" rows={2} defaultValue={val("address", agency.address)} />
              </Field>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("branding")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-[1fr_1fr_1.2fr] sm:items-end">
            {(
              [
                ["brandPrimary", primary, setPrimary],
                ["brandAccent", accent, setAccent],
              ] as const
            ).map(([key, value, set]) => (
              <Field key={key} id={key} label={t(key)} error={err(key)}>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    aria-label={t(key)}
                    value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#000000"}
                    onChange={(e) => set(e.target.value)}
                    className="h-9 w-11 cursor-pointer rounded border border-input bg-surface p-1"
                  />
                  <Input id={key} name={key} dir="ltr" className="font-mono" value={value} onChange={(e) => set(e.target.value)} />
                </div>
              </Field>
            ))}
            <div aria-label={t("preview")} className="flex h-9 items-center gap-2 rounded-md border px-2 text-sm">
              <span className="rounded px-2 py-0.5 text-white" style={{ background: primary }}>
                {agency.name}
              </span>
              <span className="rounded px-2 py-0.5 text-white" style={{ background: accent }}>
                ES TRAVELS
              </span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("defaults")}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <Field id="defaultCurrency" label={t("defaultCurrency")} error={err("defaultCurrency")}>
              <NativeSelect id="defaultCurrency" name="defaultCurrency" dir="ltr" defaultValue={val("defaultCurrency", agency.default_currency)}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field id="timezone" label={t("timezone")} error={err("timezone")}>
              <NativeSelect id="timezone" name="timezone" dir="ltr" defaultValue={val("timezone", agency.timezone)}>
                {TIMEZONES.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field id="defaultLocale" label={t("defaultLocale")} error={err("defaultLocale")}>
              <NativeSelect id="defaultLocale" name="defaultLocale" defaultValue={val("defaultLocale", agency.default_locale)}>
                <option value="he">עברית</option>
                <option value="en">English</option>
              </NativeSelect>
            </Field>
          </CardContent>
        </Card>
      </fieldset>

      {canEdit ? (
        <div className="sticky bottom-0 -mx-4 flex justify-end border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-md sm:border">
          <SubmitButton>{tc("save")}</SubmitButton>
        </div>
      ) : null}
    </form>
  );
}
