import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { CheckCircle2, Circle, Clock3, Users } from "lucide-react";
import { getAgencyContext } from "@/lib/auth/context";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("dashboard") };
}

const ROADMAP = [
  { key: "p1", status: "done" },
  { key: "p2", status: "planned" },
  { key: "p3", status: "planned" },
  { key: "p4", status: "planned" },
  { key: "p5", status: "planned" },
  { key: "p6", status: "planned" },
] as const;

export default async function DashboardPage({ params }: PageProps<"/a/[agency]">) {
  const { agency: slug } = await params;
  const ctx = await getAgencyContext(slug);
  const t = await getTranslations("dashboard");
  const locale = await getLocale();
  const supabase = await createClient();
  const canManageTeam = ctx.permissions.has("team.manage");

  // Real counts from the database (RLS-scoped). No invented metrics.
  const [{ count: members }, invites] = await Promise.all([
    supabase
      .from("agency_memberships")
      .select("id", { count: "exact", head: true })
      .eq("agency_id", ctx.agency.id)
      .eq("status", "active"),
    canManageTeam
      ? supabase
          .from("invitations")
          .select("id", { count: "exact", head: true })
          .eq("agency_id", ctx.agency.id)
          .is("accepted_at", null)
          .is("revoked_at", null)
          .gt("expires_at", new Date().toISOString())
      : Promise.resolve({ count: null }),
  ]);

  const steps = [
    { key: "setupProfile", done: ctx.user.fullName.trim().length > 1, href: null },
    { key: "setupContact", done: Boolean(ctx.agency.contact_email || ctx.agency.contact_phone), href: "settings" },
    { key: "setupBranding", done: ctx.agency.brand_primary !== "#0b2545" || ctx.agency.brand_accent !== "#0f9fb5", href: "settings" },
    { key: "setupTeam", done: (members ?? 0) > 1 || (invites.count ?? 0) > 0, href: "team" },
  ] as const;
  const done = steps.filter((s) => s.done).length;
  const firstName = ctx.user.fullName.split(" ")[0] || ctx.user.email;

  return (
    <>
      <PageHeader title={t("greeting", { name: firstName })} description={t("subtitle", { agency: ctx.agency.name })} />
      <div className="grid gap-4 lg:grid-cols-3">
        {done < steps.length ? (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>{t("setupTitle")}</CardTitle>
              <CardDescription>{t("setupSubtitle", { done, total: steps.length })}</CardDescription>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <div className="h-full bg-accent" style={{ width: `${(done / steps.length) * 100}%` }} />
              </div>
            </CardHeader>
            <CardContent>
              <ul className="divide-y">
                {steps.map((s) => (
                  <li key={s.key} className="flex items-center gap-3 py-2.5">
                    {s.done ? (
                      <CheckCircle2 className="size-5 text-success" aria-hidden />
                    ) : (
                      <Circle className="size-5 text-muted-foreground" aria-hidden />
                    )}
                    <span className={s.done ? "flex-1 text-muted-foreground line-through" : "flex-1"}>{t(s.key)}</span>
                    {!s.done && s.href ? (
                      <Button asChild variant="outline" size="sm">
                        <Link href={`/a/${slug}/${s.href}`}>{s.href === "team" ? t("goToTeam") : t("goToSettings")}</Link>
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="size-4 text-accent" aria-hidden />
              {t("teamCard")}
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-sm">
            <p className="text-2xl font-semibold tabular-nums">{t("membersCount", { count: members ?? 0 })}</p>
            {canManageTeam ? <p className="text-muted-foreground">{t("pendingInvites", { count: invites.count ?? 0 })}</p> : null}
            <div className="flex items-center justify-between border-t pt-3">
              <span className="text-muted-foreground">{t("yourRole")}</span>
              <Badge tone="accent">{locale === "en" ? ctx.roleName.en : ctx.roleName.he}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">{t("permissionsCount", { count: ctx.permissions.toArray().length })}</p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t("metricsTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{t("metricsEmpty")}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("roadmapTitle")}</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="flex flex-col gap-2.5 text-sm">
              {ROADMAP.map((r, i) => (
                <li key={r.key} className="flex items-start gap-2">
                  {r.status === "done" ? (
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                  ) : (
                    <Clock3 className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                  <span className="flex-1">
                    <span className="font-medium tabular-nums">{i + 1}.</span> {t(`roadmap.${r.key}`)}
                  </span>
                  <Badge tone={r.status === "done" ? "success" : "neutral"}>{t(r.status)}</Badge>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
