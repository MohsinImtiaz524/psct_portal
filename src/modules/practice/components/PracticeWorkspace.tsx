"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Flag, ChevronLeft, ChevronRight, CheckCircle2, XCircle, MinusCircle, Flame } from "lucide-react";
import type { Option } from "@/generated/prisma/client";
import { ApiError, apiRequest } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { AsyncButton } from "@/components/feedback/async-button";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState } from "@/components/feedback/states";
import { Notice } from "@/components/feedback/notice";
import { StatusBadge } from "@/components/shared/status-badge";
import type { AssessmentAttemptDTO, FinalizeAttemptResultDTO, LeaseStateDTO } from "@/modules/assessment/contracts";
import type { PracticeReviewDTO } from "@/modules/practice/contracts";
import type { StudentStreakDTO } from "@/modules/student-analytics/contracts";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { ARENA_BADGES, type ArenaBadgeCode } from "@/modules/arena/badges";
import { ArenaBadgeArt } from "@/modules/arena/components/ArenaBadgeArt";

function claimPracticeLease(attemptId: string) {
  return apiRequest<LeaseStateDTO>(`/api/v1/student/attempts/${attemptId}/lease`, {
    ownerInstanceId: `practice-${crypto.randomUUID()}`,
  });
}

export function PracticeWorkspace({ attemptId }: { attemptId: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [phase, setPhase] = useState<"loading" | "active" | "review" | "discarded" | "error">("loading");
  const [attempt, setAttempt] = useState<AssessmentAttemptDTO | null>(null);
  const [lease, setLease] = useState<LeaseStateDTO | null>(null);
  const [review, setReview] = useState<PracticeReviewDTO | null>(null);
  const [streakCelebration, setStreakCelebration] = useState<{ currentStreak: number | null; bestStreak: number | null } | null>(null);
  const [badgeCelebrations, setBadgeCelebrations] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Option | null>>({});
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useRouteFeedbackState<string | null>(null);
  const [error, setError] = useRouteFeedbackState<string | null>(null);
  const questionPanelRef = useRef<HTMLDivElement>(null);
  const answerPanelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    questionPanelRef.current?.scrollTo(0, 0);
    answerPanelRef.current?.scrollTo(0, 0);
  }, [currentIndex]);


  const showDiscarded = useCallback(() => setPhase("discarded"), []);

  const loadReview = useCallback(async () => {
    const data = await apiRequest<PracticeReviewDTO>(
      `/api/v1/student/attempts/${attemptId}/review`,
    );
    setReview(data);
    setPhase("review");
  }, [attemptId]);

  const handleStart = useCallback(async () => {
    setError(null);
    const leaseData = await claimPracticeLease(attemptId);

    const attemptData = await apiRequest<AssessmentAttemptDTO>(
      `/api/v1/student/attempts/${attemptId}`,
    );

    if (attemptData.status === "ABANDONED") {
      showDiscarded();
      return;
    }
    if (attemptData.status !== "ACTIVE") {
      await loadReview();
      return;
    }

    const initialAnswers: Record<string, Option | null> = {};
    const initialFlagged: Record<string, boolean> = {};
    for (const item of attemptData.items) {
      initialAnswers[item.id] = item.selectedOption;
      initialFlagged[item.id] = item.flagged;
    }

    setLease(leaseData);
    setAttempt(attemptData);
    setAnswers(initialAnswers);
    setFlagged(initialFlagged);
    setPhase("active");
  }, [attemptId, loadReview, setError, showDiscarded]);

  const checkExistingAttempt = useCallback(async () => {
    try {
      const existing = await apiRequest<AssessmentAttemptDTO>(`/api/v1/student/attempts/${attemptId}`);
      if (existing.status === "ABANDONED") {
        showDiscarded();
        return;
      }
      if (existing.status === "ACTIVE") {
        await handleStart();
        return;
      }
      await loadReview();
    } catch (err) {
      if (err instanceof ApiError && err.code === "ATTEMPT_DISCARDED") {
        showDiscarded();
        return;
      }
      setError(err instanceof Error ? err.message : "Could not load this saved submission.");
      setPhase("error");
    }
  }, [attemptId, handleStart, loadReview, setError, showDiscarded]);

  const loadExistingAttempt = useCallback(async () => {
    setPhase("loading");
    setError(null);
    await checkExistingAttempt();
  }, [checkExistingAttempt, setError]);

  useEffect(() => {
    const timer = window.setTimeout(() => { void checkExistingAttempt(); }, 0);
    return () => window.clearTimeout(timer);
  }, [checkExistingAttempt]);

  async function saveCurrentProgress(): Promise<boolean> {
    if (!attempt || !lease) return false;
    setSaving(true);
    setError(null);
    try {
      const items = attempt.items.map((item) => ({
        attemptItemId: item.id,
        selectedOption: answers[item.id] ?? null,
        flagged: flagged[item.id] ?? false,
      }));
      const saved = await apiRequest<{ answerRevision: number }>(
        `/api/v1/student/attempts/${attemptId}/answers`,
        {
          expectedRevision: attempt.answerRevision,
          leaseToken: lease.leaseToken,
          items,
        },
        "PATCH",
      );
      setAttempt((prev) => (prev ? { ...prev, answerRevision: saved.answerRevision } : prev));
      setNotice("Progress saved.");
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === "ATTEMPT_DISCARDED") {
        showDiscarded();
        return false;
      }
      setError(err instanceof Error ? err.message : "Failed to save answers.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    if (!attempt || !lease || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const items = attempt.items.map((item) => ({
        attemptItemId: item.id,
        selectedOption: answers[item.id] ?? null,
        flagged: flagged[item.id] ?? false,
      }));
      const submit = (leaseToken: string) => apiRequest<FinalizeAttemptResultDTO>(
        `/api/v1/student/attempts/${attemptId}/finalize`,
        {
          leaseToken,
          idempotencyKey: `finalize-${attemptId}`,
          items,
        },
      );
      const result = await submit(lease.leaseToken).catch(async (error: unknown) => {
        if (!(error instanceof ApiError) || error.code !== "LEASE_EXPIRED") throw error;
        const renewedLease = await claimPracticeLease(attemptId);
        setLease(renewedLease);
        return submit(renewedLease.leaseToken);
      });
      if (result.arena) {
        if (result.arena.xpEarned > 0) {
          toast.success(`+${result.arena.xpEarned} XP earned!`, {
            description: "Your Arena progress has been updated.",
            duration: 5000,
          });
        }
        const questNames: Record<string, string> = {
          DAILY_QUEST_NEW: "New questions quest",
          DAILY_QUEST_FIX: "Mistake-fix quest",
          DAILY_QUEST_TOPIC: "Topic-set quest",
          DAILY_QUEST_ALL: "All daily quests",
        };
        for (const quest of result.arena.quests) {
          toast.success(`${questNames[quest] ?? "Daily quest"} completed!`, {
            description: "Your quest bonus has been added to Arena.",
            duration: 5500,
          });
        }
        for (const badge of result.arena.badges) {
          toast.success(`Badge unlocked: ${badge.replaceAll("_", " ")} 🎉`, {
            description: "You earned a new Arena achievement.",
            duration: 7000,
          });
        }
        if (result.arena.badges.length > 0) setBadgeCelebrations(result.arena.badges);
      }
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["student-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["student-history"] }),
        queryClient.invalidateQueries({ queryKey: ["student-analytics"] }),
        queryClient.invalidateQueries({ queryKey: ["arena-overview"] }),
        queryClient.invalidateQueries({ queryKey: ["arena-pending-practice"] }),
        queryClient.invalidateQueries({ queryKey: ["practice-exercises"] }),
        queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === "student-dashboard" && queryKey[2] === "pending-practices" }),
      ]);
      if (result.streakDayEarned) {
        try {
          const streak = await apiRequest<StudentStreakDTO>("/api/v1/student/streak");
          setStreakCelebration({ currentStreak: streak.currentStreak, bestStreak: streak.bestStreak });
        } catch {
          setStreakCelebration({ currentStreak: null, bestStreak: null });
        }
      }
      await loadReview();
    } catch (err) {
      if (err instanceof ApiError && err.code === "ATTEMPT_DISCARDED") {
        showDiscarded();
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to submit practice set.");
    } finally {
      setSubmitting(false);
    }
  }

  if (phase === "loading") return <LoadingState label="Loading saved submission" />;
  if (phase === "discarded") {
    return (
      <Notice title="Practice discarded">
        <p>This unfinished attempt ended without a score.</p>
        <Link href="/subjects" className="underline">Browse exercises</Link>
      </Notice>
    );
  }

  if (phase === "error") {
    return <ErrorState title="Submission unavailable" description={error || "Could not load this saved submission. No new attempt was started."} onRetry={() => void loadExistingAttempt()} />;
  }

  if (phase === "review") {
    if (!review) return <LoadingState label="Loading practice review" />;
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 sm:px-4 lg:px-8">
        <BadgeCelebrationDialog
          badgeCode={badgeCelebrations[0]}
          onClose={() => setBadgeCelebrations((current) => current.slice(1))}
        />
        <StreakCelebrationDialog
          streak={badgeCelebrations.length > 0 ? null : streakCelebration}
          onClose={() => setStreakCelebration(null)}
        />
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-foreground/20 bg-brand-lime/45 p-6 shadow-feature dark:border-border dark:bg-card">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{review.exerciseNumber ? `Exercise ${review.exerciseNumber} Results` : "Practice Results"}</h1>
            <p className="mt-1 text-sm text-foreground/80 dark:text-muted-foreground">
              Score: <span className="font-semibold tabular-nums text-foreground">{review.correctCount} / {review.assignedCount}</span> · Correct: {review.correctCount} · Incorrect: {review.incorrectCount} · Skipped: {review.skippedCount}
            </p>
            {review.exerciseNumber && <p className="mt-1 text-sm text-foreground/80 dark:text-muted-foreground">{review.correctCount} marks gained and {review.incorrectCount + review.skippedCount} marks missed</p>}
          </div>
          <Button
            variant="default"
            onClick={() => router.replace(review.subjectId ? `/subjects/${review.subjectId}` : "/subjects")}
          >
            Continue
            <ChevronLeft className="size-4 rotate-180" aria-hidden="true" />
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-foreground/15 bg-brand-lavender/35 px-4 py-3.5 dark:border-border dark:bg-card"><div><p className="font-semibold">Want to review an answer with the chatbot?</p><p className="text-sm text-foreground/75 dark:text-muted-foreground">Ask about any question you got wrong below.</p></div><Link href="/chat" onClick={() => sessionStorage.setItem("nsct-ai-start-new", "1")} className="text-sm font-semibold text-foreground underline underline-offset-4 hover:text-brand-green">Start a new chat</Link></div>

        <div className="space-y-4">
          {review.items.map((item) => (
            <div key={item.id} className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-subtle">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2"><p className="whitespace-pre-wrap font-semibold">Q{item.position}. {item.stem}</p>{item.codeText && <pre tabIndex={0} aria-label={`Code example${item.codeLanguage ? ` (${item.codeLanguage})` : ""}`} className="max-w-full overflow-x-auto rounded-control border border-border bg-muted p-4 text-sm"><code>{item.codeText}</code></pre>}</div>
                <StatusBadge tone={item.outcome === "CORRECT" ? "success" : item.outcome === "INCORRECT" ? "danger" : "neutral"}>
                  {item.outcome === "CORRECT" ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Correct
                    </span>
                  ) : item.outcome === "INCORRECT" ? (
                    <span className="inline-flex items-center gap-1">
                      <XCircle className="h-3.5 w-3.5" /> Incorrect
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <MinusCircle className="h-3.5 w-3.5" /> Skipped
                    </span>
                  )}
                </StatusBadge>
              </div>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                {(["A", "B", "C", "D"] as const).map((opt) => {
                  const text = item[`option${opt}`];
                  const isCorrect = item.correctOption === opt;
                  const isSelected = item.selectedOption === opt;
                  return (
                    <div
                      key={opt}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 ${
                        isCorrect
                          ? "border-success/50 bg-success-surface text-foreground"
                          : isSelected
                            ? "border-destructive/50 bg-destructive-surface text-foreground"
                            : "border-border bg-background/60"
                      }`}
                    >
                      <span className="grid size-6 shrink-0 place-items-center rounded-md border border-current/20 text-xs font-bold">{opt}</span>
                      <span>{text}</span>
                    </div>
                  );
                })}
              </div>
              <p className="rounded-xl border border-border/70 bg-muted/60 p-3.5 text-sm text-muted-foreground">
                <span className="font-semibold text-foreground">Explanation: </span>
                {item.explanation}
              </p>
              {item.outcome === "INCORRECT" && <Button type="button" variant="outline" size="sm" onClick={() => {
                const optionText = (option: Option) => option === "A" ? item.optionA : option === "B" ? item.optionB : option === "C" ? item.optionC : item.optionD;
                const selectedAnswer = item.selectedOption ? `${item.selectedOption}. ${optionText(item.selectedOption)}` : "Skipped";
                const correctAnswer = `${item.correctOption}. ${optionText(item.correctOption)}`;
                const message = [`I got this practice question wrong. Please explain the correct answer briefly and why my answer was incorrect.`, `Question: ${item.stem}`, `A. ${item.optionA}`, `B. ${item.optionB}`, `C. ${item.optionC}`, `D. ${item.optionD}`, `My answer: ${selectedAnswer}`, `Correct answer: ${correctAnswer}`, `Review explanation: ${item.explanation}`].join("\n\n");
                const handoffId = crypto.randomUUID();
                sessionStorage.setItem("nsct-ai-chat-handoff", JSON.stringify({ id: handoffId, message: message.slice(0, 4000) }));
                sessionStorage.removeItem("nsct-ai-start-new");
                router.push(`/chat?handoff=${handoffId}`);
              }}>Ask tutor about this</Button>}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!attempt) {
    return <Notice tone="error" title="Practice unavailable">Could not load attempt.</Notice>;
  }

  const currentItem = attempt.items[currentIndex];
  const selected = answers[currentItem.id] ?? null;
  const isFlagged = flagged[currentItem.id] ?? false;

  return (
    <div className="flex flex-col gap-3 lg:h-[var(--practice-workspace-height)]">
      {(notice || error) && (
        <div className="shrink-0 space-y-1">
          {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        </div>
      )}

      <div className="grid min-w-0 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[auto_minmax(0,1.1fr)_minmax(0,1fr)]">
        <nav aria-label="Question numbers" className="flex max-w-full flex-wrap items-start gap-1 rounded-surface border bg-card p-2 lg:min-h-0 lg:flex-nowrap lg:flex-col lg:overflow-y-auto">
          {attempt.items.map((item, idx) => {
            const isCurrent = idx === currentIndex;
            const answered = Boolean(answers[item.id]);
            return (
              <Button
                key={item.id}
                type="button"
                size="icon-sm"
                variant={isCurrent ? "default" : answered ? "secondary" : "outline"}
                aria-current={isCurrent ? "step" : undefined}
                aria-label={`Question ${item.position}, ${answered ? "answered" : "unanswered"}${flagged[item.id] ? ", flagged" : ""}`}
                className="shrink-0 tabular-nums"
                onClick={() => setCurrentIndex(idx)}
              >
                {item.position}
              </Button>
            );
          })}
        </nav>

        <section aria-labelledby="practice-question" className="flex min-w-0 flex-col overflow-hidden rounded-surface border bg-card shadow-subtle">
          <div className="flex shrink-0 items-center justify-between gap-2 border-b px-4 py-2.5">
            <h2 id="practice-question" className="text-sm font-semibold">Question {currentItem.position} of {attempt.assignedCount}</h2>
            <Button
              type="button"
              variant={isFlagged ? "secondary" : "outline"}
              size="sm"
              aria-pressed={isFlagged}
              onClick={() => setFlagged(prev => ({ ...prev, [currentItem.id]: !isFlagged }))}
            >
              <Flag className="size-3.5" aria-hidden="true" />
              {isFlagged ? "Flagged" : "Flag"}
            </Button>
          </div>
          <div ref={questionPanelRef} tabIndex={0} aria-label="Question text and code" className="min-h-0 p-4 focus-visible:outline-ring focus-visible:outline-offset-[-2px] lg:flex lg:flex-1 lg:flex-col lg:overflow-y-auto">
            <div className="space-y-4 lg:my-auto lg:shrink-0">
              <p className="whitespace-pre-wrap wrap-anywhere text-base font-medium leading-relaxed">{currentItem.stem}</p>
              {currentItem.codeText && (
                <pre tabIndex={0} aria-label={`Code example${currentItem.codeLanguage ? ` (${currentItem.codeLanguage})` : ""}`} className="max-w-full overflow-x-auto rounded-control border bg-muted p-3 text-sm leading-relaxed">
                  <code>{currentItem.codeText}</code>
                </pre>
              )}
            </div>
          </div>
        </section>

        <section aria-labelledby="practice-choices" className="flex min-w-0 flex-col overflow-hidden rounded-surface border bg-card shadow-subtle">
          <h2 id="practice-choices" className="shrink-0 border-b px-4 py-3 text-sm font-semibold">Answer choices</h2>
          <div ref={answerPanelRef} className="min-h-0 p-3 lg:flex lg:flex-1 lg:flex-col lg:overflow-y-auto">
            <div className="space-y-2 lg:my-auto lg:shrink-0">
              {(["A", "B", "C", "D"] as const).map(opt => {
                const active = selected === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setAnswers(prev => ({ ...prev, [currentItem.id]: opt }));
                      if (currentIndex < attempt.items.length - 1) setCurrentIndex(currentIndex + 1);
                    }}
                    className={`flex w-full items-center gap-3 rounded-control border px-3 py-2.5 text-left text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active
                      ? "border-primary/40 bg-secondary font-medium text-secondary-foreground"
                      : "border-border bg-background hover:border-primary/30 hover:bg-muted"
                    }`}
                  >
                    <span className={`grid size-7 shrink-0 place-items-center rounded-md border text-xs font-bold ${active ? "border-primary bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>{opt}</span>
                    <span className="min-w-0 whitespace-pre-wrap wrap-anywhere">{currentItem[`option${opt}`]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
        <Button type="button" variant="outline" disabled={currentIndex === 0} onClick={() => setCurrentIndex(currentIndex - 1)}>
          <ChevronLeft className="size-4" aria-hidden="true" />
          Previous
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <AsyncButton type="button" variant="outline" pending={saving} pendingLabel="Saving…" disabled={submitting} onClick={saveCurrentProgress}>Save</AsyncButton>
          {currentIndex === attempt.items.length - 1 ? (
            <AsyncButton type="button" pending={submitting} pendingLabel="Submitting…" disabled={saving} onClick={handleSubmit}>Save &amp; Submit</AsyncButton>
          ) : (
            <Button type="button" variant="outline" onClick={() => setCurrentIndex(currentIndex + 1)}>
              Next
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function StreakCelebrationDialog({ streak, onClose }: {
  streak: { currentStreak: number | null; bestStreak: number | null } | null;
  onClose: () => void;
}) {
  const open = streak !== null;
  const title = streak?.currentStreak === 1 ? "Your streak has started!" : streak && streak.currentStreak !== null ? "Your streak continues!" : "Practice day counted!";
  const description = streak?.currentStreak === null || streak?.currentStreak === undefined
    ? "You completed enough practice to count today toward your streak. Keep building your learning habit."
    : `You have a ${streak.currentStreak}-day practice streak. Keep it going with another qualifying session tomorrow.`;
  return <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
    <DialogContent className="sm:max-w-sm">
      <DialogHeader className="items-center pt-3 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary/10 text-primary"><Flame className="size-9" aria-hidden="true" /></span>
        <DialogTitle className="text-xl">{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {streak?.currentStreak !== null && streak?.currentStreak !== undefined && <div className="flex justify-center gap-8 rounded-surface bg-muted/50 p-4 text-center">
        <p><span className="block text-3xl font-semibold tabular-nums">{streak.currentStreak}</span><span className="text-xs text-muted-foreground">Current days</span></p>
        <p><span className="block text-3xl font-semibold tabular-nums">{streak.bestStreak}</span><span className="text-xs text-muted-foreground">Best days</span></p>
      </div>}
      <DialogFooter>
        <Button className="w-full" onClick={onClose}>Continue review</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}

function BadgeCelebrationDialog({ badgeCode, onClose }: { badgeCode?: string; onClose: () => void }) {
  const badge = badgeCode && badgeCode in ARENA_BADGES
    ? ARENA_BADGES[badgeCode as ArenaBadgeCode]
    : null;
  return (
    <Dialog open={Boolean(badge)} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="overflow-hidden border-foreground/15 p-0 sm:max-w-md">
        <div className="bg-brand-lime/60 px-6 pb-5 pt-8 text-center dark:bg-secondary">
          <span className="mx-auto flex size-24 items-center justify-center rounded-full border-2 border-foreground/15 bg-card text-brand-green shadow-feature">
            <ArenaBadgeArt code={badgeCode ?? ""} unlocked size={80} />
          </span>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.18em] text-brand-green">Achievement unlocked</p>
          <DialogTitle className="mt-1 text-2xl">{badge?.name} 🎉</DialogTitle>
          <DialogDescription className="mx-auto mt-2 max-w-sm text-foreground/75 dark:text-muted-foreground">
            {badge?.description}
          </DialogDescription>
        </div>
        <DialogFooter className="p-5 sm:justify-center">
          <Button className="w-full sm:w-auto sm:min-w-40" onClick={onClose}>Continue your run</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
