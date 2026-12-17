import { getTranslations } from "next-intl/server";
import { getAgencyContext } from "@/lib/auth/context";
import { PageHeader } from "@/components/page-header";
import { SettingsForm } from "./settings-form";

export async function generateMetadata() {
  return { title: (await getTranslations("nav"))("settings") };
}

export default async function SettingsPage({ params }: PageProps<"/a/[agency]/settings">) {
  const { agency: slug } = await params;
  const ctx = await getAgencyContext(slug);
  const t = await getTranslations("settings");
  return (
    <>
      <PageHeader title={t("title")} description={t("subtitle")} />
      <SettingsForm slug={slug} agency={ctx.agency} canEdit={ctx.permissions.has("agency.settings.manage")} />
    </>
  );
}
