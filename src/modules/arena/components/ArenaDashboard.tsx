"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, Flame, Play, Shield, Sparkles } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState } from "@/components/feedback/states";
import { ARENA_CONFIG } from "../config";
import { SparkCompanion } from "./SparkCompanion";
import { cn } from "@/lib/utils";
import { ARENA_BADGES } from "../badges";
import { ArenaSettings } from "./ArenaSettings";
import { ArenaBadgeArt } from "./ArenaBadgeArt";
import { ArenaLoadError, retryArenaOverview } from "../client";
import { Notice } from "@/components/feedback/notice";

interface ArenaOverviewResponse {
  data: {
    enabled: boolean;
    todayKey?: string;
    state?: {
      totalXp: number;
      currentStreak: number;
      bestStreak: number;
      shields: number;
      restDayOfWeek: number | null;
      sparkName: string | null;
      sparkColor: string | null;
      examDate: string | null;
      welcomeCompletedAt: string | null;
    };
    daily?: {
      answeredCount: number;
      newAnsweredCount: number;
      correctCount: number;
      mistakesFixedCount: number;
      topicSetCompleted: boolean;
      useFallbackNewQuest: boolean;
      useFallbackFixQuest: boolean;
      streakCounted: boolean;
    };
    readiness?: {
      total: number;
      band: string;
      coverage: { score: number; hasData: boolean; unlockHint: string | null };
      accuracy: { score: number; hasData: boolean; unlockHint: string | null };
      mocks: { score: number; hasData: boolean; unlockHint: string | null };
      retention: { score: number; hasData: boolean; unlockHint: string | null };
    };
    topics?: {
      strongest: { name: string; subject: string; accuracy: number; total: number } | null;
      weakest: { name: string; subject: string; accuracy: number; total: number } | null;
    };
    badges?: Array<{
      code: string;
      name: string;
      description: string;
      secret: boolean;
      earned: boolean;
    }>;
    recentXp?: Array<{ xp: number; eventType: string }>;
    newBadges?: Array<{ code: string; name: string; description: string }>;
  };
}

