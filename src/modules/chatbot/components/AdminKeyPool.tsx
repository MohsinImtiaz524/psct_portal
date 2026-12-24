"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type KeyRow = { id: string; label: string; keySuffix: string; enabled: boolean; verifiedAt: string; requestCount: number };

export function AdminKeyPool() {
  const [keys, setKeys] = useState<KeyRow[]>([]);
  const [label, setLabel] = useState("");
  const [key, setKey] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const response = await fetch("/api/v1/admin/ai/keys", { cache: "no-store" });
    const body = await response.json().catch(() => null);
    if (!response.ok) throw new Error(body?.error?.message || "Could not load keys.");
    setKeys(body.data.items);
  }

  useEffect(() => {
    // This async request synchronizes server data after mount; the state updates happen after the request resolves.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh()
      .catch(error => setNotice(error instanceof Error ? error.message : "Could not load keys."))
      .finally(() => setLoading(false));
  }, []);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (adding) return;
    setAdding(true);
    setNotice("Verifying the Groq key and adding it to the pool…");

    try {
      const response = await fetch("/api/v1/admin/ai/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key, label, consent: true }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error?.message || "Could not verify and add the key.");

      setKey("");
      setLabel("");
      setNotice("Groq key verified and added.");
      try {
        await refresh();
      } catch {
        setNotice("Groq key was added, but the pool list did not refresh. Reload the page to confirm.");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not verify and add the key.");
    } finally {
      setAdding(false);
    }
  }

  async function disable(id: string) {
    const response = await fetch(`/api/v1/admin/ai/keys/${id}`, { method: "DELETE" });
    const body = await response.json().catch(() => null);
    if (!response.ok) { setNotice(body?.error?.message || "Could not disable key."); return; }
    await refresh();
  }

  async function enable(id: string) {
    const response = await fetch(`/api/v1/admin/ai/keys/${id}`, { method: "PATCH" });
    const body = await response.json().catch(() => null);
    if (!response.ok) { setNotice(body?.error?.message || "Could not enable key."); return; }
    await refresh();
  }

  return <div className="space-y-6">
    <form onSubmit={add} className="max-w-reading space-y-3 rounded-surface border bg-card p-6">
      <h2 className="font-semibold">Add platform Groq key</h2>
      <label htmlFor="pool-label" className="text-sm">Label</label>
      <Input id="pool-label" value={label} onChange={event => setLabel(event.target.value)} required maxLength={80} />
      <label htmlFor="pool-key" className="text-sm">Groq API key</label>
      <Input id="pool-key" type="password" autoComplete="off" value={key} onChange={event => setKey(event.target.value)} required maxLength={512} />
      <Button type="submit" disabled={adding || !key.trim() || !label.trim()}>
        {adding ? "Verifying and adding…" : "Verify and add"}
      </Button>
    </form>

    <section className="space-y-3">
      <h2 className="font-semibold">Platform pool ({keys.length})</h2>
      {loading ? <p className="text-sm text-muted-foreground">Loading platform keys…</p> : keys.length ? keys.map(item => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-surface border p-4">
        <div>
          <p className="font-medium">{item.label} · ••••{item.keySuffix}</p>
          <p className="text-sm text-muted-foreground">{item.enabled ? "Enabled" : "Disabled"} · {item.requestCount} requests</p>
        </div>
        {item.enabled
          ? <Button type="button" variant="outline" onClick={() => void disable(item.id)}>Disable</Button>
          : <Button type="button" variant="outline" onClick={() => void enable(item.id)}>Enable</Button>}
      </div>) : <p className="text-sm text-muted-foreground">No platform keys are configured yet.</p>}
    </section>
    {notice && <p role="status" aria-live="polite">{notice}</p>}
  </div>;
}
