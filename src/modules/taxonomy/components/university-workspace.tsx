"use client";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { SearchField } from "@/components/shared/search-field";
import { PageHeader } from "@/components/shared/page-header";
import { DataTable } from "@/components/shared/data-table";
import { FormDialog } from "@/components/shared/form-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { AccountForm } from "@/modules/auth/components/account-form";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState } from "@/components/feedback/states";
import { apiRequest, ApiError } from "@/lib/api-client";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
import { universityCreateSchema, type UniversityRow } from "../contracts";
import { Notice } from "@/components/feedback/notice";

type Result = { items: UniversityRow[]; total: number; page: number; limit: number };
export function UniversityWorkspace({ userId }: { userId: string }) {
  const router = useRouter(), pathname = usePathname(), params = useSearchParams(), client = useQueryClient();
  const search = params.get("search") || "", page = Math.max(1, Number(params.get("page")) || 1);
  const [feedback, setFeedback] = useRouteFeedbackState<{ error: boolean; text: string } | undefined>(undefined);
  const query = useQuery({ queryKey: ["universities", userId, search, page], queryFn: () => apiRequest<Result>(`/api/v1/admin/universities?${new URLSearchParams({ search, page: String(page) })}`), placeholderData: keepPreviousData });
  function filter(key: string, value: string) { const next = new URLSearchParams(params.toString()); if (value) next.set(key, value); else next.delete(key); if (key !== "page") next.set("page", "1"); router.replace(`${pathname}?${next}`, { scroll: false }); }
  async function save(path: string, body?: unknown, method = "POST") {
    setFeedback(undefined);
    try { const result = await apiRequest<{ message?: string }>(path, body, method); await client.invalidateQueries({ queryKey: ["universities"] }); setFeedback({ error: false, text: result?.message || "University list updated." }); }
    catch (error) { if (error instanceof ApiError && error.code === "CONFLICT") await client.invalidateQueries({ queryKey: ["universities"] }); setFeedback({ error: true, text: error instanceof ApiError ? error.message : "Could not save changes. Try again." }); throw error; }
  }
  return <div className="space-y-6">
    <PageHeader title="Universities" description="Manage the university choices shown in student profiles. Add the institutions your students need and keep names current." hideTitleOnMobile actions={<FormDialog title="Add university">{close => <AccountForm schema={universityCreateSchema} defaults={{ name: "" }} fields={[{ name: "name", label: "University name" }]} submitLabel="Add university" pendingLabel="Adding..." onSubmit={async values => { await save("/api/v1/admin/universities", values); close(); }} />}</FormDialog>} />
    {feedback && <Notice tone={feedback.error ? "error" : "success"} title={feedback.error ? "Could not save" : "Saved"}>{feedback.text}</Notice>}
    <SearchField label="Search universities" value={search} onValueChange={value => filter("search", value)} />
    {query.isError && <ErrorState title="Universities could not load" description="Try again; an unavailable query is not an empty list." onRetry={() => void query.refetch()} />}
    {query.isPending ? <LoadingState label="Loading universities" /> : query.data && <div aria-busy={query.isFetching}>
      <DataTable label="universities" rows={query.data.items} total={query.data.total} page={page} limit={query.data.limit} onPage={value => filter("page", String(value))} columns={[
        { key: "name", title: "University", render: row => <span className="font-medium">{row.name}</span> },
        { key: "profileCount", title: "Student profiles", render: row => row.profileCount },
        { key: "actions", title: "Actions", render: row => <div className="flex flex-wrap gap-2">
          <FormDialog title="Edit university">{close => <AccountForm schema={universityCreateSchema} defaults={{ name: row.name }} fields={[{ name: "name", label: "University name" }]} submitLabel="Save changes" pendingLabel="Saving..." onSubmit={async values => { await save(`/api/v1/admin/universities/${row.id}`, { action: "edit", ...values, expectedUpdatedAt: row.updatedAt }, "PATCH"); close(); }} />}</FormDialog>
          <ConfirmDialog title={`Delete ${row.name}?`} description={row.profileCount ? "This university is assigned to student profiles. Reassign those students before deleting it." : "This university will be removed from the student profile choices."} trigger={<Button variant="outline" disabled={row.profileCount > 0}>Delete</Button>} confirmLabel="Delete university" pendingLabel="Deleting..." onConfirm={() => save(`/api/v1/admin/universities/${row.id}?expectedUpdatedAt=${encodeURIComponent(row.updatedAt)}`, undefined, "DELETE")} />
        </div> },
      ]} />
    </div>}
    <p className="text-xs text-muted-foreground">Initial catalogue source: HEC recognised universities and degree awarding institutions.</p>
  </div>;
}

