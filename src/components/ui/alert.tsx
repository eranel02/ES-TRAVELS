import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const tones = {
  info: { cls: "border-accent/30 bg-accent-soft", Icon: Info },
  success: { cls: "border-success/30 bg-success-soft", Icon: CheckCircle2 },
  warning: { cls: "border-warning/40 bg-warning-soft", Icon: AlertTriangle },
  danger: { cls: "border-danger/30 bg-danger-soft", Icon: XCircle },
} as const;

export function Alert({
  tone = "info",
  className,
  children,
  ...props
}: ComponentProps<"div"> & { tone?: keyof typeof tones }) {
  const { cls, Icon } = tones[tone];
  return (
    <div role={tone === "danger" ? "alert" : "status"} className={cn("flex gap-2 rounded-md border p-3 text-sm", cls, className)} {...props}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
