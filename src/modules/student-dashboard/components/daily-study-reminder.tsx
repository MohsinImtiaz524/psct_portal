"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Notice } from "@/components/feedback/notice";

export function StudyReminderNotice({ onDismiss }: { onDismiss: () => void }) {
  return <Notice tone="reminder" title="A little practice today goes a long way." compactTitle="Time for a little practice." hideDescriptionOnCompact onDismiss={onDismiss} dismissLabel="Dismiss today's reminder"
    action={<Link href="/subjects" className="inline-flex min-h-8 items-center text-sm font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">Choose a subject</Link>}>
    Take a few minutes to keep your preparation moving.
  </Notice>;
}

function localDayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

export function DailyStudyReminder({ userId }: { userId: string }) {
  const [dismissedFor, setDismissedFor] = useState("");
  const visible = useSyncExternalStore(subscribeReminder, () => {
    try {
      return localStorage.getItem(`nsct-study-reminder:${userId}`) !== localDayKey();
    } catch {
      return true;
    }
  }, () => false);

  function dismiss() {
    const day = localDayKey();
    try { localStorage.setItem(`nsct-study-reminder:${userId}`, day); } catch { /* Keep dismissal for this view. */ }
    setDismissedFor(`${userId}:${day}`);
    window.dispatchEvent(new Event("nsct-study-reminder-change"));
  }

  if (!visible || dismissedFor === `${userId}:${localDayKey()}`) return null;
  return <aside aria-label="Daily study reminder"><StudyReminderNotice onDismiss={dismiss} /></aside>;
}

function subscribeReminder(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener("nsct-study-reminder-change", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("nsct-study-reminder-change", callback);
  };
}
