"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ChevronDown, PanelLeftClose, PanelLeftOpen, Plane } from "lucide-react";
import type { NavGroup } from "@/lib/nav";
import { NAV_GROUPS } from "@/lib/nav";
import { cn } from "@/lib/utils";

type SerializableGroup = { key: NavGroup["key"]; items: { key: string; segment: string; phase: number }[] };

export const SIDEBAR_COOKIE = "es_sidebar";
export type SidebarPrefs = { collapsed: boolean; closedGroups: string[] };

function readPrefs(): Partial<SidebarPrefs> {
  const raw = document.cookie.split("; ").find((c) => c.startsWith(`${SIDEBAR_COOKIE}=`));
  try {
    return raw ? JSON.parse(decodeURIComponent(raw.slice(SIDEBAR_COOKIE.length + 1))) : {};
  } catch {
    return {};
  }
}

/** Persisted in a cookie so the server renders the right state (no flash). */
function savePrefs(patch: Partial<SidebarPrefs>) {
  const next = { collapsed: false, closedGroups: [], ...readPrefs(), ...patch };
  document.cookie = `${SIDEBAR_COOKIE}=${encodeURIComponent(JSON.stringify(next))}; path=/; max-age=31536000; samesite=lax`;
}

function iconFor(key: string) {
  return NAV_GROUPS.flatMap((g) => g.items).find((i) => i.key === key)?.icon ?? Plane;
}

export function SidebarNav({
  slug,
  groups,
  collapsed = false,
  prefs,
  onNavigate,
}: {
  slug: string;
  groups: SerializableGroup[];
  collapsed?: boolean;
  prefs: SidebarPrefs;
  onNavigate?: () => void;
}) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const pathname = usePathname();
  const [closed, setClosed] = useState<string[]>(prefs.closedGroups);

  const toggleGroup = (key: string) => {
    const next = closed.includes(key) ? closed.filter((k) => k !== key) : [...closed, key];
    setClosed(next);
    savePrefs({ closedGroups: next });
  };

  const base = `/a/${slug}`;
  return (
    <nav aria-label={t("mainNavigation")} className="flex flex-col gap-2 px-2 py-2">
      {groups.map((group) => {
        const isClosed = !collapsed && closed.includes(group.key);
        return (
          <div key={group.key}>
            {collapsed ? (
              <div className="mx-2 my-1 h-px bg-white/10 first:hidden" />
            ) : (
              <button
                type="button"
                onClick={() => toggleGroup(group.key)}
                aria-expanded={!isClosed}
                className="flex w-full items-center justify-between rounded px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-sidebar-muted hover:text-sidebar-foreground"
              >
                {t(`groups.${group.key}`)}
                <ChevronDown className={cn("size-3.5 transition-transform", isClosed && "ltr:-rotate-90 rtl:rotate-90")} aria-hidden />
              </button>
            )}
            {isClosed ? null : (
              <ul className="mt-1 flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const href = item.segment ? `${base}/${item.segment}` : base;
                  const active = item.segment ? pathname.startsWith(href) : pathname === base;
                  const Icon = iconFor(item.key);
                  const label = t(item.key as Parameters<typeof t>[0]);
                  return (
                    <li key={item.key}>
                      <Link
                        href={href}
                        onClick={onNavigate}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? label : undefined}
                        className={cn(
                          "flex h-8 items-center gap-3 rounded-md px-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-active",
                          active && "bg-sidebar-active font-medium text-white",
                          collapsed && "justify-center",
                        )}
                      >
                        <Icon className={cn("size-4 shrink-0", active ? "text-accent" : "text-sidebar-muted")} aria-hidden />
                        {collapsed ? <span className="sr-only">{label}</span> : <span className="flex-1 truncate">{label}</span>}
                        {!collapsed && item.phase > 1 ? (
                          <span className="rounded bg-white/5 px-1.5 text-[10px] text-sidebar-muted" title={tc("comingSoon")}>
                            {tc("phase", { phase: item.phase })}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

export function Brand({ name, collapsed }: { name: string; collapsed?: boolean }) {
  return (
    <div className={cn("flex h-14 items-center gap-2 border-b border-white/10 px-4", collapsed && "justify-center px-0")}>
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
        <Plane className="size-4 rtl:-scale-x-100" aria-hidden />
      </span>
      {collapsed ? null : (
        <div className="min-w-0 leading-tight">
          <div className="truncate text-sm font-semibold text-white">{name}</div>
          <div dir="ltr" className="text-[10px] tracking-widest text-sidebar-muted rtl:text-end">
            ES TRAVELS
          </div>
        </div>
      )}
    </div>
  );
}

/** Desktop sidebar with persisted collapsed state. */
export function DesktopSidebar({
  slug,
  agencyName,
  groups,
  prefs,
}: {
  slug: string;
  agencyName: string;
  groups: SerializableGroup[];
  prefs: SidebarPrefs;
}) {
  const t = useTranslations("nav");
  const [collapsed, setCollapsed] = useState(prefs.collapsed);
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    savePrefs({ collapsed: next });
  };
  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col bg-sidebar transition-[width] duration-200 lg:flex",
        collapsed ? "w-16" : "w-64",
      )}
    >
      <Brand name={agencyName} collapsed={collapsed} />
      <div className="flex-1 overflow-y-auto">
        <SidebarNav slug={slug} groups={groups} collapsed={collapsed} prefs={prefs} />
      </div>
      <button
        type="button"
        onClick={toggle}
        className="flex h-11 items-center justify-center gap-2 border-t border-white/10 text-sm text-sidebar-muted hover:text-sidebar-foreground"
        aria-label={collapsed ? t("expand") : t("collapse")}
      >
        {collapsed ? (
          <PanelLeftOpen className="size-4 rtl:-scale-x-100" aria-hidden />
        ) : (
          <>
            <PanelLeftClose className="size-4 rtl:-scale-x-100" aria-hidden />
            <span>{t("collapse")}</span>
          </>
        )}
      </button>
    </aside>
  );
}
