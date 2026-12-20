"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { AccountForm } from "@/modules/auth/components/account-form";
import { Button, buttonVariants } from "@/components/ui/button";
import { FormDialog as Editor } from "@/components/shared/form-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchField } from "@/components/shared/search-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable } from "@/components/shared/data-table";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState } from "@/components/feedback/states";
import { Notice } from "@/components/feedback/notice";
import { apiRequest, ApiError } from "@/lib/api-client";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
import { createAcademicSchema, editAcademicSchema, mappingFormSchema, subjectEditFormSchema, type AcademicRow, type PageResult, type SubjectDetail, type SubjectRow } from "../contracts";
import { CopyQuestionPrompt } from "@/modules/import-export/components/copy-question-prompt";

function LifecycleSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <Select value={value} onValueChange={v => onChange(v || "ALL")}><SelectTrigger aria-label="Status filter" className="h-11 min-w-36"><SelectValue /></SelectTrigger><SelectContent>{["ALL", "ACTIVE", "ARCHIVED"].map(v => <SelectItem key={v} value={v}>{v === "ALL" ? "All statuses" : v === "ACTIVE" ? "Active" : "Archived"}</SelectItem>)}</SelectContent></Select>;
}
function useFeedback() {
  const client = useQueryClient(); const [message, setMessage] = useRouteFeedbackState<{ error: boolean; text: string } | undefined>(undefined);
  async function save(path: string, body: unknown, method = "PATCH") {
    setMessage(undefined);
    try { const data = await apiRequest(path, body, method); await client.cancelQueries({ queryKey: ["taxonomy"] }); await client.invalidateQueries({ queryKey: ["taxonomy"], refetchType: "all" }); setMessage({ error: false, text: "Changes saved." }); return data; }
    catch (error) { if (error instanceof ApiError && error.code === "CONFLICT") await client.invalidateQueries({ queryKey: ["taxonomy"] }); setMessage({ error: true, text: error instanceof ApiError ? error.message : "Could not save. Try again." }); throw error; }
  }
  return { save, feedback: message && <Notice tone={message.error ? "error" : "success"} title={message.error ? "Could not save" : "Saved"}>{message.text}</Notice> };
}
export function AcademicWorkspace({ entity, userId, subjectId }: { entity: "programmes" | "subjects" | "topics"; userId: string; subjectId?: string }) {
  const router = useRouter(), pathname = usePathname(), params = useSearchParams(); const { save, feedback } = useFeedback();
  const search = params.get("search") || "", lifecycle = params.get("lifecycle") || "ACTIVE", page = Math.max(1, Number(params.get("page")) || 1);
  const path = entity === "topics" ? `/api/v1/admin/subjects/${subjectId}/topics` : `/api/v1/admin/${entity}`;
  const detail = useQuery({ queryKey: ["taxonomy", userId, "subject", subjectId], queryFn: () => apiRequest<SubjectDetail>(`/api/v1/admin/subjects/${subjectId}`), enabled: Boolean(subjectId) });
  const query = useQuery({ queryKey: ["taxonomy", userId, entity, subjectId, search, lifecycle, page], queryFn: () => apiRequest<PageResult<AcademicRow | SubjectRow>>(`${path}?${new URLSearchParams({ search, lifecycle, page: String(page) })}`), placeholderData: keepPreviousData });
  function filter(key: string, value: string) { const next = new URLSearchParams(params.toString()); next.set(key, value); if (key !== "page") next.set("page", "1"); router.replace(`${pathname}?${next}`, { scroll: false }); }
  const singular = entity === "programmes" ? "programme" : entity === "subjects" ? "subject" : "topic";
  const disabled = entity === "topics" && detail.data?.lifecycle !== "ACTIVE";
  return <div className="space-y-6">
    {subjectId && <SubjectPanel userId={userId} subjectId={subjectId} />}
    <PageHeader level={entity === "topics" ? 2 : 1} title={entity === "topics" ? "Topics" : entity === "subjects" ? "Subjects" : "Programmes"} description={entity === "subjects" ? "Practice availability is independent for each subject. New subjects start with practice disabled." : "Manage academic records without changing application code."} hideTitleOnMobile={entity !== "topics"} actions={!disabled && <Editor title={`Create ${singular}`}>{close => <AccountForm schema={createAcademicSchema} defaults={{ code: "", name: "" }} fields={[{ name: "code", label: "Code" }, { name: "name", label: "Name" }]} submitLabel={`Create ${singular}`} pendingLabel="Creating..." onSubmit={async values => { await save(path, entity === "topics" ? { ...values, expectedRevision: detail.data!.configRevision } : values, "POST"); close(); }} />}</Editor>} />
    {feedback}
    {entity === "topics" && detail.data?.lifecycle === "ARCHIVED" && <Notice title="Subject archived">Restore the subject to create or change topics.</Notice>}
    <div className="flex flex-col gap-3 sm:flex-row"><SearchField label={`Search ${entity}`} value={search} onValueChange={value => filter("search", value)} /><LifecycleSelect value={lifecycle} onChange={value => filter("lifecycle", value)} /></div>
    {query.isError && <ErrorState title="Records could not load" description="Try again; an unavailable query is not an empty list." onRetry={() => void query.refetch()} />}
    {query.isPending ? <LoadingState label={`Loading ${entity}`} /> : query.data && <div aria-busy={query.isFetching} className="space-y-3">{query.isFetching && <p role="status" className="text-xs text-muted-foreground">Updating records...</p>}<DataTable label={entity} rows={query.data.items} total={query.data.total} page={page} limit={query.data.limit} onPage={value => filter("page", String(value))} columns={[
      { key: "name", title: "Name", render: row => <div className="min-w-40"><p className="font-medium">{entity === "subjects" ? <Link className="underline underline-offset-4" href={`/admin/subjects/${row.id}`}>{row.name}</Link> : row.name}</p><p className="text-xs text-muted-foreground">{row.code}</p></div> },
      { key: "status", title: "Status", render: row => <div className="flex flex-wrap gap-2"><StatusBadge tone={row.lifecycle === "ACTIVE" ? "success" : "neutral"}>{row.lifecycle}</StatusBadge>{"practiceEnabled" in row && <StatusBadge tone={row.practiceEnabled ? "info" : "warning"}>{row.practiceEnabled ? "Practice enabled" : "Practice disabled"}</StatusBadge>}</div> },
      ...(entity === "subjects" ? [{ key: "counts", title: "Bank / published", render: (row: AcademicRow | SubjectRow) => "counts" in row ? `${row.counts.questions} / ${row.counts.published}` : "" }] : []),
      { key: "actions", title: "Actions", render: row => <div className="flex min-w-48 flex-wrap gap-2">{entity === "subjects" && <CopyQuestionPrompt key={row.id} subjectId={row.id} />}{entity === "topics" && <Link className={buttonVariants({ variant: "outline" })} href={`/admin/questions?subjectId=${subjectId}&topicId=${row.id}`}>MCQs</Link>}{!disabled && <>
        <Editor title={`Edit ${singular}`}>{close => entity === "subjects" ? <AccountForm schema={subjectEditFormSchema} defaults={{ name: row.name, description: (row as SubjectRow).description || "" }} fields={[{ name: "name", label: "Name" }, { name: "description", label: "Description" }]} submitLabel="Save changes" pendingLabel="Saving..." onSubmit={async values => { await save(`${path}/${row.id}`, { action: "edit", ...values, expectedRevision: (row as SubjectRow).configRevision }); close(); }} /> : <AccountForm schema={editAcademicSchema} defaults={{ name: row.name }} fields={[{ name: "name", label: "Name" }]} submitLabel="Save changes" pendingLabel="Saving..." onSubmit={async values => { await save(`${path}/${row.id}`, { action: "edit", ...values, expectedUpdatedAt: row.updatedAt }); close(); }} />}</Editor>
        <ConfirmDialog title={`${row.lifecycle === "ACTIVE" ? "Archive" : "Restore"} ${row.name}?`} description={"counts" in row ? `${row.counts.questions} questions, ${row.counts.topics} topics and ${row.counts.programmes} programme mappings will be preserved. Archive blocks new practice; restore keeps practice disabled. Existing attempts and published mocks remain unchanged.` : "Historical references and subject mappings are preserved. This changes future availability only."} trigger={<Button variant="outline">{row.lifecycle === "ACTIVE" ? "Archive" : "Restore"}</Button>} confirmLabel={row.lifecycle === "ACTIVE" ? "Archive" : "Restore"} pendingLabel={row.lifecycle === "ACTIVE" ? "Archiving..." : "Restoring..."} onConfirm={async () => { await save(`${path}/${row.id}`, { action: row.lifecycle === "ACTIVE" ? "archive" : "restore", ...("configRevision" in row ? { expectedRevision: row.configRevision } : { expectedUpdatedAt: row.updatedAt }) }); }} />
      </>}</div> },
    ]} /></div>}
  </div>;
}

