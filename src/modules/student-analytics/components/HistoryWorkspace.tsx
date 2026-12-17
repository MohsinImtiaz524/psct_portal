"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState, EmptyState } from "@/components/feedback/states";
import { buttonVariants } from "@/components/ui/button";
import type { StudentHistoryPageDTO } from "../contracts";

export function HistoryWorkspace({ userId }: { userId: string }) {
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ["student-history", userId, page],
    queryFn: () =>
      apiRequest<StudentHistoryPageDTO>(`/api/v1/student/history?page=${page}&limit=20`),
    placeholderData: keepPreviousData,
  });

  if (query.isPending) return <LoadingState label="Loading attempt history" />;
  if (query.isError || !query.data) {
    return (
      <ErrorState
        title="History unavailable"
        description="Retry loading your practice history."
        onRetry={() => void query.refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attempt History"
        description="Review your completed practice sets and explanations."
        hideTitleOnMobile
      />

      {query.data.total === 0 ? (
        <EmptyState
          title="No completed practice sets yet"
          description="Start a practice session from Subjects to see your history here."
          action={
            <Link className={buttonVariants({ variant: "default" })} href="/subjects">
              Browse Subjects
            </Link>
          }
        />
      ) : (
        <DataTable
          label="Practice history"
          rows={query.data.items.map((item) => ({ ...item, id: item.attemptId }))}
          total={query.data.total}
          page={query.data.page}
          limit={query.data.limit}
          onPage={setPage}
          columns={[
            {
              key: "subject",
              title: "Subject",
              render: (row) => (
                <div>
                  <p className="font-medium">{row.subjectName}</p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(row.finalizedAt).toLocaleString()}
                  </p>
                </div>
              ),
            },
            {
              key: "score",
              title: "Score",
              render: (row) => `${row.correctCount} / ${row.assignedCount}`,
            },
            {
              key: "status",
              title: "Status",
              render: (row) => <StatusBadge>{row.status}</StatusBadge>,
            },
            {
              key: "action",
              title: "Review",
              render: (row) => (
                <Link
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                  href={`/practice/${row.attemptId}`}
                >
                  View Review
                </Link>
              ),
            },
          ]}
        />
      )}
    </div>
  );
}
