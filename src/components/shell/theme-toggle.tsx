"use client";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Moon, Sun } from "lucide-react";
import { setTheme } from "@/lib/actions/preferences";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  const t = useTranslations("shell");
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon"
      disabled={pending}
      aria-label={t("theme")}
      onClick={() =>
        start(() => setTheme(document.documentElement.classList.contains("dark") ? "light" : "dark"))
      }
    >
      <Sun className="hidden dark:block" aria-hidden />
      <Moon className="dark:hidden" aria-hidden />
    </Button>
  );
}
