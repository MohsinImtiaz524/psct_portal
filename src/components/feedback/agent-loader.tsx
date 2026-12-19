import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export const agentLoaderStages = ["Thinking", "Reading", "Analyzing", "Searching", "Reasoning", "Churning", "Drafting", "Checking", "Refining", "Finalizing"] as const;
export type AgentLoaderStage = typeof agentLoaderStages[number];

/** Decorative animation paired with one accessible status announcement. */
export function AgentLoader({ stage, label = stage, className }: { stage: AgentLoaderStage; label?: string; className?: string }) {
  return <div role="status" aria-label={label} aria-live="polite" aria-atomic="true" className={cn("agent-loader flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm", `agent-loader-${stage.toLowerCase()}`, className)}>
    <span className="agent-loader-icon" aria-hidden="true">
      {stage === "Thinking" && <span className="agent-ring-wrap"><span className="agent-ring" /></span>}
      {stage === "Reading" && <span className="agent-reading">{[0, 1, 2, 3].map(n => <i key={n} />)}</span>}
      {stage === "Analyzing" && <span className="agent-wave">{[0, 1, 2, 3, 4].map(n => <i key={n} />)}</span>}
      {stage === "Searching" && <span className="agent-orbit"><i /></span>}
      {stage === "Reasoning" && <svg className="agent-infinity" viewBox="0 0 60 32"><path className="agent-base" pathLength="100" d="M30 16 C21 6 17 4 12 4 C-1 4 -1 28 12 28 C18 28 23 23 30 16 C37 9 42 4 48 4 C61 4 61 28 48 28 C42 28 37 23 30 16Z"/><path className="agent-trace" pathLength="100" d="M30 16 C21 6 17 4 12 4 C-1 4 -1 28 12 28 C18 28 23 23 30 16 C37 9 42 4 48 4 C61 4 61 28 48 28 C42 28 37 23 30 16Z"/></svg>}
      {stage === "Churning" && <span className="agent-spokes">{Array.from({ length: 8 }, (_, n) => <i key={n} style={{ "--spoke": n } as CSSProperties} />)}</span>}
      {stage === "Drafting" && <span className="agent-dots">{[0, 1, 2].map(n => <i key={n} />)}</span>}
      {stage === "Checking" && <span className="agent-scan" />}
      {stage === "Refining" && <svg className="agent-diamond" viewBox="0 0 48 48"><rect className="agent-base" x="7" y="7" width="34" height="34" rx="2"/><rect className="agent-trace" x="7" y="7" width="34" height="34" rx="2" pathLength="100"/></svg>}
      {stage === "Finalizing" && <span className="agent-ripple"><i /></span>}
    </span><span className="font-medium">{label}</span>
  </div>;
}
