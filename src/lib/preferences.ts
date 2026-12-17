import "server-only";
import { cookies } from "next/headers";

export const THEME_COOKIE = "theme";
export type Theme = "light" | "dark";

export async function getTheme(): Promise<Theme> {
  const v = (await cookies()).get(THEME_COOKIE)?.value;
  return v === "dark" ? "dark" : "light";
}

export const SIDEBAR_COOKIE = "es_sidebar";

export async function getSidebarPrefs(): Promise<{ collapsed: boolean; closedGroups: string[] }> {
  const raw = (await cookies()).get(SIDEBAR_COOKIE)?.value;
  try {
    const v = JSON.parse(decodeURIComponent(raw ?? "{}"));
    return {
      collapsed: v.collapsed === true,
      closedGroups: Array.isArray(v.closedGroups) ? v.closedGroups.filter((g: unknown) => typeof g === "string").slice(0, 10) : [],
    };
  } catch {
    return { collapsed: false, closedGroups: [] };
  }
}
