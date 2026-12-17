"use client";
import { useState, type FormEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client";
import { type AcademicRow, type PageResult } from "@/modules/taxonomy/contracts";
import { type TransferJob, MAX_BYTES, MAX_ROWS } from "../contracts";
import { DownloadAction } from "./download-action";
import { PageHeader } from "@/components/shared/page-header";
import { SearchField } from "@/components/shared/search-field";
import { DataTable } from "@/components/shared/data-table";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StatusBadge } from "@/components/shared/status-badge";
import { FormField } from "@/components/forms/form-field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { AsyncButton } from "@/components/feedback/async-button";
import { Notice } from "@/components/feedback/notice";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState } from "@/components/feedback/states";
import { useRouteFeedbackState } from "@/hooks/route-feedback";

function FilePicker({ disabled, onFile }: { disabled: boolean; onFile: (file: File | undefined) => void }) {
  return <FormField label="Question file" description={`JSON or XLSX; maximum ${MAX_BYTES / 1024 / 1024} MiB and ${MAX_ROWS} questions per upload.`} required>{control => <Input {...control} type="file" accept=".json,.xlsx" disabled={disabled} onChange={event => onFile(event.target.files?.[0])} />}</FormField>;
}
export function TransferWorkspace({ userId }: { userId: string }) {
  const client = useQueryClient(), params = useSearchParams(), router = useRouter(), pathname = usePathname();
  const [subjectId, setSubjectId] = useState(""), [search, setSearch] = useState(""), [policy, setPolicy] = useState("REJECT"), [file, setFile] = useState<File>();
  const [previewPage, setPreviewPage] = useState(1);
  const [pending, setPending] = useState(false), [error, setError] = useRouteFeedbackState(""), [message, setMessage] = useRouteFeedbackState("");
  const page = Math.max(1, Number(params.get("page")) || 1), id = params.get("job") || "";
  const subjects = useQuery({ queryKey: ["taxonomy", userId, "transfer-subjects", search], queryFn: () => apiRequest<PageResult<AcademicRow>>(`/api/v1/admin/subjects?lifecycle=ACTIVE&limit=100&search=${encodeURIComponent(search)}`) });
  const history = useQuery({ queryKey: ["transfers", userId, "history", page], queryFn: () => apiRequest<PageResult<TransferJob>>(`/api/v1/admin/transfers?page=${page}`), placeholderData: keepPreviousData });
  const detail = useQuery({ queryKey: ["transfers", userId, "detail", id], queryFn: () => apiRequest<TransferJob>(`/api/v1/admin/transfers/${id}`), enabled: Boolean(id) });
  function navigate(key: string, value: string) { const next = new URLSearchParams(params); next.set(key, value); if (key === "job") setPreviewPage(1); router.replace(`${pathname}?${next}`, { scroll: false }); }
  async function refresh() { await client.invalidateQueries({ queryKey: ["transfers", userId] }); void client.invalidateQueries({ queryKey: ["questions", userId] }); void client.invalidateQueries({ queryKey: ["taxonomy", userId] }); }
  async function preview(event: FormEvent) {
    event.preventDefault(); if (pending) return; setError(""); setMessage("");
    if (!subjectId || !file) { setError("Select a subject and a file."); return; }
    if (file.size > MAX_BYTES || !/\.(json|xlsx)$/i.test(file.name)) { setError(`Choose a JSON/XLSX file up to ${MAX_BYTES / 1024 / 1024} MiB.`); return; }
    setPending(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer()); let binary = "";
      for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const job = await apiRequest<{ id: string }>("/api/v1/admin/transfers", { subjectId, policy, fileName: file.name, format: file.name.toLowerCase().endsWith(".json") ? "JSON" : "EXCEL", base64: btoa(binary) });
      navigate("job", job.id); await refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Preview failed. Your selection is retained."); } finally { setPending(false); }
  }
  async function mutate(action: "commit" | "cancel", publish = false) {
    if (!detail.data) return;
    try { await apiRequest(`/api/v1/admin/transfers/${id}`, action === "commit" ? { digest: detail.data.contentDigest, publish } : undefined, action === "commit" ? "POST" : "DELETE"); setMessage(action === "commit" ? (publish ? "Import completed and all valid questions are now published." : "Import completed. New questions are drafts; review and publish them from Question bank.") : "Preview cancelled."); setError(""); await refresh(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Action failed. Retry safely."); await refresh(); throw failure; }
  }
  const job = detail.data;
  return <div className="space-y-6"><PageHeader title="Import & export" description="Append practice questions through one Excel/JSON workflow. Existing questions, sequences, attempts and progress are retained." hideTitleOnMobile />
    <div className="flex flex-wrap gap-3"><DownloadAction label="JSON template" href="/api/v1/admin/transfers/file?kind=template&format=JSON" /><DownloadAction label="Excel template" href="/api/v1/admin/transfers/file?kind=template&format=EXCEL" /></div>
    <form onSubmit={preview} className="max-w-reading space-y-5 rounded-surface border p-5">
      <h2 className="text-section font-medium">1. Upload and preview</h2>
      <SearchField label="Find target subject" value={search} onValueChange={setSearch} />
      {subjects.isError && <ErrorState title="Subjects unavailable" description="Retry loading active subjects." onRetry={() => void subjects.refetch()} />}
      <FormField label="Target subject" description="Showing up to 100 active subjects; use search to narrow choices." required>{control => <Select value={subjectId} onValueChange={value => setSubjectId(value || "")} disabled={pending || subjects.isPending}><SelectTrigger {...control} className="h-11 w-full"><SelectValue>{subjects.data?.items.find(s => s.id === subjectId)?.name || "Select subject"}</SelectValue></SelectTrigger><SelectContent>{subjects.data?.items.map(subject => <SelectItem key={subject.id} value={subject.id}>{subject.name} ({subject.code})</SelectItem>)}</SelectContent></Select>}</FormField>
      <FilePicker disabled={pending} onFile={setFile} />
      <FormField label="Duplicate policy" description="Invalid rows always block confirmation. Existing questions are never overwritten." required>{control => <Select value={policy} onValueChange={value => setPolicy(value || "REJECT")} disabled={pending}><SelectTrigger {...control} className="h-11 w-full"><SelectValue>{policy === "REJECT" ? "Reject duplicates" : "Skip duplicates"}</SelectValue></SelectTrigger><SelectContent><SelectItem value="REJECT">Reject duplicates</SelectItem><SelectItem value="SKIP">Skip duplicates</SelectItem></SelectContent></Select>}</FormField>
      <AsyncButton type="submit" pending={pending} pendingLabel="Validating file...">Preview import</AsyncButton>
    </form>
    {error && <Notice tone="error" title="Could not complete">{error}</Notice>}{message && <Notice tone="success" title="Saved">{message}</Notice>}
    {id && (detail.isPending ? <LoadingState label="Loading import preview" /> : detail.isError ? <ErrorState title="Preview unavailable" description="Retry loading this import." onRetry={() => void detail.refetch()} /> : job && <section className="space-y-4 rounded-surface border p-5"><h2 className="text-section font-medium">2. Review and confirm</h2><p>{job.subjectName} · <StatusBadge>{job.status}</StatusBadge></p><p className="text-sm">{job.totalCount} rows · {job.validCount} valid · {job.invalidCount} invalid · {job.skippedCount} duplicate/skipped · {job.committedCount} imported</p><p className="text-sm text-muted-foreground">Policy: {job.policy}. Preview expires {job.expiresAt ? new Date(job.expiresAt).toLocaleString() : "—"}. Confirmation rechecks references and duplicates. A rejected transaction imports nothing; retrying a completed job returns the same outcome.</p>
      <div className="flex flex-wrap gap-3">{job.status === "PREVIEW" && <><ConfirmDialog title="Import and publish all valid questions?" description="Commit and immediately publish all valid questions to the practice bank. Invalid rows block the import. Duplicates follow the selected policy." trigger={<Button disabled={job.invalidCount > 0 || job.policy === "REJECT" && job.skippedCount > 0}>Import &amp; publish all</Button>} confirmLabel="Import & publish all" pendingLabel="Importing and publishing..." onConfirm={() => mutate("commit", true)} /><ConfirmDialog title="Import these draft questions?" description="Commit the valid questions atomically as drafts. Invalid rows block the import. Duplicates follow the selected policy. Review and publication remain separate." trigger={<Button variant="outline" disabled={job.invalidCount > 0 || job.policy === "REJECT" && job.skippedCount > 0}>Import as drafts</Button>} confirmLabel="Import drafts" pendingLabel="Importing drafts..." onConfirm={() => mutate("commit", false)} /><ConfirmDialog title="Cancel this preview?" description="No questions will be added. You can upload a corrected file later." trigger={<Button variant="outline">Cancel preview</Button>} confirmLabel="Cancel preview" pendingLabel="Cancelling preview..." onConfirm={() => mutate("cancel")} /></>}<DownloadAction label="Errors JSON" href={`/api/v1/admin/transfers/file?kind=errors&format=JSON&jobId=${id}`} /><DownloadAction label="Errors Excel" href={`/api/v1/admin/transfers/file?kind=errors&format=EXCEL&jobId=${id}`} /></div>
      <DataTable label="Import rows" rows={(job.rows || []).slice((previewPage - 1) * 50, previewPage * 50).map(row => ({ ...row, id: String(row.rowNo) }))} total={job.totalCount} page={previewPage} limit={50} onPage={setPreviewPage} columns={[{ key: "row", title: "Row", render: row => row.rowNo }, { key: "question", title: "Question", render: row => <div className="max-w-reading whitespace-pre-wrap"><p>{row.externalId}</p><p>{row.stem}</p></div> }, { key: "state", title: "State", render: row => <StatusBadge>{row.state}</StatusBadge> }, { key: "errors", title: "Details", render: row => <span className="whitespace-pre-wrap">{row.errors.join("; ")}</span> }]} />
    </section>)}
    <h2 className="text-section font-medium">Import history</h2>{history.isPending ? <LoadingState label="Loading import history" /> : history.isError ? <ErrorState title="History unavailable" description="Retry loading jobs." onRetry={() => void history.refetch()} /> : history.data && <DataTable label="Import history" rows={history.data.items} total={history.data.total} page={page} limit={20} onPage={value => navigate("page", String(value))} columns={[{ key: "subject", title: "Subject", render: row => row.subjectName }, { key: "status", title: "Status", render: row => <StatusBadge>{row.status}</StatusBadge> }, { key: "count", title: "Imported / total", render: row => `${row.committedCount} / ${row.totalCount}` }, { key: "view", title: "Details", render: row => <Button variant="outline" onClick={() => navigate("job", row.id)}>View import</Button> }]} />}
    <Notice title="Question exports">Download the current filtered page as Excel or JSON from Question bank. Downloads contain administrator-only answer content. Mock-only rows retain their visibility and cannot enter practice through this importer. Mock-paper imports will connect when mock configuration is available.</Notice>
  </div>;
}
