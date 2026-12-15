import type { ReactNode } from "react";
import { CircleCheck, Info, TriangleAlert, WifiOff } from "lucide-react";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

const variants = {
  success: { icon: CircleCheck, style: "border-success/25 bg-success-surface text-success" },
  info: { icon: Info, style: "border-info/25 bg-info-surface text-info" },
  warning: { icon: TriangleAlert, style: "border-warning/25 bg-warning-surface text-warning" },
  error: { icon: TriangleAlert, style: "border-destructive/25 bg-destructive-surface text-destructive" },
  offline: { icon: WifiOff, style: "border-warning/25 bg-warning-surface text-warning" },
};

export function Notice({ tone = "info", title, children, action }: {
  tone?: keyof typeof variants; title: string; children: ReactNode; action?: ReactNode;
}) {
  const { icon: Icon, style } = variants[tone];
  return (
    <Alert role={tone === "error" ? "alert" : "status"} className={style}>
      <Icon aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription className="text-current">{children}</AlertDescription>
      {action && <div className="mt-3 flex flex-wrap gap-2 sm:col-start-2">{action}</div>}
    </Alert>
  );
}
