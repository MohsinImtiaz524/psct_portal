"use client";

import { useRef, useState } from "react";
import { z } from "zod";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AsyncButton } from "@/components/feedback/async-button";
import { LoadingState } from "@/components/feedback/loading-state";
import { AgentLoader, agentLoaderStages } from "@/components/feedback/agent-loader";
import { EmptyState, ErrorState, ForbiddenState } from "@/components/feedback/states";
import { Notice } from "@/components/feedback/notice";
import { FormField } from "@/components/forms/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { StatusBadge } from "@/components/shared/status-badge";
import { SearchField } from "@/components/shared/search-field";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { StudyReminderNotice } from "@/modules/student-dashboard/components/daily-study-reminder";
import { toast } from "sonner";
import { ArenaBadgeArt } from "@/modules/arena/components/ArenaBadgeArt";
import { ARENA_BADGES } from "@/modules/arena/badges";

const notices = {
  info: ["Background refresh", "Keep existing content visible while checking for updates."],
  success: ["Changes saved", "Show this only after the server confirms the change."],
  warning: ["Unsaved changes", "Your selections have not been saved yet."],
  offline: ["You are offline", "Keep your input. Reconnect before retrying the save."],
  error: ["Could not save changes", "Your input is still here. Retry when the connection is available."],
} as const;

