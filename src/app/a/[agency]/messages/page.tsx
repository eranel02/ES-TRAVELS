import { PlannedModule } from "@/components/modules/planned-module";

// Replaced by the real module when its phase is implemented (see docs/ROADMAP.md).
export default async function Page({ params }: PageProps<"/a/[agency]/messages">) {
  return <PlannedModule slug={(await params).agency} section="messages" />;
}
