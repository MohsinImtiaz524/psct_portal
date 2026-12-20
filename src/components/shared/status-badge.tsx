"use client";

import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const tones = {
  neutral: "border-border bg-muted text-muted-foreground",
  success: "border-success/25 bg-success-surface text-success",
  warning: "border-warning/25 bg-warning-surface text-warning",
  danger: "border-destructive/25 bg-destructive-surface text-destructive",
  info: "border-info/25 bg-info-surface text-info",
};

/** A visible label is required: color never carries status by itself. */
export function StatusBadge({ tone = "neutral", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <Badge variant="outline" className={cn("h-auto min-h-6 rounded-md", tones[tone])}>{children}</Badge>;
}
