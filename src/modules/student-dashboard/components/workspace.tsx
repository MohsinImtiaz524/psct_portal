"use client";
import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { apiRequest } from "@/lib/api-client";
import type { PendingPractice, StudentCatalogue, StudentSubjectDetail } from "../contracts";
import { PageHeader } from "@/components/shared/page-header";
import { SearchField } from "@/components/shared/search-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable } from "@/components/shared/data-table";
import { Button, buttonVariants } from "@/components/ui/button";
import { AsyncButton } from "@/components/feedback/async-button";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState, EmptyState } from "@/components/feedback/states";
import { Notice } from "@/components/feedback/notice";
import { BookOpen, Box, Brain, Calculator, CircleHelp, Cpu, Database, Globe2, Laptop, Network, Settings, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
import { AssessmentPrecheck } from "@/modules/assessment/components/AssessmentPrecheck";
import { DailyStudyReminder } from "./daily-study-reminder";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function useFilters() {
  const params = useSearchParams(), router = useRouter(), pathname = usePathname();
  const search = params.get("search") || "", scope = params.get("scope") === "all" ? "all" : "programme", page = Math.max(1, Math.min(10000, Number(params.get("page")) || 1));
  function change(key: string, value: string) { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); if (key !== "page") next.delete("page"); router.replace(`${pathname}?${next}`, { scroll: false }); }
  return { search, scope, page, change, query: new URLSearchParams({ search, scope, page: String(page), limit: "12" }).toString() };
}

