"use client";

import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client";
import { PageHeader } from "@/components/shared/page-header";
import { SearchField } from "@/components/shared/search-field";
import { DataTable } from "@/components/shared/data-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState } from "@/components/feedback/states";
import type { AdminOverviewDTO, AdminStudentReportsPageDTO } from "../contracts";

export function AdminReportsWorkspace({ userId }: { userId: string }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");

  const overviewQuery = useQuery({
    queryKey: ["admin-reports-overview", userId],
    queryFn: () => apiRequest<AdminOverviewDTO>("/api/v1/admin/reports/overview"),
  });

  const studentsQuery = useQuery({
    queryKey: ["admin-reports-students", userId, page, search],
    queryFn: () =>
      apiRequest<AdminStudentReportsPageDTO>(
        `/api/v1/admin/reports/students?page=${page}&limit=20&search=${encodeURIComponent(search)}`,
      ),
    placeholderData: keepPreviousData,
  });

  if (overviewQuery.isPending) return <LoadingState label="Loading admin reports" />;
  if (overviewQuery.isError || !overviewQuery.data) {
    return (
      <ErrorState
        title="Reports unavailable"
        description="Retry loading overview metrics."
        onRetry={() => void overviewQuery.refetch()}
      />
    );
  }

  const overview = overviewQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Cohort Overview"
        description="Live platform counts and student practice performance."
        hideTitleOnMobile
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Students</p>
          <p className="mt-1 text-2xl font-semibold">{overview.totalStudents}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Active Subjects</p>
          <p className="mt-1 text-2xl font-semibold">{overview.activeSubjects}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Published MCQs</p>
          <p className="mt-1 text-2xl font-semibold">{overview.publishedQuestions}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Completed Sets</p>
          <p className="mt-1 text-2xl font-semibold">{overview.completedPracticeAttempts}</p>
        </div>
        <div className="rounded-xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Cohort Accuracy</p>
          <p className="mt-1 text-2xl font-semibold">
            {overview.overallAccuracyPercent !== null
              ? `${overview.overallAccuracyPercent}%`
              : "N/A"}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <SearchField
          label="Search students"
          value={search}
          onValueChange={(value) => {
            setSearch(value);
            setPage(1);
          }}
        />

        {studentsQuery.isPending ? (
          <LoadingState label="Loading student reports" />
        ) : studentsQuery.isError || !studentsQuery.data ? (
          <ErrorState
            title="Student reports unavailable"
            description="Retry loading student performance."
            onRetry={() => void studentsQuery.refetch()}
          />
        ) : (
          <DataTable
            label="Student performance"
            rows={studentsQuery.data.items.map((item) => ({ ...item, id: item.studentId }))}
            total={studentsQuery.data.total}
            page={studentsQuery.data.page}
            limit={studentsQuery.data.limit}
            onPage={setPage}
            columns={[
              {
                key: "student",
                title: "Student",
                render: (row) => (
                  <div>
                    <p className="font-medium">{row.name}</p>
                    <p className="text-xs text-muted-foreground">{row.email}</p>
                  </div>
                ),
              },
              {
                key: "status",
                title: "Status",
                render: (row) => <StatusBadge>{row.status}</StatusBadge>,
              },
              {
                key: "sets",
                title: "Sets",
                render: (row) => row.attemptsCount,
              },
              {
                key: "accuracy",
                title: "Accuracy",
                render: (row) =>
                  row.accuracyPercent !== null ? `${row.accuracyPercent}%` : "N/A",
              },
            ]}
          />
        )}
      </div>
    </div>
  );
}
