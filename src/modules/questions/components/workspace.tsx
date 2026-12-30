"use client";
import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { AccountForm, type FieldSpec } from "@/modules/auth/components/account-form";
import { type AcademicRow, type PageResult } from "@/modules/taxonomy/contracts";
import { questionContentSchema, type QuestionContent, type QuestionDetail, type QuestionSummary, type QuestionVersion } from "../contracts";
import { apiRequest } from "@/lib/api-client";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { FormDialog } from "@/components/shared/form-dialog";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { DataTable } from "@/components/shared/data-table";
import { SearchField } from "@/components/shared/search-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState, EmptyState } from "@/components/feedback/states";
import { Notice } from "@/components/feedback/notice";
import { DownloadAction } from "@/modules/import-export/components/download-action";
import { CopyQuestionPrompt } from "@/modules/import-export/components/copy-question-prompt";
import { PublishAllDialog } from "./publish-all-dialog";

const contentFields: FieldSpec<QuestionContent>[] = [
  { name: "stem", label: "Question", type: "textarea" },
  ...(["A", "B", "C", "D"] as const).map(option => ({ name: `option${option}` as const, label: `Option ${option}` })),
  { name: "correctOption", label: "Correct answer", options: ["A", "B", "C", "D"].map(id => ({ id, name: id })) },
  { name: "explanation", label: "Explanation", type: "textarea" },
  { name: "difficulty", label: "Difficulty", options: ["EASY", "MEDIUM", "HARD"].map(id => ({ id, name: id })) },
  { name: "sourceLabel", label: "Source", description: "Identify the source accurately; do not label prepared content as official." },
  { name: "codeLanguage", label: "Code language", optional: true }, { name: "codeText", label: "Code", type: "textarea", optional: true },
  ...(["A", "B", "C", "D"] as const).map(option => ({ name: `rationale${option}` as const, label: `Option ${option} rationale`, optional: true })),
  { name: "cognitiveLevel", label: "Cognitive level", optional: true }, { name: "graduateAttribute", label: "Graduate attribute", optional: true }, { name: "competency", label: "Competency", optional: true },
];
const blank: QuestionContent = { stem: "", optionA: "", optionB: "", optionC: "", optionD: "", correctOption: "A", explanation: "", difficulty: "EASY", sourceLabel: "", codeLanguage: "", codeText: "", rationaleA: "", rationaleB: "", rationaleC: "", rationaleD: "", cognitiveLevel: "", graduateAttribute: "", competency: "" };
function contentOf(version: QuestionVersion): QuestionContent { return Object.fromEntries(Object.keys(blank).map(key => [key, version[key as keyof QuestionContent] ?? ""])) as QuestionContent; }
function DraftForm({ version, onSave }: { version: QuestionVersion; onSave: (content: QuestionContent, expectedVersionId: string) => Promise<void> }) {
  // Pin the editor to the revision opened by the administrator, including after a conflict refresh.
  const [opened] = useState(() => ({ id: version.id, content: contentOf(version) }));
  return <AccountForm schema={questionContentSchema} defaults={opened.content} fields={contentFields} submitLabel="Save new version" pendingLabel="Saving..." onSubmit={content => onSave(content, opened.id)} />;
}
function Filter({ label, value, options, onChange, disabled = false }: { label: string; value: string; options: { id: string; name: string }[]; onChange: (value: string) => void; disabled?: boolean }) {
  return <Select value={value || "ALL"} onValueChange={v => onChange(v === "ALL" ? "" : v || "")} disabled={disabled}><SelectTrigger aria-label={label} className="h-11 w-full"><SelectValue>{options.find(o => o.id === value)?.name || label}</SelectValue></SelectTrigger><SelectContent><SelectItem value="ALL">All {label.toLowerCase()}</SelectItem>{options.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent></Select>;
}
function useSave(userId: string) {
  const client = useQueryClient();
  return async (path: string, body: unknown, method = "PATCH") => {
    try { return await apiRequest<{ id: string }>(path, body, method); }
    finally {
      await client.cancelQueries({ queryKey: ["questions", userId] });
      await client.invalidateQueries({ queryKey: ["questions", userId], refetchType: "all" });
      // Refresh academic counts in the background; they must not hold an MCQ form open.
      await client.cancelQueries({ queryKey: ["taxonomy", userId] });
      void client.invalidateQueries({ queryKey: ["taxonomy", userId], refetchType: "all" });
    }
  };
}

export function QuestionBank({ userId }: { userId: string }) {
  const params = useSearchParams(), pathname = usePathname(), router = useRouter();
  const save = useSave(userId); const [visibility, setVisibility] = useState("PRACTICE");
  const subjectId = params.get("subjectId") || "", topicId = params.get("topicId") || "";
  const search = params.get("search") || "", page = Math.max(1, Number(params.get("page")) || 1);
  function filter(key: string, value: string) { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); if (key !== "page") next.delete("page"); if (key === "subjectId") next.delete("topicId"); router.replace(`${pathname}?${next}`, { scroll: false }); }
  const subjects = useQuery({ queryKey: ["taxonomy", userId, "question-subjects"], queryFn: () => apiRequest<PageResult<AcademicRow>>("/api/v1/admin/subjects?limit=100") });
  const programmes = useQuery({ queryKey: ["taxonomy", userId, "question-programmes"], queryFn: () => apiRequest<PageResult<AcademicRow>>("/api/v1/admin/programmes?limit=100") });
  const topics = useQuery({ queryKey: ["taxonomy", userId, "question-topics", subjectId], queryFn: () => apiRequest<PageResult<AcademicRow>>(`/api/v1/admin/subjects/${subjectId}/topics?limit=100`), enabled: Boolean(subjectId) });
  const context = useQuery({ queryKey: ["taxonomy", userId, "question-context", subjectId, topicId], queryFn: () => apiRequest<{ id: string; name: string; lifecycle: string; subject: { id: string; name: string; lifecycle: string } }>(`/api/v1/admin/questions/context?subjectId=${subjectId}&topicId=${topicId}`), enabled: Boolean(subjectId && topicId) });
  const query = useQuery({ queryKey: ["questions", userId, "list", params.toString()], queryFn: () => apiRequest<PageResult<QuestionSummary>>(`/api/v1/admin/questions?${params}`), placeholderData: keepPreviousData });
  const selectedSubject = context.data?.subject || subjects.data?.items.find(s => s.id === subjectId), selectedTopic = context.data || topics.data?.items.find(t => t.id === topicId);
  const canCreate = selectedSubject?.lifecycle === "ACTIVE" && selectedTopic?.lifecycle === "ACTIVE";
  return <div className="space-y-6"><PageHeader title="Question bank" description="Topic MCQs for practice and mock tests. Only explicitly approved and published versions become available." hideTitleOnMobile actions={<>
    <PublishAllDialog userId={userId} filters={params.toString()} />
    {canCreate && <FormDialog title="Create MCQ" description="Save a draft. Approval and publication are separate actions.">{close => <><Filter label="Visibility" value={visibility} options={[{ id: "PRACTICE", name: "Practice" }, { id: "MOCK_ONLY", name: "Mock only" }]} onChange={v => setVisibility(v || "PRACTICE")} /><AccountForm schema={questionContentSchema} defaults={blank} fields={contentFields} submitLabel="Save draft" pendingLabel="Saving..." onSubmit={async content => { const row = await save("/api/v1/admin/questions", { subjectId, topicId, visibility, content }, "POST"); close(); router.push(`/admin/questions/${row.id}`); }} /></>}</FormDialog>}
  </>} />
    {subjectId && <nav aria-label="Academic path" className="text-sm"><Link className="underline" href="/admin/subjects">Subjects</Link> / <Link className="underline" href={`/admin/subjects/${subjectId}`}>{selectedSubject?.name || "Subject"}</Link> / {selectedTopic?.name || "Choose topic"} / MCQs</nav>}
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Filter label="Programme" value={params.get("programmeId") || ""} options={programmes.data?.items || []} onChange={v => filter("programmeId", v)} />
      <Filter label="Subject" value={subjectId} options={subjects.data?.items || []} onChange={v => filter("subjectId", v)} />
      <Filter label="Topic" value={topicId} options={topics.data?.items || []} onChange={v => filter("topicId", v)} disabled={!subjectId || topics.isPending} />
      {([ ["status", "Status", ["DRAFT", "PUBLISHED", "ARCHIVED"]], ["review", "Review", ["DRAFT", "APPROVED", "REJECTED"]], ["difficulty", "Difficulty", ["EASY", "MEDIUM", "HARD"]], ["visibility", "Visibility", ["PRACTICE", "MOCK_ONLY"]] ] as const).map(([key, label, values]) => <Filter key={key} label={label} value={params.get(key) || ""} options={values.map(id => ({ id, name: id }))} onChange={v => filter(key, v)} />)}
      <SearchField label="Search questions" value={search} onValueChange={v => filter("search", v)} /><SearchField label="Search source" value={params.get("source") || ""} onValueChange={v => filter("source", v)} />
    </div>
    <div className="flex flex-wrap items-center gap-3"><DownloadAction label="Export this page as JSON" href={`/api/v1/admin/transfers/file?kind=export&format=JSON&${params}`} /><DownloadAction label="Export this page as Excel" href={`/api/v1/admin/transfers/file?kind=export&format=EXCEL&${params}`} /><Link className="self-center text-sm underline" href="/admin/imports">Import questions</Link>{subjectId && <CopyQuestionPrompt key={`${userId}-${subjectId}`} subjectId={subjectId} />}</div>
    <p className="text-xs text-muted-foreground">Choose an active subject and topic to create an MCQ. Academic selectors show the first 100 records; open a topic from Subjects to target it directly.</p>
    {context.isError && <ErrorState title="Topic unavailable" description="Choose a topic belonging to the selected subject, or retry." onRetry={() => void context.refetch()} />}
    {(subjects.isError || programmes.isError || topics.isError) && <ErrorState title="Academic choices unavailable" description="Retry loading the academic structure." onRetry={() => { void subjects.refetch(); void programmes.refetch(); if (subjectId) void topics.refetch(); }} />}
    {query.isError && <ErrorState title="Questions could not load" description="Your filters are preserved." onRetry={() => void query.refetch()} />}
    {query.isPending ? <LoadingState label="Loading questions" /> : query.data && <div className="space-y-3" aria-busy={query.isFetching}>{query.isFetching && <p role="status" className="text-xs text-muted-foreground">Updating questions...</p>}<DataTable label="Questions" rows={query.data.items} total={query.data.total} page={page} limit={query.data.limit} onPage={v => filter("page", String(v))} columns={[
      { key: "question", title: "Question", render: row => <Link className="block max-w-reading whitespace-pre-wrap underline" href={`/admin/questions/${row.id}`}>{row.stem}</Link> },
      { key: "topic", title: "Subject / topic", render: row => <span>{row.subjectName} / {row.topicName || "Unassigned"}</span> },
      { key: "state", title: "State", render: row => <div className="space-y-1"><StatusBadge>{row.status}</StatusBadge><p>v{row.versionNo} · {row.reviewStatus}</p><p>{row.difficulty} · {row.visibility}</p>{row.status !== "ARCHIVED" && <ConfirmDialog title="Remove this question?" description="This archives the question so it cannot be selected for new practice. Existing attempts and published mock papers keep their assigned version." trigger={<Button variant="outline" size="sm">Delete</Button>} confirmLabel="Delete question" pendingLabel="Deleting question..." onConfirm={async () => { await save(`/api/v1/admin/questions/${row.id}`, { action: "archive", expectedVersionId: row.versionId }); }} />}</div> },
    ]} /></div>}
  </div>;
}

