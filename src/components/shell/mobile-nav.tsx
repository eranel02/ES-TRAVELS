"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Brand, SidebarNav } from "./sidebar";

export function MobileNav(props: { slug: string; agencyName: string; groups: Parameters<typeof SidebarNav>[0]["groups"] }) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("openMenu")}>
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent className="bg-sidebar" aria-describedby={undefined}>
        <SheetTitle className="sr-only">{t("mainNavigation")}</SheetTitle>
        <Brand name={props.agencyName} />
        <div className="flex-1 overflow-y-auto">
          <SidebarNav slug={props.slug} groups={props.groups} prefs={{ collapsed: false, closedGroups: [] }} onNavigate={() => setOpen(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
