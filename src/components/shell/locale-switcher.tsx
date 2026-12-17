"use client";
import { useLocale, useTranslations } from "next-intl";
import { useTransition } from "react";
import { Languages } from "lucide-react";
import { setLocale } from "@/lib/actions/preferences";
import { Button } from "@/components/ui/button";

/** Toggles Hebrew ⇄ English. Label is shown in the target language. */
export function LocaleSwitcher({ compact = false }: { compact?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("shell");
  const [pending, start] = useTransition();
  const next = locale === "he" ? "en" : "he";
  return (
    <Button
      variant="ghost"
      size={compact ? "icon" : "sm"}
      disabled={pending}
      aria-label={t("language")}
      onClick={() => start(() => setLocale(next))}
    >
      <Languages aria-hidden />
      {compact ? null : <span lang={next}>{next === "en" ? "English" : "עברית"}</span>}
    </Button>
  );
}
