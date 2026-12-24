"use client";

import { ArrowLeft, Check, Circle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const sections = [{ id: "nsct-overview", label: "Overview", group: "Guide" }, { id: "nsct-at-a-glance", label: "At a glance", group: "Guide" }, { id: "nsct-preparation", label: "Prepare", group: "Guide" }, { id: "nsct-eligibility", label: "Eligibility", group: "Eligibility" }, { id: "nsct-core", label: "Core syllabus", group: "Syllabus" }, { id: "nsct-domain", label: "Domain", group: "Syllabus" }, { id: "nsct-scoring", label: "Scoring", group: "Assessment" }, { id: "nsct-outcomes", label: "Outcomes", group: "Results" }, { id: "nsct-details", label: "Exam details", group: "Assessment" }];
const groups = [{ label: "Guide", href: "/exams" }, { label: "Eligibility", href: "/exams/eligibility" }, { label: "Syllabus", href: "/exams/syllabus" }, { label: "Assessment", href: "/exams/assessment" }, { label: "Results", href: "/exams/results" }];

export function ReadingRail() {
  const router = useRouter();
  const [active, setActive] = useState(sections[0].id);
  const [read, setRead] = useState<string[]>([]);
  const progress = Math.round((read.length / sections.length) * 100);
  const activeGroup = sections.find((section) => section.id === active)?.group ?? "Guide";
  const visibleSections = sections.filter((section) => section.group === activeGroup);

  useEffect(() => {
    const pageSections = Array.from(document.querySelectorAll<HTMLElement>("main > header, main > section")).slice(0, sections.length);
    pageSections.forEach((node, index) => { node.id = sections[index].id; node.classList.add("scroll-mt-8"); });
    const observer = new IntersectionObserver((entries) => { const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]; if (!visible) return; setActive(visible.target.id); setRead((current) => current.includes(visible.target.id) ? current : [...current, visible.target.id]); }, { rootMargin: "-18% 0px -55%", threshold: [0.1, 0.35, 0.7] });
    pageSections.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);

  return <nav aria-label="NSCT guide sections" className="fixed inset-x-0 top-0 z-30 flex justify-center px-2"><div className="relative w-full max-w-5xl rounded-b-xl border-x border-b border-border/80 bg-background/95 p-2 pt-3 shadow-lg backdrop-blur supports-[backdrop-filter]:bg-background/80"><div role="progressbar" aria-label="Guide reading progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} className="absolute inset-x-5 top-0 h-1 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${progress}%` }} /></div><div className="flex items-center gap-2"><button type="button" onClick={() => router.back()} className="flex shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:bg-muted" aria-label="Go back"><ArrowLeft className="size-3.5" aria-hidden="true" /><span className="hidden sm:inline">Back</span></button><span className="shrink-0 text-[11px] font-bold tabular-nums text-primary">{progress}%</span><div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">{groups.map((group) => <Link key={group.label} href={group.href} className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${activeGroup === group.label ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{group.label}</Link>)}</div></div><div className="mt-1 flex max-w-full items-center gap-1 overflow-x-auto border-t border-border/60 pt-1">{visibleSections.map((section) => { const isRead = read.includes(section.id); const isActive = active === section.id; return <a key={section.id} href={`#${section.id}`} aria-current={isActive ? "location" : undefined} className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${isActive ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}>{isRead ? <Check className="size-3" aria-hidden="true" /> : <Circle className="size-3" aria-hidden="true" />}<span>{section.label}</span><span className="sr-only">{isRead ? "read" : "unread"}</span></a>; })}</div></div></nav>;
}
