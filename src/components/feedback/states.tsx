"use client";

import type { ReactNode } from "react";
import { Inbox, LockKeyhole, TriangleAlert, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type StateProps = { title: string; description: string; action?: ReactNode; className?: string };

function StatePanel({ title, description, action, className, icon: Icon }: StateProps & { icon: LucideIcon }) {
  return (
    <div className={cn("flex flex-col items-center gap-3 rounded-xl border border-dashed p-8 text-center", className)}>
      <Icon aria-hidden="true" className="size-6 text-muted-foreground" />
      <div className="max-w-reading space-y-1">
        <h2 className="text-base font-medium text-foreground">{title}</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">{description}</p>
      </div>
      {action && <div className="mt-1 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function EmptyState(props: StateProps) {
  return <StatePanel {...props} icon={Inbox} />;
}

export function ErrorState({ onRetry, retryLabel = "Try again", ...props }: StateProps & { onRetry?: () => void; retryLabel?: string }) {
  return <StatePanel {...props} icon={TriangleAlert} action={props.action ?? (onRetry && <Button type="button" variant="outline" onClick={onRetry}>{retryLabel}</Button>)} />;
}

export function ForbiddenState(props: StateProps) {
  return <StatePanel {...props} icon={LockKeyhole} />;
}