function Preview({ version }: { version: QuestionVersion }) {
  return <article className="space-y-4 rounded-surface border p-5"><h3 className="font-medium">Version {version.versionNo} · {version.reviewStatus}</h3><p className="whitespace-pre-wrap">{version.stem}</p>{version.codeText && <pre tabIndex={0} aria-label={`Code example${version.codeLanguage ? ` (${version.codeLanguage})` : ""}`} className="max-w-full overflow-x-auto rounded-control bg-muted p-4 text-sm"><code>{version.codeText}</code></pre>}<ol className="space-y-2">{(["A", "B", "C", "D"] as const).map(key => <li key={key} className="whitespace-pre-wrap"><strong>{key}.</strong> {version[`option${key}`]} {version.correctOption === key && <StatusBadge tone="success">Correct</StatusBadge>}{version[`rationale${key}`] && <p className="text-sm text-muted-foreground">{version[`rationale${key}`]}</p>}</li>)}</ol><div><h4 className="font-medium">Explanation</h4><p className="whitespace-pre-wrap">{version.explanation}</p></div><p className="text-sm text-muted-foreground">{version.difficulty} · Source: {version.sourceLabel}</p>{[version.cognitiveLevel, version.graduateAttribute, version.competency].filter(Boolean).map((tag, index) => <StatusBadge key={index}>{tag}</StatusBadge>)}</article>;
}
export function QuestionEditor({ userId, id }: { userId: string; id: string }) {
  const save = useSave(userId); const [historyPage, setHistoryPage] = useState(1); const [showHistory, setShowHistory] = useState(false); const [message, setMessage] = useRouteFeedbackState("");
  const query = useQuery({ queryKey: ["questions", userId, "detail", id], queryFn: () => apiRequest<QuestionDetail>(`/api/v1/admin/questions/${id}`) });
  const history = useQuery({ queryKey: ["questions", userId, "history", id, historyPage], queryFn: () => apiRequest<PageResult<QuestionVersion>>(`/api/v1/admin/questions/${id}/history?page=${historyPage}&limit=10`), enabled: showHistory });
  if (query.isPending) return <LoadingState label="Loading MCQ" />;
  if (query.isError || !query.data) return <ErrorState title="Question unavailable" description="Retry loading this question." onRetry={() => void query.refetch()} />;
  const question = query.data, latest = question.latest;
  const archived = question.status === "ARCHIVED", parentActive = question.subject.lifecycle === "ACTIVE" && question.topic?.lifecycle === "ACTIVE";
  async function action(action: string) { await save(`/api/v1/admin/questions/${id}`, { action, expectedVersionId: latest.id }); setMessage("Changes saved."); }
  return <div className="space-y-6"><nav aria-label="Academic path" className="flex flex-wrap gap-2 text-sm"><Link className="underline" href="/admin/subjects">Subjects</Link><span>/</span><Link className="underline" href={`/admin/subjects/${question.subjectId}`}>{question.subject.name}</Link><span>/</span><Link className="underline" href={`/admin/questions?subjectId=${question.subjectId}&topicId=${question.topicId || ""}`}>{question.topic?.name || "Unassigned topic"} / MCQs</Link></nav>
    <PageHeader title="MCQ details" description="Answer keys are restricted to administrators. Approved versions are immutable." />
    {message && <Notice tone="success" title="Saved">{message}</Notice>}
    <div className="flex flex-wrap gap-3"><StatusBadge>{question.status}</StatusBadge><StatusBadge>{question.visibility}</StatusBadge><StatusBadge>{latest.reviewStatus}</StatusBadge></div>
    <p className="text-sm text-muted-foreground">{question.usage.attempts} assigned attempt items · {question.usage.publishedMocks} published mock items · {question.usage.mockDrafts} draft mock items</p>
    {question.currentPublishedVersionId && question.currentPublishedVersionId !== latest.id && <Notice title="Published version retained">Students continue to receive the earlier published version until this draft is approved and published.</Notice>}
    {!parentActive && <Notice title="Academic record unavailable">Restore the subject and topic before editing, approving, restoring or publishing this MCQ.</Notice>}
    <div className="flex flex-wrap gap-3">
      {!archived && parentActive && <FormDialog title="Edit MCQ" description="Editing creates a new draft version. If another edit wins, retain your text and reopen after reviewing the latest version.">{close => <DraftForm version={latest} onSave={async (content, expectedVersionId) => { await save(`/api/v1/admin/questions/${id}`, { action: "edit", expectedVersionId, content }); setMessage("New draft version saved."); close(); }} />}</FormDialog>}
      {!archived && parentActive && latest.reviewStatus !== "APPROVED" && <ConfirmDialog title="Approve this version?" description="Confirm that the question, four options, correct answer, explanation and source have been reviewed. Approval makes this version immutable." trigger={<Button variant="outline">Approve version</Button>} confirmLabel="Approve" pendingLabel="Approving version..." onConfirm={() => action("approve")} />}
      {!archived && parentActive && latest.reviewStatus === "APPROVED" && question.currentPublishedVersionId !== latest.id && <ConfirmDialog title="Publish this version?" description="Make this approved version eligible for new selection. Subject practice availability is unchanged. Existing attempts and published mock papers retain their assigned versions." trigger={<Button>Publish version</Button>} confirmLabel="Publish" pendingLabel="Publishing version..." onConfirm={() => action("publish")} />}
      {(!archived || parentActive) && <ConfirmDialog title={archived ? "Restore MCQ to draft?" : "Archive MCQ?"} description={archived ? "Create a new draft version. Review, approval and explicit publication are required again." : "Block new question selection. Existing assigned attempts and published mock papers retain their original versions."} trigger={<Button variant="outline">{archived ? "Restore MCQ" : "Archive MCQ"}</Button>} confirmLabel={archived ? "Restore" : "Archive"} pendingLabel={archived ? "Restoring question..." : "Archiving question..."} onConfirm={() => action(archived ? "restore" : "archive")} />}
    </div>
    <Preview version={latest} />
    <Button variant="outline" onClick={() => setShowHistory(v => !v)}>{showHistory ? "Hide version history" : "Show version history"}</Button>
    {showHistory && <section aria-label="Version history" className="space-y-4"><h2 className="text-section font-medium">Version history</h2>{history.isPending ? <LoadingState label="Loading version history" /> : history.isError ? <ErrorState title="History unavailable" description="Retry loading versions." onRetry={() => void history.refetch()} /> : history.data?.items.length ? <>{history.data.items.map(v => <Preview key={v.id} version={v} />)}<div className="flex items-center gap-3"><Button variant="outline" disabled={historyPage === 1} onClick={() => setHistoryPage(p => p - 1)}>Previous versions</Button><span className="text-sm">Page {historyPage}</span><Button variant="outline" disabled={historyPage * history.data.limit >= history.data.total} onClick={() => setHistoryPage(p => p + 1)}>Next versions</Button></div></> : <EmptyState title="No versions" description="No versions are available." />}</section>}
  </div>;
}
