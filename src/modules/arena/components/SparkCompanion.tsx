"use client";

import type { SparkColor } from "../config";
import { cn } from "@/lib/utils";

const SPARK_PALETTE: Record<SparkColor, { outer: string; inner: string; bg: string; label: string }> = {
  amber: { outer: "#f59e0b", inner: "#fef3c7", bg: "bg-amber-100/70 dark:bg-amber-950/40", label: "Amber" },
  teal: { outer: "#14b8a6", inner: "#ccfbf1", bg: "bg-teal-100/70 dark:bg-teal-950/40", label: "Teal" },
  violet: { outer: "#8b5cf6", inner: "#ede9fe", bg: "bg-violet-100/70 dark:bg-violet-950/40", label: "Violet" },
  lime: { outer: "#84cc16", inner: "#ecfccb", bg: "bg-brand-lime/70 dark:bg-secondary", label: "Lime" },
};

export function SparkCompanion({
  name,
  color = "lime",
  resting = false,
  size = 56,
  className,
}: {
  name?: string | null;
  color?: SparkColor | string | null;
  resting?: boolean;
  size?: number;
  className?: string;
}) {
  const safeColor: SparkColor =
    color && color in SPARK_PALETTE ? (color as SparkColor) : "lime";
  const palette = SPARK_PALETTE[safeColor];
  const displayName = name?.trim() || "Spark";

  return (
    <div className={cn("flex items-center gap-3.5", className)}>
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-2xl border border-foreground/15 p-2 shadow-subtle dark:border-border",
          palette.bg,
        )}
        style={{ width: size + 16, height: size + 16 }}
      >
        <svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r={resting ? 18 : 22}
            fill={palette.outer}
            fillOpacity={resting ? 0.55 : 0.85}
            stroke="#202b21"
            strokeWidth="2.5"
          />
          <path
            d="M32 14 Q35 28 48 32 Q35 36 32 50 Q29 36 16 32 Q29 28 32 14 Z"
            fill={palette.inner}
            stroke="#202b21"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="27" cy="31" r="2" fill="#202b21" />
          <circle cx="37" cy="31" r="2" fill="#202b21" />
        </svg>
      </div>
      <div className="min-w-0">
        <p className="truncate text-base font-bold tracking-tight text-foreground">{displayName}</p>
        <p className="text-xs text-muted-foreground">
          {resting
            ? "Resting quietly until your next session."
            : "Ready to learn with you today."}
        </p>
      </div>
    </div>
  );
}

export { SPARK_PALETTE };
