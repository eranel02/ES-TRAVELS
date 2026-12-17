"use client";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Label } from "./input";

/** Label + control + hint + translated validation error, wired for a11y. */
export function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("validation");
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !error ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-danger">
          {t(error as Parameters<typeof t>[0])}
        </p>
      ) : null}
    </div>
  );
}
