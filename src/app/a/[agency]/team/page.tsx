import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { getAgencyContext } from "@/lib/auth/context";
import { PERMISSIONS, permissionMessageKey } from "@/lib/auth/permissions";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { InviteForm, MemberControls, RevokeButton, type RoleOption } from "./team-client";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("team") };
}

type Role = { id: string; key: string; name_he: string; name_en: string; is_system: boolean };

export default async function TeamPage({ params }: PageProps<"/a/[agency]/team">) {
  const { agency: slug } = await params;
  const ctx = await getAgencyContext(slug);
  if (!ctx.permissions.hasAny("team.view", "team.manage")) notFound();
  const canManage = ctx.permissions.has("team.manage");
  const [t, tp, locale, format] = await Promise.all([
    getTranslations("team"),
    getTranslations("permissions"),
    getLocale(),
    getFormatter(),
  ]);
  const supabase = await createClient();

  const [{ data: memberships }, { data: roles }, invitesRes] = await Promise.all([
    supabase
      .from("agency_memberships")
      .select("id, user_id, role_id, status, created_at")
      .eq("agency_id", ctx.agency.id)
      .order("created_at"),
    supabase.from("roles").select("id, key, name_he, name_en, is_system").eq("agency_id", ctx.agency.id).order("created_at"),
    canManage
      ? supabase
          .from("invitations")
          .select("id, email, role_id, expires_at")
          .eq("agency_id", ctx.agency.id)
          .is("accepted_at", null)
          .is("revoked_at", null)
          .gt("expires_at", new Date().toISOString())
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { id: string; email: string; role_id: string; expires_at: string }[] }),
  ]);

  const userIds = (memberships ?? []).map((m) => m.user_id);
  const { data: profiles } = userIds.length
    ? await supabase.from("profiles").select("id, full_name, email").in("id", userIds)
    : { data: [] };
  const profileById = new Map((profiles ?? []).map((p) => [p.id, p]));

  const roleList = (roles ?? []) as Role[];
  const roleById = new Map(roleList.map((r) => [r.id, r]));
  const roleLabel = (r?: Role) => (r ? (locale === "en" ? r.name_en : r.name_he) : "—");
  // Only owners may assign the owner role (the database enforces this too).
  const assignable: RoleOption[] = roleList
    .filter((r) => r.key !== "owner" || ctx.roleKey === "owner")
    .map((r) => ({ id: r.id, label: roleLabel(r) }));

  const { data: rolePerms } = await supabase
    .from("role_permissions")
    .select("role_id, permission_key")
    .in("role_id", roleList.filter((r) => r.is_system).map((r) => r.id));
  const permsByRole = new Map<string, Set<string>>();
  for (const rp of rolePerms ?? []) {
    if (!permsByRole.has(rp.role_id)) permsByRole.set(rp.role_id, new Set());
    permsByRole.get(rp.role_id)!.add(rp.permission_key);
  }
  const systemRoles = roleList.filter((r) => r.is_system);

  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <div className="flex flex-col gap-6">
        {canManage ? (
          <Card>
            <CardHeader>
              <CardTitle>{t("invite")}</CardTitle>
              <CardDescription>{t("inviteSubtitle")}</CardDescription>
            </CardHeader>
            <CardContent>
              <InviteForm slug={slug} roles={assignable} />
            </CardContent>
          </Card>
        ) : (
          <Alert tone="info">{t("noPermission")}</Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t("members")}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {/* Stacked cards on mobile, table rows from md up — no horizontal scroll. */}
            <ul className="divide-y">
              {(memberships ?? []).map((m) => {
                const p = profileById.get(m.user_id);
                const isMe = m.user_id === ctx.user.id;
                const role = roleById.get(m.role_id);
                const ownerLocked = role?.key === "owner" && ctx.roleKey !== "owner";
                return (
                  <li key={m.id} className="grid gap-3 px-5 py-3 md:grid-cols-[1.4fr_1fr_auto] md:items-center">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-medium">
                        <span className="truncate">{p?.full_name || "—"}</span>
                        {isMe ? <Badge tone="accent">{t("you")}</Badge> : null}
                        <Badge tone={m.status === "active" ? "success" : "warning"}>
                          {m.status === "active" ? t("statusActive") : t("statusSuspended")}
                        </Badge>
                      </div>
                      <div dir="ltr" className="truncate text-sm text-muted-foreground rtl:text-end">
                        {p?.email}
                      </div>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      <span className="md:hidden">{t("joined")}: </span>
                      <time className="tabular-nums" dateTime={m.created_at}>
                        {format.dateTime(new Date(m.created_at), { dateStyle: "medium" })}
                      </time>
                    </div>
                    {canManage && !isMe && !ownerLocked ? (
                      <MemberControls
                        slug={slug}
                        membershipId={m.id}
                        roleId={m.role_id}
                        status={m.status as "active" | "suspended"}
                        roles={assignable}
                        disabled={false}
                      />
                    ) : (
                      <Badge tone="neutral">{roleLabel(role)}</Badge>
                    )}
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>

        {canManage ? (
          <Card>
            <CardHeader>
              <CardTitle>{t("pending")}</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {(invitesRes.data ?? []).length === 0 ? (
                <p className="px-5 py-4 text-sm text-muted-foreground">{t("noPending")}</p>
              ) : (
                <ul className="divide-y">
                  {(invitesRes.data ?? []).map((inv) => (
                    <li key={inv.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                      <span dir="ltr" className="min-w-0 flex-1 truncate text-sm rtl:text-end">
                        {inv.email}
                      </span>
                      <Badge>{roleLabel(roleById.get(inv.role_id))}</Badge>
                      <span className="text-xs text-muted-foreground">
                        {t("expires")}{" "}
                        <time className="tabular-nums" dateTime={inv.expires_at}>
                          {format.dateTime(new Date(inv.expires_at), { dateStyle: "medium" })}
                        </time>
                      </span>
                      <RevokeButton slug={slug} invitationId={inv.id} />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>{t("rolesTitle")}</CardTitle>
            <CardDescription>{t("rolesSubtitle")}</CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b bg-surface-muted text-muted-foreground">
                  <th scope="col" className="px-5 py-2 text-start font-medium">
                    {t("permission")}
                  </th>
                  {systemRoles.map((r) => (
                    <th key={r.id} scope="col" className="px-3 py-2 text-center font-medium">
                      {roleLabel(r)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {PERMISSIONS.map((perm) => (
                  <tr key={perm}>
                    <th scope="row" className="px-5 py-1.5 text-start font-normal">
                      {tp(permissionMessageKey(perm) as Parameters<typeof tp>[0])}
                    </th>
                    {systemRoles.map((r) => {
                      const has = r.key === "owner" || permsByRole.get(r.id)?.has(perm);
                      return (
                        <td key={r.id} className="px-3 py-1.5 text-center">
                          {has ? <span className="text-success" aria-label="✓">●</span> : <span className="text-muted-foreground/40" aria-label="—">○</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
