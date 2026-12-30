"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ARENA_CONFIG } from "../config";

const selectClass = "block h-10 w-full rounded-lg border border-(--arena-line) bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 disabled:opacity-50";

export function ArenaSettings({ state, onSaved }: {
  state: { sparkName: string | null; sparkColor: string | null; examDate: string | null; restDayOfWeek: number | null };
  onSaved: () => Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  return <section id="arena-settings" aria-labelledby="arena-settings-title" className="arena-panel @container/settings scroll-mt-24 rounded-2xl border px-4 py-3.5">
    <h2 id="arena-settings-title" className="text-lg font-bold tracking-tight">Learning path</h2>
    <form className="mt-3 grid gap-x-4 gap-y-2.5 @min-[20rem]/settings:grid-cols-2" onSubmit={async event => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      setPending(true); setMessage("");
      try {
        const rest = Number(form.get("restDayOfWeek"));
        const response = await fetch("/api/v1/arena/profile", {
          method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ sparkName: form.get("sparkName"), sparkColor: form.get("sparkColor"), examDate: form.get("examDate") || null, ...(rest && rest !== state.restDayOfWeek ? { restDayOfWeek: rest } : {}) }),
        });
        if (!response.ok) throw new Error(response.status === 401 ? "Please sign in again to save your settings." : "Settings could not be saved. Please retry.");
        await onSaved(); setMessage("Settings saved. Rest-day changes apply next Monday; your first choice applies immediately.");
      } catch (error) { setMessage(error instanceof Error ? error.message : "Could not save settings."); }
      finally { setPending(false); }
    }}>
      <label className="grid min-w-0 gap-1 text-xs font-medium">Spark name<Input className="h-10 rounded-lg border-(--arena-line) bg-background" name="sparkName" defaultValue={state.sparkName || "Spark"} required maxLength={24} disabled={pending} /></label>
      <label className="grid min-w-0 gap-1 text-xs font-medium">Spark color<select name="sparkColor" defaultValue={state.sparkColor || "lime"} disabled={pending} className={selectClass}>{ARENA_CONFIG.spark.colors.map(color => <option key={color} value={color}>{color[0].toUpperCase() + color.slice(1)}</option>)}</select></label>
      <label className="grid min-w-0 gap-1 text-xs font-medium">Exam date (optional)<Input className="h-10 rounded-lg border-(--arena-line) bg-background" type="date" name="examDate" defaultValue={state.examDate || ""} disabled={pending} /></label>
      <label className="grid min-w-0 gap-1 text-xs font-medium">Weekly rest day<select name="restDayOfWeek" defaultValue={state.restDayOfWeek || ""} disabled={pending} className={selectClass}><option value="">Choose a day</option>{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day, i) => <option key={day} value={i + 1}>{day}</option>)}</select></label>
      <Button type="submit" disabled={pending} className="arena-cta col-span-full mt-1 h-10 rounded-lg shadow-none">{pending ? "Saving…" : "Save settings"}</Button>
      <p role="status" className="col-span-full text-sm text-muted-foreground empty:hidden">{message}</p>
    </form>
  </section>;
}