function SubjectPanel({ subjectId, userId }: { subjectId: string; userId: string }) {
  const { save, feedback } = useFeedback(); const [programmeSearch, setProgrammeSearch] = useState("");
  const query = useQuery({ queryKey: ["taxonomy", userId, "subject", subjectId], queryFn: () => apiRequest<SubjectDetail>(`/api/v1/admin/subjects/${subjectId}`) });
  const programmes = useQuery({ queryKey: ["taxonomy", userId, "mapping-programmes", programmeSearch], queryFn: () => apiRequest<PageResult<AcademicRow>>(`/api/v1/admin/programmes?lifecycle=ACTIVE&limit=100&search=${encodeURIComponent(programmeSearch)}`) });
  if (query.isPending) return <LoadingState label="Loading subject" />;
  if (!query.data || query.isError) return <ErrorState title="Subject unavailable" description="Refresh to load the current subject." onRetry={() => void query.refetch()} />;
  const subject = query.data; const path = `/api/v1/admin/subjects/${subjectId}`;
  return <section className="space-y-5 rounded-surface border p-5 sm:p-7">
    <Link href="/admin/subjects" className="text-sm underline underline-offset-4">Back to subjects</Link><h1 className="text-page font-semibold">{subject.name}</h1><p className="text-sm text-muted-foreground">{subject.code} · {subject.counts.questions} bank questions · {subject.counts.published} published practice questions</p>
    {subject.description && <p className="text-sm">{subject.description}</p>}{feedback}
    <div className="flex flex-wrap items-center gap-3"><StatusBadge>{subject.lifecycle}</StatusBadge><StatusBadge tone={subject.practiceEnabled ? "success" : "warning"}>{subject.practiceEnabled ? "Practice enabled" : "Practice disabled"}</StatusBadge>
      {subject.lifecycle === "ACTIVE" && <ConfirmDialog title={`${subject.practiceEnabled ? "Disable" : "Enable"} practice?`} description="This controls new practice starts only. Existing attempts may finish; mock availability and historic progress do not change. An empty bank cannot start a practice attempt." trigger={<Button variant="outline">{subject.practiceEnabled ? "Disable practice" : "Enable practice"}</Button>} confirmLabel={subject.practiceEnabled ? "Disable" : "Enable"} pendingLabel={subject.practiceEnabled ? "Disabling practice..." : "Enabling practice..."} onConfirm={async () => { await save(path, { action: subject.practiceEnabled ? "disable" : "enable", expectedRevision: subject.configRevision }); }} />}
    </div>
    <h2 className="text-section font-medium">Programme mappings</h2>
    {subject.lifecycle === "ACTIVE" && <Editor title="Assign programme">{close => <div className="space-y-4"><SearchField label="Find programme" value={programmeSearch} onValueChange={setProgrammeSearch} />{programmes.isPending ? <LoadingState label="Loading programme options" /> : programmes.isError ? <ErrorState title="Programmes could not load" description="Retry before assigning." onRetry={() => void programmes.refetch()} /> : <><p className="text-xs text-muted-foreground">Showing up to 100 choices. Search to narrow the list.</p><AccountForm schema={mappingFormSchema} defaults={{ programmeId: "", kind: "CORE", displayOrder: 0 }} fields={[{ name: "programmeId", label: "Programme", options: (programmes.data?.items || []).map(p => ({ id: p.id, name: `${p.name} (${p.code})` })) }, { name: "kind", label: "Classification", options: [{ id: "CORE", name: "Core" }, { id: "DOMAIN", name: "Domain" }] }, { name: "displayOrder", label: "Display order", type: "number" }]} submitLabel="Save mapping" pendingLabel="Saving..." onSubmit={async values => { await save(path, { action: "map", ...values, expectedRevision: subject.configRevision }); close(); }} /></>}</div>}</Editor>}
    <p className="text-xs text-muted-foreground">{subject.counts.programmes} mappings. Up to 100 shown; saving an existing programme updates its classification/order.</p>
    <ul className="divide-y">{subject.mappings.map(mapping => <li key={mapping.programmeId} className="flex flex-wrap items-center justify-between gap-3 py-3"><div className="text-sm"><p className="font-medium">{mapping.name} ({mapping.code})</p><p className="text-muted-foreground">{mapping.kind} · Order {mapping.displayOrder} · {mapping.lifecycle}</p></div>{subject.lifecycle === "ACTIVE" && <ConfirmDialog title={`Remove ${mapping.code} mapping?`} description="This removes the current relationship only. Existing assessment history is retained." trigger={<Button variant="outline">Remove mapping</Button>} confirmLabel="Remove mapping" pendingLabel="Removing mapping..." onConfirm={async () => { await save(path, { action: "unmap", programmeId: mapping.programmeId, expectedRevision: subject.configRevision }); }} />}</li>)}</ul>
  </section>;
}