export function DesignPreview() {
  const [query, setQuery] = useState("");
  const [email, setEmail] = useState("");
  const [fieldError, setFieldError] = useState<string>();
  const [validated, setValidated] = useState(false);
  const [pending, setPending] = useState(false);
  const [tone, setTone] = useState<keyof typeof notices>("info");
  const [confirmed, setConfirmed] = useState(false);
  const [retried, setRetried] = useState(false);
  const [reminderVisible, setReminderVisible] = useState(true);
  const failOnce = useRef(true);
  const samples = ["Draft example", "Published example", "Archived example"].filter((label) => label.toLowerCase().includes(query.toLowerCase()));

  return (
    <main className="mx-auto w-full max-w-content space-y-10 px-5 py-8 sm:px-8 sm:py-12">
      <div className="flex items-center justify-between gap-4 border-b pb-5">
        <p className="text-sm font-medium tracking-tight">NSCT <span className="text-muted-foreground">/ Component preview</span></p>
        <ThemeToggle />
      </div>
      <PageHeader title="Simple, clear, consistent." description="A local design-system preview. All states and records below are illustrative; these controls do not create accounts, save answers, or change content." />

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="controls-heading" className="min-w-0 space-y-5">
          <h2 id="controls-heading" className="text-section font-semibold">Everyday controls</h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" onClick={() => document.getElementById("example-form")?.scrollIntoView({ block: "center" })}>Primary action <ArrowRight aria-hidden="true" /></Button>
            <Button type="button" variant="outline" onClick={() => setQuery("")}>Reset filter</Button>
            <Button type="button" disabled>Unavailable</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AsyncButton pending={pending} pendingLabel="Saving example..." type="button">Save example</AsyncButton>
            <Button type="button" variant="outline" aria-pressed={pending} onClick={() => setPending(!pending)}>Toggle pending example</Button>
          </div>
          <p className="text-xs text-muted-foreground">Pending is controlled explicitly here. Real features bind it to their request lifecycle.</p>
          <SearchField value={query} onValueChange={setQuery} label="Search example states" placeholder="Filter example states" />
          {samples.length ? <ul className="divide-y rounded-xl border" aria-label="Example states">{samples.map((label) => <li key={label} className="px-4 py-3 text-sm">{label}</li>)}</ul>
            : <EmptyState title="No matches" description="Try a different search or clear the example filter." action={<Button type="button" variant="outline" onClick={() => setQuery("")}>Clear filter</Button>} />}
        </section>

        <section aria-labelledby="form-heading" className="min-w-0 space-y-5">
          <h2 id="form-heading" className="text-section font-semibold">Form feedback</h2>
          <form id="example-form" noValidate className="space-y-4 rounded-xl border p-5" onSubmit={(event) => {
            event.preventDefault();
            const valid = z.email().safeParse(email).success;
            setFieldError(valid ? undefined : "Enter a valid email address."); setValidated(valid);
          }}>
            <FormField label="Example email" description="Used only to preview validation. No request is sent." error={fieldError} required>
              {(control) => <Input {...control} type="email" value={email} onChange={(event) => { setEmail(event.target.value); setValidated(false); }} autoComplete="off" placeholder="name@example.com" />}
            </FormField>
            <Button type="submit" variant="outline">Validate example</Button>
            {validated && <Notice tone="success" title="Example validated">No account was created.</Notice>}
          </form>
          <div className="flex flex-wrap gap-2" aria-label="Status examples">
            <StatusBadge>Draft</StatusBadge><StatusBadge tone="success">Published</StatusBadge><StatusBadge tone="warning">Scheduled</StatusBadge><StatusBadge tone="danger">Disabled</StatusBadge><StatusBadge tone="info">In progress</StatusBadge>
          </div>
          <ConfirmDialog title="Confirm preview action" description="This tests confirmation and failure recovery only. The first confirmation intentionally fails; retry succeeds. No content will be changed."
            trigger={<Button variant="outline">Review preview action</Button>} confirmLabel="Confirm example" pendingLabel="Confirming example..."
            onConfirm={async () => { if (failOnce.current) { failOnce.current = false; throw new Error("Synthetic failure; never display raw errors"); } setConfirmed(true); }} />
          {confirmed && <p role="status" className="text-sm text-success">Preview action confirmed.</p>}
        </section>
      </div>

      <section aria-labelledby="feedback-heading" className="space-y-5 border-t pt-8">
        <h2 id="feedback-heading" className="text-section font-semibold">Keep people informed</h2>
        <p className="text-sm text-muted-foreground">Lime reminders, lavender information, mint success, peach warnings, and distinct error feedback. Optional reminder copy shortens in narrow containers and short windows.</p>
        <div className="max-w-reading" data-testid="study-reminder-example">{reminderVisible ? <StudyReminderNotice onDismiss={() => setReminderVisible(false)} /> : <Button variant="outline" onClick={() => setReminderVisible(true)}>Show study reminder</Button>}</div>
        <div className="flex flex-wrap gap-2" aria-label="Choose feedback example">
          {(Object.keys(notices) as (keyof typeof notices)[]).map((key) => <Button key={key} type="button" variant={tone === key ? "secondary" : "outline"} aria-pressed={tone === key} onClick={() => setTone(key)}>{key[0].toUpperCase() + key.slice(1)}</Button>)}
        </div>
        <div data-testid="notice-example"><Notice tone={tone} title={notices[tone][0]}>{notices[tone][1]}</Notice></div>
        <Button variant="outline" onClick={() => toast[tone === "offline" ? "warning" : tone](notices[tone][0], { description: notices[tone][1] })}>Preview notification toast</Button>
        <Notice tone="warning" title="A newer version is available">Keep the current draft while reviewing the latest saved version. Never overwrite unsaved work silently.</Notice>
      </section>

      <section aria-labelledby="arena-badges-heading" className="space-y-5 border-t pt-8">
        <div><h2 id="arena-badges-heading" className="text-section font-semibold">Learning Arena badges</h2><p className="mt-1 text-sm text-muted-foreground">The supplied animated badge artwork. The left card shows an unlocked badge; the right card shows the locked treatment.</p></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Object.values(ARENA_BADGES).map((badge) => (
            <div key={badge.code} className="rounded-xl border bg-card p-4 text-center">
              <div className="flex items-end justify-center gap-3">
                <div><ArenaBadgeArt code={badge.code} unlocked size={82} /><p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-success">Unlocked</p></div>
                <div className="rounded-lg border border-dashed bg-muted/50 p-2"><ArenaBadgeArt code={badge.code} unlocked={false} size={58} /><p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Locked</p></div>
              </div>
              <p className="mt-3 text-sm font-bold">{badge.name}</p>
              <p className="mt-1 text-xs text-muted-foreground">{badge.description}</p>
            </div>
          ))}
        </div>
      </section>
      <section aria-labelledby="states-heading" className="space-y-5">
        <h2 id="states-heading" className="text-section font-semibold">Useful states, quiet presentation</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4 rounded-xl border p-6"><h3 className="text-sm font-medium">Local loading</h3><LoadingState label="Loading example content" /></div>
          <EmptyState title="Nothing here yet" description="Explain what belongs here and offer the next useful action. A failed query must never appear as an empty result." />
          <ErrorState title="Content could not load" description="Preserve the current page and offer a clear way to retry." onRetry={() => setRetried(true)} />
          <ForbiddenState title="This area is restricted" description="Explain the access requirement without revealing private records or replacing server-side authorization." />
        </div>
        {retried && <p role="status" className="text-sm text-info">Preview retry requested. No network request was sent.</p>}
      </section>
      <section aria-labelledby="agent-loaders-heading" className="space-y-5 border-t pt-8">
        <div><h2 id="agent-loaders-heading" className="text-section font-semibold">Agent progress loaders</h2><p className="mt-1 text-sm text-muted-foreground">Reusable states for future assistant work. Motion respects the reduced-motion setting.</p></div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{agentLoaderStages.map(stage => <AgentLoader key={stage} stage={stage} className="border bg-card" />)}</div>
      </section>
      <footer className="border-t pt-5 text-xs leading-relaxed text-muted-foreground">Development fixture. No real student data or performance metrics. Theme values remain adjustable in the canonical stylesheet.</footer>
    </main>
  );
}
