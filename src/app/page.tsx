import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUser, getMyAgencies } from "@/lib/auth/context";

/** Entry point: routes to setup, login, onboarding or the first agency. */
export default async function Home() {
  if (!isSupabaseConfigured()) redirect("/setup");
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const agencies = await getMyAgencies();
  if (agencies.length === 0) redirect("/onboarding");
  redirect(`/a/${agencies[0].slug}`);
}
