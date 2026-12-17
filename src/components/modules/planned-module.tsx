import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Construction } from "lucide-react";
import { PLANNED_SEGMENTS } from "@/lib/nav";
import { getAgencyContext } from "@/lib/auth/context";
import { Button } from "@/components/ui/button";

/**
 * Honest placeholder for modules scheduled in later phases. It states that the
 * module is not built; it never shows simulated data or working-looking UI.
 */
export async function PlannedModule({ slug, section }: { slug: string; section: string }) {
  const item = PLANNED_SEGMENTS.get(section);
  if (!item) notFound();
  const ctx = await getAgencyContext(slug);
  if (item.anyOf.length > 0 && !item.anyOf.some((p) => ctx.permissions.has(p))) notFound();

  const tn = await getTranslations("nav");
  const t = await getTranslations("module");
  const tc = await getTranslations("common");
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-accent-soft text-accent">
        <Construction className="size-6" aria-hidden />
      </span>
      <h1 className="text-xl font-semibold">{t("notYetTitle", { module: tn(item.key) })}</h1>
      <p className="text-sm text-muted-foreground">{t("notYetBody", { phase: tc("phase", { phase: item.phase }) })}</p>
      <Button asChild variant="outline">
        <Link href={`/a/${slug}`}>{t("backToDashboard")}</Link>
      </Button>
    </div>
  );
}
