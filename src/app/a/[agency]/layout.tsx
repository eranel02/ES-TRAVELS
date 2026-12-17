import { getLocale, getTranslations } from "next-intl/server";
import { getAgencyContext, getMyAgencies } from "@/lib/auth/context";
import { visibleGroups } from "@/lib/nav";
import { getSidebarPrefs } from "@/lib/preferences";
import { DesktopSidebar } from "@/components/shell/sidebar";
import { Topbar } from "@/components/shell/topbar";

export default async function AgencyLayout({ children, params }: LayoutProps<"/a/[agency]">) {
  const { agency: slug } = await params;
  const ctx = await getAgencyContext(slug);
  const [agencies, locale, t, sidebarPrefs] = await Promise.all([
    getMyAgencies(),
    getLocale(),
    getTranslations("shell"),
    getSidebarPrefs(),
  ]);

  // Only plain data crosses to client components (icons are resolved there).
  const groups = visibleGroups((p) => ctx.permissions.has(p)).map((g) => ({
    key: g.key,
    items: g.items.map(({ key, segment, phase }) => ({ key, segment, phase })),
  }));

  return (
    <div className="flex min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:px-3 focus:py-2">
        {t("skipToContent")}
      </a>
      <DesktopSidebar slug={slug} agencyName={ctx.agency.name} groups={groups} prefs={sidebarPrefs} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          slug={slug}
          agencyName={ctx.agency.name}
          groups={groups}
          user={{ fullName: ctx.user.fullName, email: ctx.user.email }}
          roleName={locale === "en" ? ctx.roleName.en : ctx.roleName.he}
          agencies={agencies.map(({ slug, name }) => ({ slug, name }))}
        />
        <main id="main" className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
