"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowRight, Brain, CalendarDays, Check, CircleHelp, Flame, Layers3, MessageCircle, Play, RefreshCw, Target, Timer } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { ErrorState, EmptyState } from "@/components/feedback/states";
import { LoadingState } from "@/components/feedback/loading-state";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { RequestEmailForm } from "@/modules/auth/components/auth-forms";
import { ProgressiveProfilePrompt } from "@/modules/auth/components/progressive-profile-prompt";
import type { StudentAnalyticsDTO, StudentHistoryItemDTO, StudentHistoryPageDTO, StudentStreakDTO } from "../contracts";

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return minutes ? `${minutes}m ${remainingSeconds}s` : `${remainingSeconds}s`;
}

function score(item: StudentHistoryItemDTO) {
  const answered = item.correctCount + item.incorrectCount;
  return answered ? `${Math.round((item.correctCount / answered) * 100)}%` : "—";
}

function SummaryCard({ icon: Icon, label, value, detail, tone = "bg-muted text-foreground" }: { icon: typeof Activity; label: string; value: string; detail: string; tone?: string }) {
  return <article className="flex min-w-0 items-center gap-3 rounded-2xl border border-border bg-card px-3 py-4 shadow-subtle sm:gap-4 sm:px-5 sm:py-5">
    <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl border border-foreground/10 sm:size-13 dark:border-border", tone)}><Icon className="size-5 sm:size-6" aria-hidden="true" /></span>
    <div className="min-w-0"><p className="truncate text-xs text-muted-foreground sm:text-sm">{label}</p><p className="mt-0.5 text-xl font-bold tabular-nums tracking-tight sm:text-3xl">{value}</p><p className="mt-0.5 hidden truncate text-xs text-muted-foreground sm:block">{detail}</p></div>
  </article>;
}

