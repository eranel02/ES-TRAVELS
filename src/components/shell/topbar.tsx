"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { signOut } from "@/lib/actions/auth";
import { Building2, Check, LogOut, Plus, Search } from "lucide-react";
import { QUICK_CREATE } from "@/lib/nav";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { LocaleSwitcher } from "./locale-switcher";
import { ThemeToggle } from "./theme-toggle";
import { MobileNav } from "./mobile-nav";

type Props = {
  slug: string;
  agencyName: string;
  groups: Parameters<typeof MobileNav>[0]["groups"];
  user: { fullName: string; email: string };
  roleName: string;
  agencies: { slug: string; name: string }[];
};

function initials(name: string, email: string) {
  const src = name.trim() || email;
  const parts = src.split(/\s+/).filter(Boolean);
  return (parts.length > 1 ? parts[0][0] + parts[1][0] : src.slice(0, 2)).toUpperCase();
}

export function Topbar({ slug, agencyName, groups, user, roleName, agencies }: Props) {
  const t = useTranslations("shell");
  const tc = useTranslations("common");
  const [signingOut, startSignOut] = useTransition();
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-surface/95 px-3 backdrop-blur sm:px-4">
      <MobileNav slug={slug} agencyName={agencyName} groups={groups} />

      {/* Global search ships with Phase 2; shown disabled with an honest note. */}
      <div className="relative hidden max-w-md flex-1 md:block" title={t("searchUnavailable")}>
        <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input
          type="search"
          disabled
          placeholder={t("search")}
          aria-label={t("search")}
          aria-describedby="search-unavailable"
          className="h-9 w-full cursor-not-allowed rounded-md border border-input bg-muted ps-9 pe-3 text-sm placeholder:text-muted-foreground"
        />
        <span id="search-unavailable" className="sr-only">
          {t("searchUnavailable")}
        </span>
      </div>
      <div className="flex-1 md:hidden" />

      <DropdownMenu dir={undefined}>
        <DropdownMenuTrigger asChild>
          <Button variant="accent" size="sm">
            <Plus aria-hidden />
            <span className="hidden sm:inline">{t("quickCreate")}</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {QUICK_CREATE.map(({ key, icon: Icon, phase }) => (
            <DropdownMenuItem key={key} disabled>
              <Icon aria-hidden />
              <span className="flex-1">{t(`quickCreateItems.${key}`)}</span>
              <span className="text-[10px] text-muted-foreground">{tc("phase", { phase })}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>

      <LocaleSwitcher compact />
      <ThemeToggle />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="grid size-9 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground"
            aria-label={t("account")}
          >
            {initials(user.fullName, user.email)}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <div className="px-2 py-2">
            <div className="truncate text-sm font-medium">{user.fullName || user.email}</div>
            <div dir="ltr" className="truncate text-xs text-muted-foreground rtl:text-end">
              {user.email}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">{roleName}</div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>{t("switchAgency")}</DropdownMenuLabel>
          {agencies.map((a) => (
            <DropdownMenuItem key={a.slug} asChild>
              <Link href={`/a/${a.slug}`}>
                <Building2 aria-hidden />
                <span className="flex-1 truncate">{a.name}</span>
                {a.slug === slug ? <Check aria-hidden /> : null}
              </Link>
            </DropdownMenuItem>
          ))}
          <DropdownMenuItem asChild>
            <Link href="/onboarding">
              <Plus aria-hidden />
              {t("createAgency")}
            </Link>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={signingOut} onSelect={() => startSignOut(() => signOut())}>
            <LogOut className="rtl:-scale-x-100" aria-hidden />
            {t("signOut")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
