"use client";

import Link from "next/link";
import { Flame, Check } from "lucide-react";
import { ErrorState } from "@/components/feedback/states";
import { Skeleton } from "@/components/ui/skeleton";
import { buttonVariants } from "@/components/ui/button";
import type { StudentStreakDTO } from "../contracts";

export function StreakCard({ data, isLoading, isError, onRetry }: {
  data?: StudentStreakDTO;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  if (isLoading) return <section aria-label="Practice streak" aria-busy="true" className="rounded-surface border bg-card p-5 sm:p-6"><Skeleton className="h-5 w-40" /><Skeleton className="mt-4 h-16 w-full" /></section>;
  if (isError || !data) return <ErrorState title="Practice streak unavailable" description="Your practice history is still saved. Try loading your streak again." onRetry={onRetry} className="bg-card" />;

  const message = data.todayQualified
    ? `You've answered ${data.qualifyingQuestionsToday} questions in practice today. Nice work.`
    : data.currentStreak > 0
      ? "Answer at least 5 questions in a practice session today to keep your streak going."
      : "Answer at least 5 questions in a practice session to start a streak.";

  return <section aria-labelledby="practice-streak-title" className="rounded-surface border bg-card p-5 text-center shadow-subtle sm:p-6 sm:text-left">
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-surface bg-primary/10 text-primary"><Flame className="size-6" aria-hidden="true" /></span>
        <div><h2 id="practice-streak-title" className="font-semibold">Practice streak</h2><p className="mt-0.5 text-sm text-muted-foreground">{message}</p></div>
      </div>
      <div className="flex justify-center gap-5 sm:justify-end">
        <p className="text-center sm:text-right"><span className="block text-2xl font-semibold tabular-nums">{data.currentStreak}</span><span className="text-xs text-muted-foreground">Current days</span></p>
        <p className="text-center sm:text-right"><span className="block text-2xl font-semibold tabular-nums">{data.bestStreak}</span><span className="text-xs text-muted-foreground">Best days</span></p>
      </div>
    </div>
    <div className="mt-5 grid grid-cols-7 gap-2 border-t pt-4" role="group" aria-label="Practice activity this week">
      {data.week.map(day => <div key={day.date} role="group" className="flex min-w-0 flex-col items-center gap-1.5" aria-label={`${day.weekday}, ${day.date}${day.isToday ? ", today" : ""}: ${day.earned ? "practice counted" : "no practice counted"}`}>
        <span className="text-xs text-muted-foreground">{day.weekday}</span>
        <span className={`flex size-8 items-center justify-center rounded-full border text-xs ${day.earned ? "border-primary bg-primary text-primary-foreground" : "border-border bg-muted/40 text-muted-foreground"} ${day.isToday ? "ring-2 ring-ring ring-offset-2 ring-offset-card" : ""}`} aria-hidden="true">
          {day.earned ? <Check className="size-4" /> : day.date.slice(-2)}
        </span>
        {day.isToday && <span className="text-[10px] font-medium text-muted-foreground">Today</span>}
      </div>)}
    </div>
    {!data.todayQualified && <div className="mt-4 flex justify-center sm:justify-start"><Link href="/subjects" className={buttonVariants({ variant: "outline", size: "sm" })}>Practice now</Link></div>}
  </section>;
}
