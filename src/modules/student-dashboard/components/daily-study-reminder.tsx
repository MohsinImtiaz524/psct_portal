"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BellRing, X } from "lucide-react";
import { Button } from "@/components/ui/button";

function localDayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function DailyStudyReminder({ userId }: { userId: string }) {
  const [visible, setVisible] = useState(false);
  const [day, setDay] = useState("");

  useEffect(() => {
    const today = localDayKey();
    setDay(today);
    try {
      setVisible(localStorage.getItem(`nsct-study-reminder:${userId}`) !== today);
    } catch {
      setVisible(true);
    }
  }, [userId]);

  function dismiss() {
    try { localStorage.setItem(`nsct-study-reminder:${userId}`, day); } catch { /* Keep dismissal for this view. */ }
    setVisible(false);
  }

  if (!visible) return null;
  return <aside aria-label="Daily study reminder" className="relative flex items-center gap-4 overflow-hidden rounded-surface border border-primary/15 bg-gradient-to-r from-primary/[0.08] via-card to-chart-5/[0.07] p-4 shadow-subtle sm:p-5">
    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary"><BellRing className="size-5" aria-hidden="true" /></span>
    <div className="min-w-0 flex-1"><p className="font-semibold">A little practice today goes a long way.</p><p className="mt-0.5 text-sm text-muted-foreground">Take a few minutes to keep your preparation moving.</p><Link href="/subjects" className="mt-2 inline-flex text-sm font-medium text-primary underline underline-offset-4">Choose a subject</Link></div>
    <Button type="button" variant="ghost" size="icon" aria-label="Dismiss today's reminder" onClick={dismiss}><X className="size-4" aria-hidden="true" /></Button>
  </aside>;
}
