"use client";

import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { ChartNoAxesColumn, CheckCircle2, Flame, Play, Settings, Shield, Target, Users } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { Input } from "@/components/ui/input";
import { ApiError, apiRequest } from "@/lib/api-client";
import type { PendingPractice } from "@/modules/student-dashboard/contracts";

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
  const pendingPractice = useQuery({
    queryKey: ["arena-pending-practice"],
    queryFn: () => fetch("/api/v1/student/practice/pending", { credentials: "same-origin", cache: "no-store" }).then(async (response) => {
      if (!response.ok) throw new Error("Pending practice unavailable");
      const body = await response.json() as { data: PendingPractice[] };
      return body.data;
    }),
    enabled: query.data?.data?.enabled === true,
    staleTime: 15_000,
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

  const completedQuests = quests.filter(quest => quest.done).length;
  const resumePractice = pendingPractice.data?.[0];
  const practiceHref = !state.welcomeCompletedAt ? "/arena/welcome" : resumePractice ? `/practice/${resumePractice.attemptId}` : "/subjects";
  const practiceLabel = !state.welcomeCompletedAt ? "Begin welcome" : resumePractice ? "Resume learning" : "Continue learning";
  const weights = ARENA_CONFIG.readiness.weights;
  const parts = [
    { label: "Coverage", weight: weights.coverage, ...readiness.coverage },
    { label: "Accuracy", weight: weights.accuracy, ...readiness.accuracy },
    { label: "Mocks", weight: weights.mocks, ...readiness.mocks },
    { label: "Retention", weight: weights.retention, ...readiness.retention },
  ];
  const streakGoal = ARENA_CONFIG.streaks.shieldIntervalDays;

  return (
    <div className="arena-board @container/arena mx-auto w-full max-w-[1400px] space-y-5 sm:space-y-6">
      <header className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">Learning Arena</h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">Your practice, progress, and study companion in one place.</p>
        </div>
        <Link href="#arena-settings" aria-label="Arena settings" className={buttonVariants({ variant: "outline", size: "icon", className: "arena-panel rounded-xl shadow-none" })}>
          <Settings className="size-5" aria-hidden="true" />
        </Link>
      </header>

      {newBadges.map(badge => (
        <Notice key={badge.code} tone="success" title={`Badge unlocked: ${badge.name}`}>{badge.description}</Notice>
      ))}

      <div className="grid gap-5 @min-[59rem]/arena:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] @min-[59rem]/arena:gap-6">
        <div className="flex min-w-0 flex-col gap-4 sm:gap-5">
          <section aria-labelledby="arena-readiness-title" className="arena-hero @container/readiness space-y-4 rounded-2xl border p-4 sm:space-y-5 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id="arena-readiness-title" className="flex items-center gap-2 text-base font-bold tracking-tight sm:text-lg">
                  <ChartNoAxesColumn className="size-5 shrink-0" aria-hidden="true" />Daily Readiness Score
                </h2>
                <p className="mt-2 text-5xl font-bold leading-none tracking-tight tabular-nums sm:text-6xl">
                  {readiness.total}<span className="text-2xl font-semibold sm:text-3xl">/100</span>
                </p>
                <p className="mt-1 text-sm font-semibold sm:text-base">{readiness.band}</p>
              </div>
              <div className="arena-panel shrink-0 rounded-xl border px-3 py-2 text-center sm:px-4">
                <p className="text-xs font-semibold text-muted-foreground">Total XP</p>
                <p className="text-xl font-bold tabular-nums sm:text-2xl">{state.totalXp.toLocaleString()}</p>
                {recentXpTotal > 0 && <p className="text-xs font-medium text-success">+{recentXpTotal.toLocaleString()} today</p>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5 @min-[29rem]/readiness:grid-cols-4">
              {parts.map(part => (
                <div key={part.label} className="arena-panel min-w-0 rounded-xl border p-2.5 sm:p-3">
                  <div className="flex flex-wrap items-center justify-between gap-x-1 text-xs font-semibold">
                    <span>{part.label}</span><span className="text-muted-foreground">{Math.round(part.weight * 100)}%</span>
                  </div>
                  <p className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{part.score}</p>
                  {!part.hasData && part.unlockHint && <p className="mt-1 text-xs leading-snug text-muted-foreground">{part.unlockHint}</p>}
                </div>
              ))}
            </div>
            <Link href={practiceHref} className={buttonVariants({ size: "lg", className: "arena-cta w-full rounded-xl text-base font-semibold shadow-none" })}>
              <Play className="size-4 fill-current" aria-hidden="true" />{practiceLabel}
            </Link>
            {state.welcomeCompletedAt && resumePractice && (
              <p className="text-xs">
                {resumePractice.subjectName}{resumePractice.topicName ? ` · ${resumePractice.topicName}` : ""} · {resumePractice.answeredCount}/{resumePractice.assignedCount} answered
              </p>
            )}
          </section>

          <section aria-labelledby="arena-quests-title" className="arena-panel flex flex-1 flex-col gap-3 rounded-2xl border p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="arena-quests-title" className="text-lg font-bold tracking-tight sm:text-xl">Daily Run Quests</h2>
              <span className="text-xs font-medium text-muted-foreground tabular-nums">{completedQuests}/{quests.length} completed</span>
            </div>
            <div className="grid flex-1 gap-2.5">
              {quests.map(quest => (
                <div key={quest.label} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-xl border border-(--arena-line) px-3 py-2.5 sm:px-3.5", quest.done && "border-success/30 bg-success-surface")}>
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-semibold leading-snug">
                      {quest.done && <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden="true" />}{quest.label}
                    </p>
                    <div role="progressbar" aria-label={quest.label} aria-valuemin={0} aria-valuemax={quest.target} aria-valuenow={quest.current} className="arena-progress mt-2 h-2 overflow-hidden rounded-full">
                      <div className="h-full rounded-full bg-brand-green transition-[width] motion-reduce:transition-none" style={{ width: `${quest.current / quest.target * 100}%` }} />
                    </div>
                  </div>
                  <div className="text-right text-xs tabular-nums">
                    <p className="font-bold">+{quest.xp} XP</p>
                    <p className="mt-0.5 text-muted-foreground">{quest.current}/{quest.target}</p>
                  </div>
                </div>
              ))}
            </div>
            <p className={cn("text-xs font-medium", completedQuests === quests.length ? "text-success" : "text-muted-foreground")}>
              {completedQuests === quests.length ? "All quests complete · " : "Complete all quests for "}+{ARENA_CONFIG.dailyRun.allThreeBonusXp} bonus XP
            </p>
          </section>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          <StudyCircle />

          <section aria-label="Spark companion" className="arena-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3">
            <SparkCompanion name={state.sparkName} color={state.sparkColor} resting={!daily.streakCounted} size={30} className="min-w-0 flex-1" />
            <Link href="#arena-settings" className={buttonVariants({ variant: "outline", size: "sm", className: "h-9 rounded-lg shadow-none" })}>
              <Settings className="size-3.5" aria-hidden="true" />Customize
            </Link>
          </section>

          <section aria-labelledby="arena-streak-title" className="arena-panel rounded-2xl border px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="arena-icon flex size-10 shrink-0 items-center justify-center rounded-full">
                <Flame className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <h2 id="arena-streak-title" className="text-base font-bold tracking-tight">{state.currentStreak}-day streak</h2>
                <p className="text-xs text-muted-foreground">Best: {state.bestStreak} {state.bestStreak === 1 ? "day" : "days"} · {ARENA_CONFIG.streaks.minQuestionsPerDay} questions to count a day</p>
              </div>
              <span className="arena-progress shrink-0 rounded-lg border border-(--arena-line) px-2 py-1 text-xs font-semibold tabular-nums">{Math.min(state.currentStreak, streakGoal)}/{streakGoal} days</span>
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 pl-[3.25rem] text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><Shield className="size-3.5" aria-hidden="true" />{state.shields}/{ARENA_CONFIG.streaks.maxShields} shields</span>
              {state.restDayOfWeek ? <span>Rest day: {WEEKDAY_LABELS[state.restDayOfWeek]}</span> : null}
            </p>
          </section>

          <ArenaSettings state={state} onSaved={async () => { await query.refetch(); }} />

          <section aria-label="Topic insights" className="grid flex-1 gap-2.5 sm:grid-cols-2">
            {[
              { label: "Strongest topic", item: topics?.strongest, empty: "Practice to discover your strongest topic." },
              { label: "Next focus", item: topics?.weakest, empty: "Practice to find your next focus." },
            ].map(({ label, item, empty }) => (
              <div key={label} className="arena-panel flex min-w-0 items-start gap-2.5 rounded-2xl border p-3">
                <span className="arena-icon flex size-8 shrink-0 items-center justify-center rounded-full"><Target className="size-4" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <h2 className="text-xs font-semibold">{label}</h2>
                  {item ? (
                    <>
                      <p className="mt-1 wrap-anywhere text-sm font-bold leading-snug">{item.name}</p>
                      <p className="mt-1 wrap-anywhere text-xs leading-snug text-muted-foreground">{item.subject} · {item.accuracy}% across {item.total} questions</p>
                    </>
                  ) : <p className="mt-1 text-xs text-muted-foreground">{empty}</p>}
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>

      <section aria-labelledby="arena-badges-title" className="arena-panel space-y-3 rounded-2xl border p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="arena-badges-title" className="text-lg font-bold tracking-tight sm:text-xl">Badges</h2>
          <span className="text-xs font-medium text-muted-foreground tabular-nums">{badges.filter(badge => badge.earned).length}/{badges.length} earned</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 @min-[65rem]/arena:grid-cols-8">
          {badges.map(badge => {
            const hiddenSecret = badge.secret && !badge.earned;
            return (
              <div key={badge.code} className={cn("min-w-0 rounded-xl border p-2.5 text-center", badge.earned ? "arena-hero" : "border-(--arena-line)")}>
                <div className="flex h-12 items-center justify-center">
                  <ArenaBadgeArt code={badge.code} unlocked={badge.earned} size={badge.earned ? 48 : 36} />
                </div>
                <p className="mt-2 text-xs font-bold leading-snug">{hiddenSecret ? "Secret Badge" : badge.name}</p>
                <p className="mt-1 text-xs leading-snug text-muted-foreground">{hiddenSecret ? "Keep improving to reveal." : badge.description}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function StudyCircle() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const term = search.trim();
  const isEmail = term.includes("@");
  const friends = useQuery({
    queryKey: ["arena-friends"],
    queryFn: async () => {
      const response = await fetch("/api/v1/arena/friends", { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error("Friends unavailable");
      return response.json() as Promise<{ data: {
        friends: Array<{ connectionId: string; name: string; totalXp: number; currentStreak: number }>;
        incoming: Array<{ connectionId: string; name: string }>;
      } }>;
    },
  });
  const directory = useQuery({
    queryKey: ["arena-friend-directory", term],
    enabled: term.length >= 2 && !isEmail,
    queryFn: () => apiRequest<{ people: Array<{ id: string; name: string }> }>(`/api/v1/arena/friends?q=${encodeURIComponent(term)}`),
  });

  async function mutate(body: Record<string, string>) {
    setMessage("");
    setSending(true);
    try {
      const result = await apiRequest<{ message: string }>("/api/v1/arena/friends", body);
      setMessage(result.message);
      setSearch("");
      await queryClient.invalidateQueries({ queryKey: ["arena-friends"] });
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : "Could not update your Study Circle. Try again.");
    } finally {
      setSending(false);
    }
  }

  return <section className="arena-panel @container/circle rounded-2xl border px-4 py-3.5" aria-labelledby="study-circle-title">
    <div className="flex items-start gap-3">
      <span className="arena-icon flex size-10 shrink-0 items-center justify-center rounded-full"><Users className="size-5" aria-hidden="true" /></span>
      <div className="min-w-0">
        <h2 id="study-circle-title" className="text-lg font-bold tracking-tight">Study Circle</h2>
        <p className="text-sm leading-snug text-muted-foreground">Add friends and help each other keep learning.</p>
      </div>
    </div>
    <form className="mt-3 grid gap-2 @min-[19rem]/circle:grid-cols-[minmax(0,1fr)_auto]" onSubmit={event => {
      event.preventDefault();
      if (isEmail && !sending) void mutate({ action: "request", email: term });
    }}>
      <Input className="h-10 rounded-lg border-(--arena-line) bg-background" value={search} onChange={event => setSearch(event.target.value)}
        autoComplete="off" placeholder="Search by name or email" aria-label="Search a friend" />
      <Button type="submit" className="arena-cta h-10 rounded-lg shadow-none" disabled={!isEmail || sending}>Add friend</Button>
    </form>
    {directory.data?.people.length ? (
      <ul className="mt-2 space-y-1 rounded-lg border border-(--arena-line) p-1.5">
        {directory.data.people.map(person => <li key={person.id} className="flex items-center gap-2 px-1.5 text-sm">
          <span className="min-w-0 flex-1 truncate">{person.name}</span>
          <Button type="button" variant="outline" size="sm" disabled={sending} aria-label={`Add ${person.name}`} onClick={() => void mutate({ action: "request", targetId: person.id })}>Add</Button>
        </li>)}
      </ul>
    ) : term.length >= 2 && !isEmail && directory.isSuccess ? <p className="mt-2 text-xs text-muted-foreground">No students found.</p> : null}
    {friends.data?.data.incoming.length ? (
      <div className="mt-3 space-y-2">
        <p className="text-xs font-semibold text-muted-foreground">Friend requests</p>
        {friends.data.data.incoming.map(request => <div key={request.connectionId} className="flex items-center justify-between gap-2 rounded-lg border border-(--arena-line) px-2.5 py-1.5 text-sm">
          <span>{request.name}</span>
          <Button type="button" variant="outline" size="sm" disabled={sending} onClick={() => void mutate({ action: "accept", connectionId: request.connectionId })}>Accept</Button>
        </div>)}
      </div>
    ) : null}
    {friends.data?.data.friends.length ? <ul className="mt-3 grid gap-2 @min-[19rem]/circle:grid-cols-2">
      {friends.data.data.friends.map(friend => <li key={friend.connectionId} className="min-w-0 rounded-lg border border-(--arena-line) p-2.5">
        <p className="wrap-anywhere text-sm font-semibold">{friend.name}</p>
        <p className="mt-1 text-xs text-muted-foreground">{friend.totalXp.toLocaleString()} XP · {friend.currentStreak}-day streak</p>
      </li>)}
    </ul> : null}
    {message && <p className="mt-2 text-sm text-muted-foreground" role="status">{message}</p>}
  </section>;
}
