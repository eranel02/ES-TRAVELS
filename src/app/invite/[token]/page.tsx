import Link from "next/link";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser } from "@/lib/auth/context";
import { AcceptInviteForm } from "./accept-form";

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  if (!isSupabaseConfigured()) redirect("/setup");
  const { token } = await params;
  const t = await getTranslations("invite");
  const ta = await getTranslations("auth");
  const user = await getCurrentUser();
  const next = encodeURIComponent(`/invite/${token}`);

  return (
    <AuthCard title={t("title")} subtitle={t("body")}>
      {user ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">
            {t.rich("signedInAs", { address: user.email, email: (chunks) => <bdi dir="ltr">{chunks}</bdi> })}
          </p>
          <AcceptInviteForm token={token} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <p className="text-sm">{t("signInFirst")}</p>
          <div className="grid grid-cols-2 gap-2">
            <Button asChild>
              <Link href={`/login?next=${next}`}>{ta("login")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/signup?next=${next}`}>{ta("signup")}</Link>
            </Button>
          </div>
        </div>
      )}
    </AuthCard>
  );
}
