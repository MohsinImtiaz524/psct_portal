"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ARENA_CONFIG } from "../config";

export function ArenaSettings({ state, onSaved }: {
  state: { sparkName: string | null; sparkColor: string | null; examDate: string | null; restDayOfWeek: number | null };
  onSaved: () => Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  return <section id="arena-settings" className="scroll-mt-20 rounded-2xl border bg-card p-5">
    <h2 className="text-lg font-bold">Make Arena yours</h2>
    <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={async event => {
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
      <label className="space-y-2 text-sm font-medium">Spark name<Input name="sparkName" defaultValue={state.sparkName || "Spark"} required maxLength={24} disabled={pending} /></label>
      <label className="space-y-2 text-sm font-medium">Spark color<select name="sparkColor" defaultValue={state.sparkColor || "lime"} disabled={pending} className="block h-11 w-full rounded-md border bg-background px-3">{ARENA_CONFIG.spark.colors.map(color => <option key={color} value={color}>{color}</option>)}</select></label>
      <label className="space-y-2 text-sm font-medium">Exam date (optional)<Input type="date" name="examDate" defaultValue={state.examDate || ""} disabled={pending} /></label>
      <label className="space-y-2 text-sm font-medium">Weekly rest day<select name="restDayOfWeek" defaultValue={state.restDayOfWeek || ""} disabled={pending} className="block h-11 w-full rounded-md border bg-background px-3"><option value="">Choose a day</option>{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"].map((day, i) => <option key={day} value={i + 1}>{day}</option>)}</select></label>
      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save settings"}</Button>
      <p role="status" className="text-sm text-muted-foreground sm:col-span-2">{message}</p>
    </form>
  </section>;
}