const WEEKDAY_LABELS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function ArenaDashboard() {
  const query = useQuery({
    queryKey: ["arena-overview"],
    retry: retryArenaOverview,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const res = await fetch("/api/v1/arena/overview", { cache: "no-store", credentials: "same-origin" });
      if (!res.ok) throw new ArenaLoadError(res.status);
      return (await res.json()) as ArenaOverviewResponse;
    },
  });

  if (query.isPending) return <LoadingState label="Loading your Learning Arena" />;
  if (query.isError || !query.data?.data) {
    const status = query.error instanceof ArenaLoadError ? query.error.status : 0;
    return (
      <div className="mx-auto max-w-3xl space-y-5">
      <header><h1 className="text-3xl font-bold">Learning Arena</h1><p className="mt-2 text-muted-foreground">Practice, meet your Spark and work toward your next milestone.</p></header>
      <ErrorState
        title={status === 401 ? "Sign in to load your Arena" : status === 403 ? "A student account is required" : "Your progress is unavailable"}
        description={status === 401 ? "Your session has expired or could not be verified. Sign in again on this same site, then open Arena." : status === 403 ? "Open Arena with a student account to track your learning." : "We could not load your saved progress. You can still explore the goals below or retry."}
        action={status === 401 || status === 403 ? <Link href="/login" className={buttonVariants()}>Sign in</Link> : undefined}
        onRetry={() => void query.refetch()}
      />
      <section className="rounded-2xl border bg-card p-5"><SparkCompanion /><p className="mt-4 text-sm text-muted-foreground">Meet Spark, your study companion. Personal settings and progress appear when your Arena connects.</p></section>
      <section className="rounded-2xl border bg-card p-5"><h2 className="text-lg font-bold">Milestones to work toward</h2><p className="mt-1 text-sm text-muted-foreground">Badge guide — earned status is unavailable.</p><div className="mt-4 grid gap-3 sm:grid-cols-2">{Object.values(ARENA_BADGES).filter(b => !b.secret).map(b => <div key={b.code} className="rounded-xl border p-3"><p className="font-semibold">{b.name}</p><p className="text-sm text-muted-foreground">{b.description}</p></div>)}</div></section>
      <Link href="/subjects" className={buttonVariants({ variant: "outline" })}>Browse practice subjects</Link>
      </div>
    );
  }

  const payload = query.data.data;
  if (!payload.enabled || !payload.state || !payload.readiness || !payload.daily) {
    return (
      <section className="rounded-2xl border border-border bg-card p-6 shadow-subtle">
        <h1 className="text-xl font-bold">Learning Arena</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          The Learning Arena is currently switched off for your account.
        </p>
      </section>
    );
  }

  const { state, readiness, daily, badges = [], topics, recentXp = [], newBadges = [] } = payload;
  const recentXpTotal = recentXp.reduce((sum, award) => sum + award.xp, 0);
  const newTarget = ARENA_CONFIG.dailyRun.newQuestionsTarget;
  const newProgress = daily.useFallbackNewQuest ? daily.answeredCount : daily.newAnsweredCount;
  const fixTarget = daily.useFallbackFixQuest
    ? ARENA_CONFIG.dailyRun.fixMistakesFallbackCorrectTarget
    : ARENA_CONFIG.dailyRun.fixMistakesTarget;
  const fixProgress = daily.useFallbackFixQuest ? daily.correctCount : daily.mistakesFixedCount;

  const quests = [
    {
      label: daily.useFallbackNewQuest
        ? `Answer any ${newTarget} questions`
        : `Answer ${newTarget} new questions`,
      xp: ARENA_CONFIG.dailyRun.newQuestionsBonusXp,
      current: Math.min(newProgress, newTarget),
      target: newTarget,
      done: newProgress >= newTarget,
    },
    {
      label: daily.useFallbackFixQuest
        ? `Get ${fixTarget} answers correct`
        : `Fix ${fixTarget} old mistakes (24h+)`,
      xp: ARENA_CONFIG.dailyRun.fixMistakesBonusXp,
      current: Math.min(fixProgress, fixTarget),
      target: fixTarget,
      done: fixProgress >= fixTarget,
    },
    {
      label: "Finish one topic set (10+ questions)",
      xp: ARENA_CONFIG.dailyRun.topicSetBonusXp,
      current: daily.topicSetCompleted ? 1 : 0,
      target: 1,
      done: daily.topicSetCompleted,
    },
  ];

  const allQuestsDone = quests.every((q) => q.done);
  const parts = [
    { label: "Coverage", weight: "25%", ...readiness.coverage },
    { label: "Accuracy", weight: "30%", ...readiness.accuracy },
    { label: "Mocks", weight: "30%", ...readiness.mocks },
    { label: "Retention", weight: "15%", ...readiness.retention },
  ];

  return (
    <div className="mx-auto w-full max-w-3xl space-y-5">
      <header><h1 className="text-3xl font-bold tracking-tight">Learning Arena</h1><p className="mt-1 text-sm text-muted-foreground">Your practice, progress and study companion in one place.</p></header>

      {newBadges.map((badge) => (
        <Notice key={badge.code} tone="success" title={`Badge unlocked: ${badge.name} 🎉`}>
          {badge.description} Keep going—your progress is building momentum.
        </Notice>
      ))}
      {recentXpTotal > 0 && (
        <Notice tone="success" title={`You earned ${recentXpTotal} XP today!`}>
          {recentXp.length === 1 ? "Your latest learning action earned XP." : `${recentXp.length} learning rewards have been added to your Arena total.`} Keep practicing to fill today&apos;s quests.
        </Notice>
      )}
      {/* 1. Readiness Score */}
      <section
        aria-labelledby="arena-readiness-title"
        className="rounded-2xl border border-foreground/20 bg-brand-lime/50 p-5 shadow-feature sm:p-7 dark:border-border dark:bg-card"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-brand-green">
              <Sparkles className="size-3.5" aria-hidden="true" />
              Study Readiness Guide
            </p>
            <h1 id="arena-readiness-title" className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">
              {readiness.total}
              <span className="text-lg font-medium text-muted-foreground">/100</span>
            </h1>
            <p className="mt-0.5 text-sm font-semibold text-foreground/80">{readiness.band}</p>
          </div>
          <div className="rounded-xl border border-foreground/15 bg-card px-3 py-2 text-right shadow-subtle dark:border-border">
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Total XP</p>
            <p className="text-lg font-bold tabular-nums">{state.totalXp.toLocaleString()}</p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {parts.map((part) => (
            <div key={part.label} className="rounded-xl border border-foreground/10 bg-card/85 p-3 dark:border-border dark:bg-muted/50">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{part.label}</span>
                <span>{part.weight}</span>
              </div>
              <p className="mt-1 text-lg font-bold tabular-nums">{part.score}</p>
              {!part.hasData && part.unlockHint && (
                <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{part.unlockHint}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        {[{ label: "Strongest topic", item: topics?.strongest, empty: "Practice a few questions to discover your strongest topic." }, { label: "Best next focus", item: topics?.weakest, empty: "Practice a few questions to find your next focus." }].map(({ label, item, empty }) => (
          <div key={label} className="rounded-2xl border border-border bg-card p-5 shadow-subtle">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            {item ? <><h2 className="mt-2 text-lg font-bold">{item.name}</h2><p className="text-sm text-muted-foreground">{item.subject} · {item.accuracy}% across {item.total} questions</p></> : <p className="mt-2 text-sm text-muted-foreground">{empty}</p>}
          </div>
        ))}
      </section>

      {/* 2. Start today's run */}
      <section className="flex flex-col gap-3 rounded-2xl border border-foreground/20 bg-card p-5 shadow-subtle sm:flex-row sm:items-center sm:justify-between dark:border-border">
        <div>
          <h2 className="text-lg font-bold tracking-tight">
            {state.welcomeCompletedAt ? "Today's 10-minute Run" : "Start your 5-minute welcome"}
          </h2>
          <p className="text-sm text-muted-foreground">
            {state.welcomeCompletedAt
              ? "Build your streak and earn bonus XP across your three daily quests."
              : "Pick an optional exam date, meet your Spark, and unlock First Flame."}
          </p>
        </div>
        <Link
          href={state.welcomeCompletedAt ? "/subjects" : "/arena/welcome"}
          className={buttonVariants({ variant: "default", size: "lg", className: "w-full rounded-xl sm:w-auto" })}
        >
          <Play className="size-4 fill-current" aria-hidden="true" />
          {state.welcomeCompletedAt ? "Start today's run" : "Begin welcome"}
        </Link>
      </section>

      {/* 3. Streak */}
      <section
        aria-labelledby="arena-streak-title"
        className="rounded-2xl border border-border bg-card p-5 shadow-subtle"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-xl border border-foreground/10 bg-brand-mint/60 dark:border-border dark:bg-secondary">
              <Flame className="size-5 text-brand-green" aria-hidden="true" />
            </span>
            <div>
              <h2 id="arena-streak-title" className="text-lg font-bold tabular-nums">
                {state.currentStreak}-day streak
              </h2>
              <p className="text-xs text-muted-foreground">
                Best: {state.bestStreak} days · {ARENA_CONFIG.streaks.minQuestionsPerDay} questions counts a day
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs font-medium">
            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2.5 py-1">
              <Shield className="size-3.5 text-brand-green" aria-hidden="true" />
              {state.shields}/{ARENA_CONFIG.streaks.maxShields} Shields
            </span>
            {state.restDayOfWeek && (
              <span className="rounded-full border border-border bg-muted px-2.5 py-1">
                Rest: {WEEKDAY_LABELS[state.restDayOfWeek]}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* 4. Quests */}
      <section
        aria-labelledby="arena-quests-title"
        className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-subtle"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="arena-quests-title" className="text-lg font-bold tracking-tight">Daily Run Quests</h2>
          <span className="rounded-full border border-border bg-brand-lavender/40 px-2.5 py-0.5 text-xs font-semibold">
            +{ARENA_CONFIG.dailyRun.allThreeBonusXp} XP for all 3
          </span>
        </div>
        <div className="space-y-2.5">
          {quests.map((q) => (
            <div
              key={q.label}
              className={cn(
                "flex items-center justify-between gap-3 rounded-xl border p-3.5",
                q.done
                  ? "border-success/30 bg-success-surface"
                  : "border-border bg-background/60",
              )}
            >
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-sm font-semibold">
                  {q.done && <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />}
                  <span className="truncate">{q.label}</span>
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-brand-green transition-[width]"
                    style={{ width: `${Math.round((q.current / q.target) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xs font-bold tabular-nums">+{q.xp} XP</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {q.current}/{q.target}
                </p>
              </div>
            </div>
          ))}
        </div>
        {allQuestsDone && (
          <p className="text-sm font-semibold text-success">
            All three quests complete! +{ARENA_CONFIG.dailyRun.allThreeBonusXp} bonus XP earned.
          </p>
        )}
      </section>

      {/* 5. Spark */}
      <section className="flex items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-subtle">
        <SparkCompanion
          name={state.sparkName}
          color={state.sparkColor}
          resting={!daily.streakCounted}
        />
        <Link
          href="#arena-settings"
          className={buttonVariants({ variant: "outline", size: "sm", className: "shrink-0 rounded-lg" })}
        >
          Customize
          <ArrowRight className="ml-1 size-3.5" aria-hidden="true" />
        </Link>
      </section>

      <ArenaSettings state={state} onSaved={async () => { await query.refetch(); }} />
      {/* 6. Badges */}
      <section
        aria-labelledby="arena-badges-title"
        className="space-y-3 rounded-2xl border border-border bg-card p-5 shadow-subtle"
      >
        <div className="flex items-center justify-between">
          <h2 id="arena-badges-title" className="text-lg font-bold tracking-tight">Badges</h2>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {badges.filter((b) => b.earned).length}/{badges.length} unlocked
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {badges.map((badge) => {
            const hiddenSecret = badge.secret && !badge.earned;
            return (
              <div
                key={badge.code}
                className={cn(
                  "rounded-xl border p-3 text-center",
                  badge.earned
                    ? "border-foreground/20 bg-brand-lime/35 dark:border-primary/40 dark:bg-secondary"
                    : "border-border bg-muted/40 opacity-75",
                )}
              >
                <ArenaBadgeArt code={badge.code} unlocked={badge.earned && !hiddenSecret} size={64} />
                <p className="mt-2 text-xs font-bold">{hiddenSecret ? "Secret Badge" : badge.name}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {hiddenSecret ? "Keep improving to reveal." : badge.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
