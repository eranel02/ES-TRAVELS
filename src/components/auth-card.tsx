import type { ReactNode } from "react";
import { Plane } from "lucide-react";
import { LocaleSwitcher } from "@/components/shell/locale-switcher";

/** Centered layout for auth, onboarding and invitation screens. */
export function AuthCard({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10">
      <div className="flex w-full max-w-md items-center justify-between">
        <div className="flex items-center gap-2 font-semibold tracking-wide text-primary">
          <span className="grid size-8 place-items-center rounded-md bg-primary text-primary-foreground">
            <Plane className="size-4 rtl:-scale-x-100" aria-hidden />
          </span>
          <span dir="ltr">ES TRAVELS</span>
        </div>
        <LocaleSwitcher />
      </div>
      <div className="w-full max-w-md rounded-lg border bg-surface p-6 sm:p-8">
        <h1 className="text-xl font-semibold">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p> : null}
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}
