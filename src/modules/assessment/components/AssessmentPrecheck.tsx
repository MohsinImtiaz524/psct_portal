"use client";

import { useState } from "react";
import { ShieldCheck, BookOpen, ArrowRight } from "lucide-react";
import { AsyncButton } from "@/components/feedback/async-button";
import { Notice } from "@/components/feedback/notice";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
import { Button } from "@/components/ui/button";

export interface AssessmentPrecheckProps {
  title: string;
  description?: string;
  isResume?: boolean;
  practiceMode?: boolean;
  dialogMode?: boolean;
  onCancel?: () => void;
  onStart: () => Promise<void>;
}

export function AssessmentPrecheck({
  title,
  description,
  isResume = false,
  practiceMode = false,
  dialogMode = false,
  onCancel,
  onStart,
}: AssessmentPrecheckProps) {
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useRouteFeedbackState<string | null>(null);
  const SessionIcon = practiceMode ? BookOpen : ShieldCheck;

  async function handleStart() {
    if ((!practiceMode && !accepted) || pending) return;
    setError(null);
    setPending(true);
    try {
      await onStart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start assessment.");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={`mx-auto w-full max-w-xl space-y-5 rounded-xl text-card-foreground ${dialogMode ? "p-1" : "border bg-card p-6 shadow-sm"}`}>
      <div className="flex items-start gap-3">
        <SessionIcon className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
        <div className="space-y-1">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>

      {practiceMode ? <p className="text-sm text-muted-foreground">You can leave this practice and resume it later from your overview.</p> : <>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>Only one active assessment session is permitted at a time.</li>
          <li>Switching away from the session or copying content may be recorded.</li>
          <li>Answers are saved automatically and scored on the server.</li>
        </ul>

        <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border bg-muted/40 p-3 text-sm">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(e) => setAccepted(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
          />
          <span>I understand the assessment rules and am ready to continue.</span>
        </label>
      </>}

      {error ? <Notice tone="error" title="Could not start">{error}</Notice> : null}

      <div className="flex justify-between gap-3">
        {onCancel ? <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>Cancel</Button> : <span />}
        <AsyncButton
          type="button"
          disabled={!practiceMode && !accepted}
          pending={pending}
          pendingLabel={practiceMode ? (isResume ? "Resuming practice..." : "Starting practice...") : (isResume ? "Resuming assessment..." : "Starting assessment...")}
          onClick={handleStart}
        >
          <ArrowRight className="mr-2 h-4 w-4" aria-hidden="true" />
          {practiceMode ? (isResume ? "Resume Practice" : "Start Practice") : (isResume ? "Resume Assessment" : "Start Assessment")}
        </AsyncButton>
      </div>
    </section>
  );
}
