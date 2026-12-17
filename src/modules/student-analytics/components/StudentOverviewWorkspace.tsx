"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Activity, ArrowRight, BookOpen, Clock3, Target } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { LoadingState } from "@/components/feedback/loading-state";
import { buttonVariants } from "@/components/ui/button";
import { StreakCard } from "./StreakCard";
import type { StudentHistoryItemDTO, StudentHistoryPageDTO, StudentStreakDTO } from "../contracts";

function accuracy(item: StudentHistoryItemDTO) {
  const answered = item.correctCount + item.incorrectCount;
  return answered > 0 ? Math.round((item.correctCount / answered) * 100) : null;
}

function duration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return minutes ? `${minutes}m ${remainingSeconds}s` : `${remainingSeconds}s`;
}

function SummaryCard({ icon: Icon, label, value, detail }: { icon: typeof Activity; label: string; value: string; detail: string }) {
  return <article className="flex min-h-28 items-center justify-center gap-4 rounded-surface border bg-card p-5 text-center shadow-subtle sm:justify-start sm:text-left">
    <span className="flex size-12 shrink-0 items-center justify-center rounded-surface bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
    <div className="min-w-0"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{detail}</p></div>
  </article>;
}

export function StudentOverviewWorkspace({ userId, name }: { userId: string; name: string | null }) {
  const query = useQuery({
    queryKey: ["student-overview", userId, "recent-practice"],
    queryFn: () => apiRequest<StudentHistoryPageDTO>("/api/v1/student/history?page=1&limit=5"),
  });
  const streakQuery = useQuery({
    queryKey: ["student-overview", userId, "streak"],
    queryFn: () => apiRequest<StudentStreakDTO>("/api/v1/student/streak"),
  });

  if (query.isPending) return <LoadingState label="Loading your learning overview" />;
  if (query.isError || !query.data) return <ErrorState title="Your overview could not load" description="Your practice history is still saved. Try loading it again." onRetry={() => void query.refetch()} />;

  const recent = query.data.items;
  const answered = recent.reduce((sum, item) => sum + item.correctCount + item.incorrectCount, 0);
  const correct = recent.reduce((sum, item) => sum + item.correctCount, 0);
  const recentAccuracy = answered > 0 ? `${Math.round((correct / answered) * 100)}%` : "—";
  const firstName = name?.trim().split(/\s+/)[0];

  return <div className="mx-auto w-full max-w-5xl space-y-7">
    <PageHeader
      title={firstName ? `Welcome back, ${firstName}` : "Your learning overview"}
      description="See how your recent practice is going and pick up where you left off."
      actions={<Link href="/subjects" className={buttonVariants({ variant: "outline" })}>Browse subjects <ArrowRight aria-hidden="true" /></Link>}
    />

    <StreakCard data={streakQuery.data} isLoading={streakQuery.isPending} isError={streakQuery.isError} onRetry={() => void streakQuery.refetch()} />

    <section aria-label="Recent practice summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <SummaryCard icon={Activity} label="Practice sessions" value={query.data.total.toLocaleString()} detail="Completed or finalized" />
      <SummaryCard icon={BookOpen} label="Questions answered" value={answered.toLocaleString()} detail="Across your latest 5 sessions" />
      <SummaryCard icon={Target} label="Recent accuracy" value={recentAccuracy} detail="Correct answers out of answered questions" />
    </section>

    <section aria-labelledby="recent-practice-title" className="space-y-4">
      <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:items-end sm:justify-between sm:text-left">
        <div><h2 id="recent-practice-title" className="text-page font-semibold tracking-tight">Recent practice</h2><p className="mt-1 text-sm text-muted-foreground">Your latest sessions with their scores and review links.</p></div>
        {query.data.total > 0 && <Link href="/history" className={buttonVariants({ variant: "ghost", size: "sm" })}>View history <ArrowRight aria-hidden="true" /></Link>}
      </div>

      {!recent.length ? <EmptyState title="Your first practice session starts here" description="Choose a subject and complete a practice set. Your score and review will appear here." action={<Link href="/subjects" className={buttonVariants({ variant: "default" })}>Browse subjects</Link>} /> :
        <div className="overflow-hidden rounded-surface border bg-card shadow-subtle">
          {recent.map((item) => {
            const scoreAccuracy = accuracy(item);
            return <Link key={item.attemptId} href={`/practice/${item.attemptId}`} className="group flex flex-wrap items-center justify-center gap-4 border-b p-4 text-center last:border-b-0 hover:bg-primary/[0.035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:justify-between sm:px-5 sm:text-left">
              <div className="flex min-w-0 items-center justify-center gap-3 sm:justify-start">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-surface bg-primary/10 text-primary"><BookOpen className="size-5" aria-hidden="true" /></span>
                <div className="min-w-0"><p className="truncate font-semibold transition-colors group-hover:text-primary">{item.subjectName}</p><p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground"><span>{new Date(item.finalizedAt).toLocaleString()}</span><span aria-hidden="true">·</span><span className="inline-flex items-center gap-1"><Clock3 className="size-3.5" aria-hidden="true" />{duration(item.durationSeconds)}</span></p></div>
              </div>
              <div className="flex items-center justify-center gap-3 sm:justify-end">
                <div className="text-center sm:text-right"><p className="font-semibold tabular-nums">{item.correctCount} / {item.assignedCount}</p><p className="text-xs text-muted-foreground">{scoreAccuracy === null ? "No answers scored" : `${scoreAccuracy}% accuracy`}</p></div>
                <StatusBadge tone={item.status === "SUBMITTED" ? "success" : "neutral"}>{item.status.replaceAll("_", " ")}</StatusBadge>
                <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
              </div>
            </Link>;
          })}
        </div>
      }
    </section>
  </div>;
}
