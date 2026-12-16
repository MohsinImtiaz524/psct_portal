"use client";

import { useState } from "react";
import { ShieldCheck, Maximize2 } from "lucide-react";
import { AsyncButton } from "@/components/feedback/async-button";
import { Notice } from "@/components/feedback/notice";
import { useRouteFeedbackState } from "@/hooks/route-feedback";

export interface AssessmentPrecheckProps {
  title: string;
  description?: string;
  isResume?: boolean;
  onStart: () => Promise<void>;
}

export function AssessmentPrecheck({
  title,
  description,
  isResume = false,
  onStart,
}: AssessmentPrecheckProps) {
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useRouteFeedbackState<string | null>(null);

  async function handleStart() {
    if (!accepted || pending) return;
    setError(null);
    setPending(true);
    try {
      if (typeof document !== "undefined" && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen().catch(() => undefined);
      }
      await onStart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start assessment.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="mx-auto max-w-xl space-y-5 rounded-xl border bg-card p-6 text-card-foreground shadow-sm">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>

      <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
        <li>Only one active assessment session is permitted at a time.</li>
        <li>Switching tabs, exiting fullscreen, or copying content is recorded.</li>
        <li>Answers are saved automatically and scored on the server.</li>
      </ul>

      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-muted/40 p-3 text-sm">
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => setAccepted(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
        />
        <span>I understand the assessment rules and agree to proceed in fullscreen mode.</span>
      </label>

      {error ? <Notice tone="error" title="Could not start">{error}</Notice> : null}

      <div className="flex justify-end">
        <AsyncButton
          type="button"
          disabled={!accepted}
          pending={pending}
          pendingLabel={isResume ? "Resuming assessment..." : "Starting assessment..."}
          onClick={handleStart}
        >
          <Maximize2 className="mr-2 h-4 w-4" aria-hidden="true" />
          {isResume ? "Resume Assessment" : "Start Assessment"}
        </AsyncButton>
      </div>
    </section>
  );
}
