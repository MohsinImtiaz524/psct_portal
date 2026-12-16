"use client";
import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { apiRequest } from "@/lib/api-client";
import type { StudentCatalogue, StudentSubjectDetail } from "../contracts";
import { PageHeader } from "@/components/shared/page-header";
import { SearchField } from "@/components/shared/search-field";
import { StatusBadge } from "@/components/shared/status-badge";
import { DataTable } from "@/components/shared/data-table";
import { Button, buttonVariants } from "@/components/ui/button";
import { AsyncButton } from "@/components/feedback/async-button";
import { LoadingState } from "@/components/feedback/loading-state";
import { ErrorState, EmptyState } from "@/components/feedback/states";
import { Notice } from "@/components/feedback/notice";
import { BookOpen, Box, Brain, Calculator, ChevronRight, CircleHelp, Cpu, Database, Globe2, GraduationCap, Laptop, ListChecks, Network, Settings, ShieldCheck, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

function useFilters() {
  const params = useSearchParams(), router = useRouter(), pathname = usePathname();
  const search = params.get("search") || "", scope = params.get("scope") === "all" ? "all" : "programme", page = Math.max(1, Math.min(10000, Number(params.get("page")) || 1));
  function change(key: string, value: string) { const next = new URLSearchParams(params); if (value) next.set(key, value); else next.delete(key); if (key !== "page") next.delete("page"); router.replace(`${pathname}?${next}`, { scroll: false }); }
  return { search, scope, page, change, query: new URLSearchParams({ search, scope, page: String(page), limit: "12" }).toString() };
}

function SummaryMetric({ icon: Icon, count, label }: { icon: typeof BookOpen; count: number; label: string }) {
  return <div className="flex min-h-24 items-center gap-4 px-5 py-4 sm:px-6 sm:py-5 [&:not(:last-child)]:border-b sm:[&:not(:last-child)]:border-r sm:[&:not(:last-child)]:border-b-0">
    <span className="flex size-12 shrink-0 items-center justify-center rounded-surface bg-primary/10 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
    <div><p className="text-2xl font-semibold tabular-nums leading-none">{count.toLocaleString()}</p><p className="mt-1 text-sm text-muted-foreground">{label}</p></div>
  </div>;
}

function SubjectCard({ subject }: { subject: StudentCatalogue["items"][number] }) {
  const name = subject.name.toLowerCase();
  const Icon = name.includes("network") ? Network : name.includes("algorithm") || name.includes("machine learning") ? Cpu : name.includes("database") || name.includes("data structures") ? Database : name.includes("security") ? ShieldCheck : name.includes("operating") ? Settings : name.includes("language") ? Globe2 : name.includes("programming fundamentals") ? Calculator : name.includes("object oriented") ? Box : name.includes("computer") ? Laptop : name.includes("intelligence") ? Brain : BookOpen;
  return <article className="flex h-full min-h-[18rem] min-w-0 flex-col rounded-surface border border-primary/10 bg-card p-5 shadow-subtle transition-colors hover:border-primary/30 sm:p-6">
    <div className="flex items-start justify-between gap-3">
      <span className="flex size-20 shrink-0 items-center justify-center rounded-[1.5rem] bg-primary/10 text-primary"><Icon className="size-10" strokeWidth={1.8} aria-hidden="true" /></span>
      <Link aria-label={`Open ${subject.name}${subject.practiceEnabled ? ", practice enabled" : ", practice disabled"}`} title={`Open ${subject.name}`} className={cn(buttonVariants({ variant: "secondary", size: "icon-lg", className: "rounded-full bg-primary/5 text-foreground hover:bg-primary/10" }))} href={`/subjects/${subject.id}`}><ChevronRight className="size-6" aria-hidden="true" /></Link>
    </div>
    <h3 className="mt-5 line-clamp-2 min-h-14 text-xl font-semibold leading-7 tracking-tight"><Link className="hover:text-primary" href={`/subjects/${subject.id}`}>{subject.name}</Link></h3>
    <p className="mt-1 truncate text-xs uppercase tracking-wide text-muted-foreground">{subject.code}</p>
    <p className="mt-5 flex min-h-6 flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground"><span className="inline-flex items-center gap-2"><BookOpen className="size-5 shrink-0 text-foreground" aria-hidden="true" />{subject.topicCount} {subject.topicCount === 1 ? "Topic" : "Topics"}</span><span aria-hidden="true">·</span><span className="inline-flex items-center gap-2"><CircleHelp className="size-5 shrink-0 text-foreground" aria-hidden="true" />{subject.publishedCount} {subject.publishedCount === 1 ? "Question" : "Questions"}</span></p>
    <div className="mt-auto flex min-h-14 items-center gap-3 border-t border-primary/10 pt-4">
      <Icon className="size-7 shrink-0 text-primary" strokeWidth={1.8} aria-hidden="true" />
      <span className="min-w-0 truncate font-medium text-primary">{subject.classification === "CORE" ? "Shared Core" : subject.classification === "DOMAIN" ? "Domain" : "Subject"}</span>
      <span className={cn("ml-auto shrink-0 text-right text-xs", subject.practiceEnabled ? "text-success" : "text-muted-foreground")}>{subject.practiceEnabled ? "Practice enabled" : "Practice disabled"}</span>
    </div>
  </article>;
}
export function StudentWorkspace({ userId, name, overview = false }: { userId: string; name: string | null; overview?: boolean }) {
  const filters = useFilters();
  const requestQuery = overview ? `${filters.query}&summary=true` : filters.query;
  const query = useQuery({ queryKey: ["student-dashboard", userId, "catalogue", requestQuery], queryFn: () => apiRequest<StudentCatalogue>(`/api/v1/student/subjects?${requestQuery}`), placeholderData: keepPreviousData });
  const data = query.data;
  const firstName = name?.trim().split(/\s+/)[0] || "there";
  const subjectCards = data?.items.map(subject => <SubjectCard key={subject.id} subject={subject} />);
  if (overview) return <div className="space-y-7">
    {data && <>
      <section className="relative isolate flex min-h-52 overflow-hidden rounded-surface border border-primary/10 bg-primary/[0.045] p-6 sm:min-h-56 sm:p-8 lg:items-center lg:px-9" aria-labelledby="dashboard-welcome">
        <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-20 -z-10 size-72 rounded-full bg-primary/10 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute right-44 bottom-[-7rem] -z-10 size-64 rounded-full bg-accent/60 blur-3xl" />
        <div className="max-w-2xl">
          <p className="mb-2 flex items-center gap-2 text-sm font-medium text-primary"><Sparkles className="size-4" aria-hidden="true" /> Your learning space</p>
          <h1 id="dashboard-welcome" className="text-page font-semibold tracking-tight">Welcome back, <span className="text-primary">{firstName}</span> <span aria-hidden="true">👋</span></h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">Explore your subjects, practice questions and keep learning{data.programme ? ` in ${data.programme.name}` : " at your own pace"}.</p>
          {data.programme && <div className="mt-5 inline-flex max-w-full items-center gap-2 rounded-control border bg-background px-4 py-2.5 text-sm font-medium"><GraduationCap className="size-5 shrink-0 text-primary" aria-hidden="true" /><span className="truncate">{data.programme.name}</span><ChevronRight className="size-4 shrink-0 text-primary" aria-hidden="true" /></div>}
          {!data.programme && <Link href="/profile" className={buttonVariants({ variant: "outline", className: "mt-5" })}>Complete your profile <ChevronRight aria-hidden="true" /></Link>}
        </div>
        <div aria-hidden="true" className="absolute bottom-5 right-8 hidden size-36 items-center justify-center rounded-full bg-background/80 text-primary md:flex lg:right-16 lg:size-44"><GraduationCap className="size-20 lg:size-24" strokeWidth={1.2} /></div>
      </section>
      <section aria-label="Learning overview" className="grid overflow-hidden rounded-surface border bg-card sm:grid-cols-3">
        <SummaryMetric icon={BookOpen} count={data.total} label="Subjects" />
        <SummaryMetric icon={ListChecks} count={data.summary?.topics ?? 0} label="Topics" />
        <SummaryMetric icon={CircleHelp} count={data.summary?.questions ?? 0} label="Questions" />
      </section>
    </>}
    {query.isPending ? <LoadingState label="Loading your subjects" /> : <>
      {query.isError && <ErrorState title="Subjects could not load" description="Your filters are retained. Check your connection and try again." onRetry={() => void query.refetch()} />}
      {data && <>
        {!data.profileReady && <Notice title="Complete your academic profile">Choose your programme, university and semester in <Link className="underline" href="/profile">your profile</Link> to see your own subjects. You can still browse all published subjects.</Notice>}
        <section aria-labelledby="explore-subjects">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div><h2 id="explore-subjects" className="text-page font-semibold tracking-tight">Explore your subjects</h2><p className="mt-1 text-sm text-muted-foreground">Discover subjects and practice your concepts.</p></div>
            <SearchField label="Search subjects" placeholder="Search subjects..." value={filters.search} onValueChange={value => filters.change("search", value)} />
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Subject scope"><Button size="sm" variant={filters.scope === "all" ? "default" : "outline"} aria-pressed={filters.scope === "all"} onClick={() => filters.change("scope", "all")}>All subjects</Button><Button size="sm" variant={filters.scope === "programme" ? "default" : "outline"} aria-pressed={filters.scope === "programme"} onClick={() => filters.change("scope", "programme")}>My programme</Button></div>
            <p className="text-sm text-muted-foreground">{data.total} {data.total === 1 ? "subject" : "subjects"} available</p>
          </div>
        </section>
        {query.isFetching && <p role="status" className="text-sm text-muted-foreground">Updating subjects...</p>}
        {!data.items.length ? <EmptyState title={filters.scope === "programme" && !data.profileReady ? "Choose your programme" : "No subjects to show"} description={filters.search ? "Try another subject name or code." : filters.scope === "all" ? "Published practice content will appear here when it becomes available." : "Complete your profile or browse published subjects across programmes."} action={<Button variant="outline" onClick={() => filters.change(filters.search ? "search" : "scope", filters.search ? "" : "all")}>{filters.search ? "Clear search" : "Browse published subjects"}</Button>} /> : <div aria-busy={query.isFetching} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{subjectCards}</div>}
        {!!data.items.length && <nav aria-label="Subjects pagination" className="flex flex-wrap items-center justify-between gap-3 text-sm"><p>{data.total} subjects · Page {data.page} of {Math.max(1, Math.ceil(data.total / data.limit))}</p><div className="flex gap-2"><Button variant="outline" disabled={data.page <= 1 || query.isPlaceholderData} onClick={() => filters.change("page", String(data.page - 1))}>Previous</Button><Button variant="outline" disabled={data.page * data.limit >= data.total || query.isPlaceholderData} onClick={() => filters.change("page", String(data.page + 1))}>Next</Button></div></nav>}
      </>}
    </>}
  </div>;
  return <div className="space-y-6"><PageHeader title="Your subjects" description="Explore your programme's core and domain subjects, or browse published practice content across programmes." actions={<Link href="/profile" className={buttonVariants({ variant: "outline" })}>Edit profile</Link>} />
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
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const filters = useFilters();
  const query = useQuery({ queryKey: ["student-dashboard", userId, "subject", id, filters.query], queryFn: () => apiRequest<StudentSubjectDetail>(`/api/v1/student/subjects/${id}?${filters.query}`), placeholderData: keepPreviousData });
  if (query.isPending) return <LoadingState label="Loading subject topics" />;
  if (query.isError || !query.data) return <ErrorState title="Subject unavailable" description="It may have been archived or its content is unavailable. Retry or return to your subjects." onRetry={() => void query.refetch()} action={<div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => void query.refetch()}>Retry</Button><Link className={buttonVariants({ variant: "outline" })} href="/subjects">Back to subjects</Link></div>} />;
  const { subject, topics, total, page, limit } = query.data;

  async function handleStartPractice() {
    setStartError(null);
    setStarting(true);
    try {
      const res = await apiRequest<{ attemptId: string }>("/api/v1/student/practice/start", {
        subjectId: id,
        mode: "RANDOM",
      });
      router.push(`/practice/${res.attemptId}`);
    } catch (err) {
      setStartError(err instanceof Error ? err.message : "Could not start practice.");
    } finally {
      setStarting(false);
    }
  }

  return <div className="space-y-6"><Link href="/subjects" className="text-sm underline">Back to subjects</Link><PageHeader title={subject.name} description={`${subject.code} · ${subject.publishedCount} published practice questions`} actions={subject.practiceEnabled && subject.publishedCount > 0 ? <AsyncButton pending={starting} pendingLabel="Starting practice..." onClick={handleStartPractice}>Start Practice</AsyncButton> : undefined} /><div className="flex flex-wrap gap-2">{subject.classification && <StatusBadge tone="info">{subject.classification === "CORE" ? "Shared core" : "Domain"}</StatusBadge>}<StatusBadge tone={subject.practiceEnabled ? "success" : "warning"}>{subject.practiceEnabled ? "Practice enabled" : "Practice disabled"}</StatusBadge></div>
    {startError && <Notice tone="error" title="Could not start practice">{startError}</Notice>}
    {!subject.practiceEnabled && <Notice title="Practice is disabled">You can browse the topic list. New sessions are unavailable for this subject.</Notice>}
    {subject.publishedCount === 0 && <Notice title="Questions are not published yet">Topics are listed below. Practice content will become available after publication.</Notice>}
    <SearchField label="Search topics" value={filters.search} onValueChange={value => filters.change("search", value)} />
    <section aria-label="Subject topics" aria-busy={query.isFetching} className="space-y-4"><h2 className="text-section font-semibold">Topics</h2>{query.isFetching && <p role="status" className="text-sm text-muted-foreground">Updating topics...</p>}<DataTable label="Topics" rows={topics} total={total} page={page} limit={limit} onPage={value => filters.change("page", String(value))} columns={[{ key: "name", title: "Topic", render: topic => <div><p className="font-medium">{topic.name}</p><p className="text-xs text-muted-foreground">{topic.code}</p></div> }, { key: "count", title: "Published questions", render: topic => topic.publishedCount }]} /></section>
  </div>;
}
