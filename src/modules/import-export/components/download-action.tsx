"use client";
import { useState } from "react";
import { AsyncButton } from "@/components/feedback/async-button";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
export function DownloadAction({ label, href }: { label: string; href: string }) {
  const [pending, setPending] = useState(false), [error, setError] = useRouteFeedbackState("");
  async function download() {
    if (pending) return; setPending(true); setError("");
    try { const response = await fetch(href, { credentials: "same-origin", cache: "no-store" }); if (!response.ok) { const body = await response.json(); throw new Error(body.error?.message || "Download failed."); } const url = URL.createObjectURL(await response.blob()); const anchor = document.createElement("a"); anchor.href = url; anchor.download = response.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1] || "download"; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Could not download. Try again."); } finally { setPending(false); }
  }
  return <div className="space-y-2"><AsyncButton variant="outline" pending={pending} pendingLabel="Preparing..." onClick={() => void download()}>{label}</AsyncButton>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}</div>;
}
