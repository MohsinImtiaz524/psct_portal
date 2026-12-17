"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState, EmptyState } from "@/components/feedback/states";
import { buttonVariants } from "@/components/ui/button";
import type { StudentAnalyticsDTO } from "../contracts";

export function PerformanceWorkspace({ userId }: { userId: string }) {
  const query = useQuery({
    queryKey: ["student-analytics", userId],
    queryFn: () => apiRequest<StudentAnalyticsDTO>("/api/v1/student/analytics"),
  });

  if (query.isPending) return <LoadingState label="Loading performance analytics" />;
  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="Analytics unavailable"
        description="Retry loading your performance summary."
        onRetry={() => void query.refetch()}
      />
    );
  }

  const data = query.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Performance"
        description="Practice accuracy and question coverage across your subjects."
        hideTitleOnMobile
      />

      {data.totalAttempts === 0 ? (
        <EmptyState
          title="No practice data yet"
          description="Complete a practice set to see your accuracy and subject breakdown."
          action={
            <Link className={buttonVariants({ variant: "default" })} href="/subjects">
              Start Practicing
            </Link>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Completed Sets</p>
              <p className="mt-1 text-2xl font-semibold">{data.totalAttempts}</p>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Answered Accuracy</p>
              <p className="mt-1 text-2xl font-semibold">
                {data.overallAccuracyPercent !== null ? `${data.overallAccuracyPercent}%` : "N/A"}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Correct / Incorrect</p>
              <p className="mt-1 text-2xl font-semibold">
                {data.totalCorrect} / {data.totalIncorrect}
              </p>
            </div>
            <div className="rounded-xl border bg-card p-4">
              <p className="text-xs text-muted-foreground">Skipped</p>
              <p className="mt-1 text-2xl font-semibold">{data.totalSkipped}</p>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-semibold">By Subject</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {data.bySubject.map((sub) => (
                <div key={sub.subjectId} className="rounded-xl border bg-card p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-medium">{sub.subjectName}</p>
                    <span className="text-sm font-semibold">
                      {sub.accuracyPercent !== null ? `${sub.accuracyPercent}%` : "N/A"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {sub.attemptsCount} sets · {sub.correctCount} correct · {sub.incorrectCount} incorrect · {sub.skippedCount} skipped
                  </p>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