function SubjectCard({ subject }: { subject: StudentCatalogue["items"][number] }) {
  const name = subject.name.toLowerCase();
  const Icon = name.includes("network") ? Network : name.includes("algorithm") || name.includes("machine learning") ? Cpu : name.includes("database") || name.includes("data structures") ? Database : name.includes("security") ? ShieldCheck : name.includes("operating") ? Settings : name.includes("language") ? Globe2 : name.includes("programming fundamentals") ? Calculator : name.includes("object oriented") ? Box : name.includes("computer") ? Laptop : name.includes("intelligence") ? Brain : BookOpen;
  return <Link href={`/subjects/${subject.id}`} className="group block h-full rounded-surface outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
    <article className="flex h-full min-h-[18rem] min-w-0 flex-col rounded-surface border border-border bg-card p-5 shadow-subtle transition-all duration-200 group-hover:-translate-y-0.5 group-hover:border-foreground/30 group-hover:shadow-feature group-active:translate-y-0 sm:p-6">
    <div className="flex items-start justify-between gap-3">
      <span className="flex size-16 shrink-0 items-center justify-center rounded-2xl border border-foreground/10 bg-secondary/65 text-foreground transition-transform duration-200 group-hover:scale-[1.04] dark:border-border dark:bg-secondary"><Icon className="size-8" strokeWidth={1.8} aria-hidden="true" /></span>
      <span className={cn("shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium", subject.practiceEnabled ? "border-success/25 bg-success-surface text-success" : "border-border bg-muted text-muted-foreground")}>{subject.practiceEnabled ? "Active" : "Disabled"}</span>
    </div>
    <h3 className="mt-5 line-clamp-2 min-h-14 text-xl font-bold leading-7 tracking-tight text-foreground">{subject.name}</h3>
    <p className="mt-1 truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">{subject.code}</p>
    <p className="mt-4 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground"><span className="inline-flex items-center gap-1.5"><BookOpen className="size-4 shrink-0 text-brand-green" aria-hidden="true" />{subject.topicCount} {subject.topicCount === 1 ? "Topic" : "Topics"}</span><span aria-hidden="true">·</span><span className="inline-flex items-center gap-1.5"><CircleHelp className="size-4 shrink-0 text-brand-green" aria-hidden="true" />{subject.publishedCount} {subject.publishedCount === 1 ? "Question" : "Questions"}</span></p>
    <div className="mt-auto flex min-h-12 items-center gap-2 border-t border-border pt-4">
      <span className="min-w-0 truncate text-sm font-semibold text-brand-green">{subject.classification === "CORE" ? "Shared Core" : subject.classification === "DOMAIN" ? "Domain" : "Subject"}</span>
      <span className="ml-auto shrink-0 text-xs font-semibold text-foreground transition-transform group-hover:translate-x-0.5">Open →</span>
    </div>
    </article>
  </Link>;
}
export function StudentWorkspace({ userId }: { userId: string }) {
  const filters = useFilters();
  const requestQuery = filters.query;
  const query = useQuery({ queryKey: ["student-dashboard", userId, "catalogue", requestQuery], queryFn: () => apiRequest<StudentCatalogue>(`/api/v1/student/subjects?${requestQuery}`), placeholderData: keepPreviousData });
  const data = query.data;
  const pendingPractices = useQuery({ queryKey: ["student-dashboard", userId, "pending-practices"], queryFn: () => apiRequest<PendingPractice[]>("/api/v1/student/practice/pending") });
  const subjectCards = data?.items.map(subject => <SubjectCard key={subject.id} subject={subject} />);
  return <div className="space-y-6"><PageHeader title="Your subjects" description="Explore your programme's core and domain subjects, or browse published practice content across programmes." hideTitleOnMobile actions={<Link href="/profile/edit" className={buttonVariants({ variant: "outline" })}>Edit profile</Link>} /><DailyStudyReminder userId={userId} />
    {pendingPractices.data && pendingPractices.data.length > 0 && <section aria-labelledby="continue-practice-title" className="space-y-3 rounded-surface border border-primary/15 bg-card p-4 sm:p-5"><div><h2 id="continue-practice-title" className="text-section font-semibold">Continue practice</h2><p className="text-sm text-muted-foreground">Resume an unfinished session where you left off.</p></div><div className="grid gap-3 sm:grid-cols-2">{pendingPractices.data.map((practice) => <article key={practice.attemptId} className="flex items-center justify-between gap-3 rounded-control border p-3"><div className="min-w-0"><p className="truncate font-medium">{practice.subjectName}{practice.topicName ? ` · ${practice.topicName}` : ""}</p><p className="text-sm text-muted-foreground">{practice.answeredCount} of {practice.assignedCount} answered</p></div><Link className={buttonVariants({ variant: "outline", size: "sm" })} href={`/practice/${practice.attemptId}`}>Resume</Link></article>)}</div></section>}
    {query.isPending ? <LoadingState label="Loading your subjects" /> : <>
      {query.isError && <ErrorState title="Subjects could not load" description="Your filters are retained. Check your connection and try again." onRetry={() => void query.refetch()} />}
      {data && <>
        {!data.profileReady && <Notice title="Complete your academic profile">Choose your programme, university and semester in <Link className="underline" href="/profile">your profile</Link> to see your own subjects. You can still browse all published subjects.</Notice>}
        {data.programme && <section className="rounded-surface border p-5"><p className="text-sm text-muted-foreground">Your programme</p><h2 className="text-section font-semibold">{data.programme.name}</h2>{data.programme.lifecycle !== "ACTIVE" && <p className="mt-2 text-sm text-warning">This programme is no longer active. Update your profile or browse all published subjects.</p>}</section>}
        <div className="flex flex-wrap items-center justify-between gap-4"><div className="flex flex-wrap gap-2" role="group" aria-label="Subject scope"><Button variant={filters.scope === "programme" ? "default" : "outline"} aria-pressed={filters.scope === "programme"} onClick={() => filters.change("scope", "programme")}>My programme</Button><Button variant={filters.scope === "all" ? "default" : "outline"} aria-pressed={filters.scope === "all"} onClick={() => filters.change("scope", "all")}>All published subjects</Button></div><SearchField label="Search subjects" value={filters.search} onValueChange={value => filters.change("search", value)} /></div>
        {query.isFetching && <p role="status" className="text-sm text-muted-foreground">Updating subjects...</p>}
        {!data.items.length ? <EmptyState title={filters.scope === "programme" && !data.profileReady ? "Choose your programme" : "No subjects to show"} description={filters.search ? "Try another subject name or code." : filters.scope === "all" ? "Published practice content will appear here when it becomes available." : "Complete your profile or browse published subjects across programmes."} action={<Button variant="outline" onClick={() => filters.change(filters.search ? "search" : "scope", filters.search ? "" : "all")}>{filters.search ? "Clear search" : "Browse published subjects"}</Button>} /> : <>
          <div aria-busy={query.isFetching} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{subjectCards}</div>
          <nav aria-label="Subjects pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm"><p>{data.total} subjects · Page {data.page} of {Math.max(1, Math.ceil(data.total / data.limit))}</p><div className="flex gap-2"><Button variant="outline" disabled={data.page <= 1 || query.isPlaceholderData} onClick={() => filters.change("page", String(data.page - 1))}>Previous</Button><Button variant="outline" disabled={data.page * data.limit >= data.total || query.isPlaceholderData} onClick={() => filters.change("page", String(data.page + 1))}>Next</Button></div></nav>
        </>}
      </>}
    </>}
  </div>;
}

