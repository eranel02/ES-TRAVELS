import { PlannedModule } from "@/components/modules/planned-module";

// Replaced by the real module when its phase is implemented (see docs/ROADMAP.md).
export default async function Page({ params }: PageProps<"/a/[agency]/itineraries">) {
  return <PlannedModule slug={(await params).agency} section="itineraries" />;
}
