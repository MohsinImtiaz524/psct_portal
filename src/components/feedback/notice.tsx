import type { ReactNode } from "react";
import { BellRing, CircleCheck, Info, TriangleAlert, WifiOff, X } from "lucide-react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const variants = {
  success: { icon: CircleCheck, style: "border-success/25 bg-success-surface text-success" },
  info: { icon: Info, style: "border-info/25 bg-info-surface text-info" },
  warning: { icon: TriangleAlert, style: "border-warning/25 bg-warning-surface text-warning" },
  error: { icon: TriangleAlert, style: "border-destructive/25 bg-destructive-surface text-destructive" },
  offline: { icon: WifiOff, style: "border-warning/25 bg-warning-surface text-warning" },
  reminder: { icon: BellRing, style: "border-notice-border bg-notice-surface text-foreground" },
};

export function Notice({ tone = "info", title, children, action, compactTitle, hideDescriptionOnCompact = false, onDismiss, dismissLabel = "Dismiss notification", className }: {
  tone?: keyof typeof variants; title: string; children?: ReactNode; action?: ReactNode;
  compactTitle?: string; hideDescriptionOnCompact?: boolean;
  onDismiss?: () => void; dismissLabel?: string; className?: string;
}) {
  const { icon: Icon, style } = variants[tone];
  return (
    <Alert role={tone === "error" ? "alert" : "status"} className={cn("notice-banner", style, onDismiss && "pr-14 sm:pr-14", className)}>
      <Icon aria-hidden="true" />
      <AlertTitle>{compactTitle ? <><span className="notice-full-copy">{title}</span><span className="notice-compact-copy">{compactTitle}</span></> : title}</AlertTitle>
      {children && <AlertDescription className={cn("text-current", hideDescriptionOnCompact && "notice-optional-copy")}>{children}</AlertDescription>}
      {action && <div className="col-start-2 mt-1 flex min-w-0 flex-wrap items-center gap-2">{action}</div>}
      {onDismiss && <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-1 text-current hover:bg-foreground/5 hover:text-current" aria-label={dismissLabel} onClick={onDismiss}><X className="size-4" aria-hidden="true" /></Button>}
    </Alert>
  );
}