function QuickPractice({ name }: { name: string | null }) {
  const firstName = name?.trim().split(/\s+/)[0];
  return <section className="relative isolate overflow-hidden rounded-2xl border border-foreground/20 bg-brand-lime/55 p-5 shadow-feature sm:flex sm:min-h-[230px] sm:items-center sm:p-7 lg:p-8 dark:border-border dark:bg-card" aria-labelledby="quick-practice-title">
    <div aria-hidden="true" className="pointer-events-none absolute -right-6 -bottom-10 hidden sm:flex items-center justify-center">
      <div className="h-44 w-36 -rotate-6 rounded-2xl border border-foreground/20 bg-card/85 shadow-subtle dark:border-border dark:bg-muted/80" />
      <div className="-ml-28 h-48 w-36 rotate-6 rounded-2xl border border-foreground/20 bg-brand-lavender/80 p-4 shadow-subtle dark:border-border dark:bg-secondary/80">
        <p className="font-display-italic text-5xl leading-none text-foreground/80">?</p>
        <p className="mt-8 text-sm font-bold leading-tight text-foreground">Think.<br />Try.<br />Learn.</p>
      </div>
    </div>
    <div className="relative z-20 max-w-md">
      <div className="mb-4 flex items-center justify-between gap-3 sm:hidden"><p className="text-sm font-medium text-foreground/80">{firstName ? `Welcome back, ${firstName}` : "Welcome back"}</p><span className="flex items-center gap-1.5 text-xs text-foreground/75"><CalendarDays className="size-4" aria-hidden="true" />{new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Karachi" }).format(new Date())}</span></div>
      <p className="mb-2 hidden items-center gap-1.5 text-xs font-semibold tracking-wide text-brand-green sm:inline-flex"><span aria-hidden="true">✦</span>Ready when you are</p>
      <h2 id="quick-practice-title" className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl lg:text-4xl">Quick <span className="font-display-italic font-normal text-brand-green">practice</span></h2>
      <p className="mt-1.5 text-sm text-foreground/80 sm:text-base dark:text-muted-foreground">10 mixed questions from your subjects.</p>
      <div className="mt-5 flex flex-wrap gap-2.5 sm:mt-7">
        <Link href="/subjects" className={buttonVariants({ variant: "default", size: "lg", className: "rounded-xl" })}><Play className="size-4 fill-current" aria-hidden="true" />Start practice</Link>
        <Link href="/subjects" className={buttonVariants({ variant: "outline", size: "lg", className: "rounded-xl border-foreground/20 bg-card dark:border-border" })}>Browse subjects</Link>
      </div>
    </div>
  </section>;
}

function StreakPanel({ data, isLoading, isError, onRetry }: { data?: StudentStreakDTO; isLoading: boolean; isError: boolean; onRetry: () => void }) {
  if (isError) return <ErrorState title="Streak unavailable" description="Your activity is saved. Try again." onRetry={onRetry} className="h-full bg-card" />;
  const week = data?.week ?? [];
  const goal = 5;
  const progress = Math.min(data?.qualifyingQuestionsToday ?? 0, goal);
  return <section className="h-full rounded-2xl border border-border bg-card p-5 shadow-subtle sm:p-6" aria-labelledby="streak-title" aria-busy={isLoading}>
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-foreground/10 bg-brand-mint/55 text-foreground dark:border-border dark:bg-secondary"><Flame className="size-5 text-brand-green" aria-hidden="true" /></span><div><h2 id="streak-title" className="font-bold tracking-tight">{isLoading ? "Practice streak" : `${data?.currentStreak ?? 0} day streak`}</h2><p className="text-xs text-muted-foreground">Practice consistently to keep it going</p></div></div>
      <p className="shrink-0 text-right text-xs text-muted-foreground">Best: <span className="font-semibold text-foreground">{isLoading ? "—" : `${data?.bestStreak ?? 0} days`}</span></p>
    </div>
    <div className="mt-5 grid grid-cols-7 gap-1 sm:gap-2" role="group" aria-label="Practice activity this week">
      {week.map(day => <div key={day.date} className="flex min-w-0 flex-col items-center gap-1.5" aria-label={`${day.weekday}, ${day.date}${day.isToday ? ", today" : ""}: ${day.earned ? "practice counted" : "no practice counted"}`}>
        <span className="text-[10px] font-medium text-muted-foreground sm:text-xs">{day.weekday}</span><span className={cn("flex size-8 items-center justify-center rounded-full border text-[11px] font-semibold sm:size-9", day.earned ? "border-foreground/20 bg-secondary text-secondary-foreground dark:border-primary/40 dark:bg-primary dark:text-primary-foreground" : "border-border bg-background text-muted-foreground", day.isToday && "ring-2 ring-ring ring-offset-2 ring-offset-card")}>{day.earned ? <Check className="size-4" aria-hidden="true" /> : day.date.slice(-2)}</span>
      </div>)}
      {isLoading && Array.from({ length: 7 }, (_, i) => <span key={i} className="mx-auto size-8 animate-pulse rounded-full bg-muted sm:size-9" />)}
    </div>
    <div className="mt-5 border-t border-border pt-4"><div className="flex items-center justify-between text-sm"><span className="font-semibold">Daily goal</span><span className="tabular-nums text-muted-foreground">{isLoading ? "—" : `${progress} / ${goal} questions`}</span></div><div className="mt-2 h-2.5 overflow-hidden rounded-full border border-border/70 bg-muted"><div className="h-full rounded-full bg-brand-green transition-[width]" style={{ width: `${(progress / goal) * 100}%` }} /></div></div>
  </section>;
}

export function StudentOverviewWorkspace({ userId, name, email, emailVerified, emailAvailable }: { userId: string; name: string | null; email: string; emailVerified: boolean; emailAvailable: boolean }) {
  const historyQuery = useQuery({ queryKey: ["student-overview", userId, "recent-practice"], queryFn: () => apiRequest<StudentHistoryPageDTO>("/api/v1/student/history?page=1&limit=5") });
  const streakQuery = useQuery({ queryKey: ["student-overview", userId, "streak"], queryFn: () => apiRequest<StudentStreakDTO>("/api/v1/student/streak") });
  const analyticsQuery = useQuery({ queryKey: ["student-analytics", userId], queryFn: () => apiRequest<StudentAnalyticsDTO>("/api/v1/student/analytics") });

  if (historyQuery.isPending) return <LoadingState label="Loading your learning overview" />;
  if (historyQuery.isError || !historyQuery.data) return <ErrorState title="Your overview could not load" description="Your practice history is still saved. Try loading it again." onRetry={() => void historyQuery.refetch()} />;

  const recent = historyQuery.data.items;
  const analytics = analyticsQuery.data;
  const totalPracticeTime = recent.reduce((sum, item) => sum + item.durationSeconds, 0);
  const firstName = name?.trim().split(/\s+/)[0];
  const currentDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" }).format(new Date());
  const subjects = analytics?.bySubject ?? [];

  return <div className="mx-auto w-full max-w-6xl space-y-5 sm:space-y-7">
    <ProgressiveProfilePrompt />
    {!emailVerified && <section aria-labelledby="verify-email-title" className="flex min-w-0 flex-col gap-3 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:flex-row sm:items-center sm:gap-6 sm:p-4">
      <div className="min-w-0 flex-1"><h2 id="verify-email-title" className="text-sm font-semibold sm:text-base">Verify your email when you’re ready</h2><p className="mt-1 text-xs text-muted-foreground sm:hidden">Check your inbox and click the verification link.</p><p className="mt-1 hidden text-sm text-muted-foreground sm:block">You can use your account now. Verification helps confirm we have the right address for account messages.</p><p className="mt-1 break-all text-xs font-medium sm:text-sm">{email}</p></div>
      <div className="w-full min-w-0 sm:w-80 sm:shrink-0">{emailAvailable ? <RequestEmailForm purpose="resend-verification" enabled initialEmail={email} /> : <p className="text-sm text-muted-foreground">Verification emails are temporarily unavailable. You can request one again later.</p>}</div>
    </section>}
    <div className="hidden items-end justify-between gap-4 sm:flex"><div><h1 className="text-3xl font-semibold tracking-tight lg:text-4xl">{firstName ? `Welcome back, ${firstName}` : "Welcome back"}</h1><p className="mt-1 text-sm text-muted-foreground">Your study progress at a glance.</p></div><span className="flex items-center gap-2 text-sm text-muted-foreground"><CalendarDays className="size-5" aria-hidden="true" />{currentDate}</span></div>

    <div className="grid gap-4 lg:grid-cols-5"><div className="lg:col-span-3"><QuickPractice name={name} /></div><div className="lg:col-span-2"><StreakPanel data={streakQuery.data} isLoading={streakQuery.isPending} isError={streakQuery.isError} onRetry={() => void streakQuery.refetch()} /></div></div>

    <Link href="/chat" onClick={() => sessionStorage.setItem("nsct-ai-start-new", "1")} className="flex items-center gap-3 rounded-2xl border border-foreground/15 bg-brand-lavender/35 p-4 shadow-subtle transition-colors hover:bg-brand-lavender/50 dark:border-border dark:bg-card dark:hover:bg-muted"><span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-foreground/10 bg-card text-foreground dark:border-border dark:bg-brand-lavender/20 dark:text-brand-lavender"><MessageCircle className="size-5" aria-hidden="true" /></span><span className="min-w-0 flex-1"><span className="block font-semibold text-foreground">Meet your study chatbot</span><span className="block text-sm text-foreground/75 dark:text-muted-foreground">Ask a question, explore a topic, or work through a concept step by step.</span></span><ArrowRight className="size-4 shrink-0 text-foreground/70 dark:text-muted-foreground" aria-hidden="true" /></Link>

    <section aria-label="Practice summary" className="grid grid-cols-2 gap-2.5 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
      <SummaryCard icon={Layers3} label="Sessions" value={analyticsQuery.isPending ? "—" : (analytics?.totalAttempts ?? historyQuery.data.total).toLocaleString()} detail="Completed practice sessions" tone="bg-brand-lime/55 text-foreground dark:bg-secondary dark:text-secondary-foreground" />
      <SummaryCard icon={CircleHelp} label="Questions" value={analyticsQuery.isPending ? "—" : (analytics?.totalAssigned ?? 0).toLocaleString()} detail="Across all practice sessions" tone="bg-brand-lavender/45 text-foreground dark:bg-info-surface dark:text-info" />
      <SummaryCard icon={Target} label="Accuracy" value={analyticsQuery.isPending ? "—" : analytics?.overallAccuracyPercent != null ? `${analytics.overallAccuracyPercent}%` : "—"} detail="Correct answers overall" tone="bg-brand-mint/55 text-foreground dark:bg-success-surface dark:text-success" />
      <SummaryCard icon={Timer} label="Practice time" value={duration(totalPracticeTime)} detail="Across your latest 5 sessions" tone="bg-brand-peach/45 text-foreground dark:bg-warning-surface dark:text-warning" />
    </section>

    <div className="grid items-start gap-5 lg:grid-cols-5">
      <section aria-labelledby="recent-practice-title" className="min-w-0 space-y-3 lg:col-span-3">
        <div className="flex items-center justify-between gap-3"><div><h2 id="recent-practice-title" className="text-xl font-semibold tracking-tight sm:text-2xl">Recent practice</h2><p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">Your latest sessions and results.</p></div>{historyQuery.data.total > 0 && <Link href="/history" className={buttonVariants({ variant: "ghost", size: "sm" })}>View history <ArrowRight className="size-4" aria-hidden="true" /></Link>}</div>
        {!recent.length ? <EmptyState title="Your first practice session starts here" description="Choose a subject and complete a practice set. Your score and review will appear here." action={<Link href="/subjects" className={buttonVariants({ variant: "default" })}>Browse subjects</Link>} /> : <div className="overflow-hidden rounded-2xl border border-border/80 bg-card shadow-subtle">
          <div className="hidden grid-cols-[minmax(0,1fr)_5rem_5rem_5rem] gap-3 bg-muted/65 px-4 py-2 text-xs font-medium text-muted-foreground sm:grid"><span>Subject</span><span>Score</span><span>Time</span><span className="text-right">Review</span></div>
          {recent.map(item => <Link key={item.attemptId} href={`/practice/${item.attemptId}`} className="group flex min-w-0 items-center justify-between gap-3 border-b border-border/70 px-3 py-3 last:border-b-0 hover:bg-muted/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:grid sm:grid-cols-[minmax(0,1fr)_5rem_5rem_5rem] sm:gap-3 sm:px-4">
            <span className="flex min-w-0 items-center gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted"><Brain className="size-5" aria-hidden="true" /></span><span className="min-w-0"><span className="block truncate text-sm font-medium group-hover:text-primary">{item.subjectName}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground sm:hidden">{score(item)} · {duration(item.durationSeconds)}</span></span></span>
            <span className="hidden text-sm tabular-nums sm:block">{item.correctCount}/{item.assignedCount}</span><span className="hidden text-sm text-muted-foreground sm:block">{duration(item.durationSeconds)}</span><span className="flex shrink-0 items-center gap-1 text-sm font-medium sm:justify-end">{score(item)}<ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></span>
          </Link>)}
        </div>}
      </section>

      <section aria-labelledby="subject-accuracy-title" className="min-w-0 space-y-3 lg:col-span-2">
        <div><h2 id="subject-accuracy-title" className="text-xl font-semibold tracking-tight sm:text-2xl">Subject accuracy</h2><p className="mt-0.5 hidden text-sm text-muted-foreground sm:block">See where you can focus next.</p></div>
        <div className="rounded-2xl border border-border/80 bg-card p-4 shadow-subtle sm:p-5">
          {analyticsQuery.isError ? <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground"><span>Subject progress unavailable</span><button className="inline-flex items-center gap-1 font-medium text-foreground" onClick={() => void analyticsQuery.refetch()}><RefreshCw className="size-3.5" aria-hidden="true" />Retry</button></div> : analyticsQuery.isPending ? <div className="space-y-4" aria-label="Loading subject accuracy">{[0, 1].map(i => <div key={i} className="h-12 animate-pulse rounded-lg bg-muted" />)}</div> : !subjects.length ? <p className="py-4 text-sm text-muted-foreground">Complete a practice set to see your subject accuracy.</p> : <div className="divide-y divide-border/70">{subjects.slice(0, 4).map(subject => <div key={subject.subjectId} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"><span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted"><Brain className="size-4 text-brand-green" aria-hidden="true" /></span><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{subject.subjectName}</span><span className="text-sm font-semibold tabular-nums">{subject.accuracyPercent === null ? "—" : `${subject.accuracyPercent}%`}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full border border-border/60 bg-muted"><div className="h-full rounded-full bg-brand-green" style={{ width: `${subject.accuracyPercent ?? 0}%` }} /></div></div></div>)}</div>}
          {subjects.length > 0 && <Link href="/performance" className="mt-4 flex items-center justify-between rounded-xl bg-muted/70 px-3 py-3 text-sm font-medium hover:bg-muted">View performance <ArrowRight className="size-4" aria-hidden="true" /></Link>}
        </div>
      </section>
    </div>
  </div>;
}