export function StudentSubjectWorkspace({ userId, id }: { userId: string; id: string }) {
  const router = useRouter();
  const [startingTarget, setStartingTarget] = useState<string | null>(null);
  const [confirmStart, setConfirmStart] = useState(false);
  const [selectedTopic, setSelectedTopic] = useState<{ id: string; name: string } | null>(null);
  const [resumeAttemptId, setResumeAttemptId] = useState<string | null>(null);
  const [startError, setStartError] = useRouteFeedbackState<string | null>(null);
  const filters = useFilters();
  const query = useQuery({ queryKey: ["student-dashboard", userId, "subject", id, filters.query], queryFn: () => apiRequest<StudentSubjectDetail>(`/api/v1/student/subjects/${id}?${filters.query}`), placeholderData: keepPreviousData });
  const pendingPractices = useQuery({ queryKey: ["student-dashboard", userId, "pending-practices"], queryFn: () => apiRequest<PendingPractice[]>("/api/v1/student/practice/pending") });
  if (query.isPending) return <LoadingState label="Loading subject topics" />;
  if (query.isError || !query.data) return <ErrorState title="Subject unavailable" description="It may have been archived or its content is unavailable. Retry or return to your subjects." onRetry={() => void query.refetch()} action={<div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => void query.refetch()}>Retry</Button><Link className={buttonVariants({ variant: "outline" })} href="/subjects">Back to subjects</Link></div>} />;
  const { subject, topics, total, page, limit } = query.data;

  const pendingForSubject = pendingPractices.data?.find((practice) => practice.subjectId === id && practice.topicId === null);
  const pendingForTopic = (topicId: string) => pendingPractices.data?.find((practice) => practice.subjectId === id && practice.topicId === topicId);

  async function handleStartPractice() {
    setStartError(null);
    const target = selectedTopic?.id ?? "subject";
    setStartingTarget(target);
    try {
      const res = await apiRequest<{ attemptId: string; resumed: boolean }>("/api/v1/student/practice/start", {
        subjectId: id,
        ...(selectedTopic ? { topicId: selectedTopic.id } : {}),
        mode: "RANDOM",
      });
      try { sessionStorage.setItem(`nsct-practice-confirmed:${res.attemptId}`, "yes"); } catch { /* The next screen can still show its safety precheck. */ }
      setConfirmStart(false);
      router.push(`/practice/${res.attemptId}`);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Could not start practice.");
    } finally {
      setStartingTarget(null);
    }
  }

  return <div className="space-y-6"><Link href="/subjects" className="text-sm underline">Back to subjects</Link><PageHeader title={subject.name} description={`${subject.code} · ${subject.publishedCount} published practice questions`} actions={subject.practiceEnabled && subject.publishedCount > 0 ? <AsyncButton pending={startingTarget === "subject"} disabled={Boolean(startingTarget) && startingTarget !== "subject"} pendingLabel="Starting practice..." onClick={() => { setSelectedTopic(null); setResumeAttemptId(pendingForSubject?.attemptId ?? null); setConfirmStart(true); }}>{pendingForSubject ? "Resume Subject Practice" : "Practice All Topics"}</AsyncButton> : undefined} /><div className="flex flex-wrap gap-2">{subject.classification && <StatusBadge tone="info">{subject.classification === "CORE" ? "Shared core" : "Domain"}</StatusBadge>}<StatusBadge tone={subject.practiceEnabled ? "success" : "warning"}>{subject.practiceEnabled ? "Practice enabled" : "Practice disabled"}</StatusBadge></div>
    <Dialog open={confirmStart} onOpenChange={setConfirmStart}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader className="sr-only">
          <DialogTitle>{resumeAttemptId ? "Resume Practice Session" : selectedTopic ? `Practice: ${selectedTopic.name}` : "Practice Session"}</DialogTitle>
          <DialogDescription>{resumeAttemptId ? "Continue your saved practice." : "Start a 10-question practice session."}</DialogDescription>
        </DialogHeader>
        <AssessmentPrecheck title={resumeAttemptId ? "Resume Practice Session" : selectedTopic ? `Practice: ${selectedTopic.name}` : "Practice Session"} practiceMode dialogMode isResume={Boolean(resumeAttemptId)} description={resumeAttemptId ? "Your saved answers are waiting. Continue this session from where you left off." : `This will start a 10-question session${selectedTopic ? ` from ${selectedTopic.name}` : " across all topics"}. Your answers are saved and scored on the server.`} onCancel={() => setConfirmStart(false)} onStart={handleStartPractice} />
      </DialogContent>
    </Dialog>
    {startError && <Notice tone="error" title="Could not start practice">{startError}</Notice>}
    {!subject.practiceEnabled && <Notice title="Practice is disabled">You can browse the topic list. New sessions are unavailable for this subject.</Notice>}
    {subject.publishedCount === 0 && <Notice title="Questions are not published yet">Topics are listed below. Practice content will become available after publication.</Notice>}
    <SearchField label="Search topics" value={filters.search} onValueChange={value => filters.change("search", value)} />
    <section aria-label="Subject topics" aria-busy={query.isFetching} className="space-y-4"><h2 className="text-section font-semibold">Topics</h2>{query.isFetching && <p role="status" className="text-sm text-muted-foreground">Updating topics...</p>}<DataTable label="Topics" rows={topics} total={total} page={page} limit={limit} onPage={value => filters.change("page", String(value))} columns={[{ key: "name", title: "Topic", render: topic => <div><p className="font-medium">{topic.name}</p><p className="text-xs text-muted-foreground">{topic.code}</p></div> }, { key: "count", title: "Published questions", render: topic => topic.publishedCount }, { key: "practice", title: "Practice", render: topic => topic.publishedCount > 0 && subject.practiceEnabled ? <AsyncButton pending={startingTarget === topic.id} disabled={Boolean(startingTarget) && startingTarget !== topic.id} pendingLabel="Starting..." onClick={() => { const pending = pendingForTopic(topic.id); setSelectedTopic({ id: topic.id, name: topic.name }); setResumeAttemptId(pending?.attemptId ?? null); setConfirmStart(true); }}>{pendingForTopic(topic.id) ? "Resume" : "Play"}</AsyncButton> : <span className="text-sm text-muted-foreground">Unavailable</span> }]} /></section>
  </div>;
}
