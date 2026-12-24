"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest, ApiError } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { Notice } from "@/components/feedback/notice";
import { Check, ChevronRight, UserRound } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";

type ProfileField = "name" | "universityId" | "programmeId" | "semester" | "policies";
type Progress = { completionPercent: number; nextField: ProfileField | null; promptVisible: boolean };
type InitialProfile = { name: string | null; profile: { universityId: string | null; programmeId: string | null; semester: number | null } | null };
type Profile = { programmes: Array<{ id: string; name: string; code: string }> };
const labels = { name: "your name", universityId: "your university", programmeId: "your programme", semester: "your semester", policies: "your policy agreements" } as const;

export function ProgressiveProfilePrompt({ initialProfile }: { initialProfile?: InitialProfile }) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const [value, setValue] = useState("");
  const [policyChoice, setPolicyChoice] = useState({ terms: false, privacy: false, analytics: false });
  const [busy, setBusy] = useState<"save" | "skip" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const progress = useQuery({ queryKey: ["profile-progress"], queryFn: () => apiRequest<Progress>("/api/v1/me/profile-progress"), staleTime: 30_000 });
  const initialField: ProfileField | null = !initialProfile?.name ? "name" : !initialProfile.profile?.universityId ? "universityId" : !initialProfile.profile.programmeId ? "programmeId" : !initialProfile.profile.semester ? "semester" : null;
  const profile = useQuery({ queryKey: ["me-profile"], queryFn: () => apiRequest<Profile>("/api/v1/me"), enabled: progress.data?.nextField === "programmeId" || initialField === "programmeId", staleTime: 60_000 });
  const universities = useQuery({ queryKey: ["universities", "progressive-profile"], queryFn: () => apiRequest<Array<{ id: string; name: string }>>("/api/v1/universities"), enabled: progress.data?.nextField === "universityId" || initialField === "universityId", staleTime: 60_000 });
  const field = progress.data?.nextField ?? initialField;
  const completionPercent = progress.data?.completionPercent ?? (initialField ? 75 : 100);
  if (pathname.startsWith("/practice/")) return null;
  if (progress.isError && !initialProfile) return <Notice tone="error" title="Profile editor unavailable">Your profile details could not load. Please refresh and try again.</Notice>;
  if (!field || (progress.data && !progress.data.promptVisible)) return null;
  const activeField = field;

  async function save() {
    if (activeField === "policies" && (!policyChoice.terms || !policyChoice.privacy)) { setError("Please accept the Terms of Use and Privacy Policy to continue."); return; }
    if (activeField !== "policies" && !value.trim()) { setError(`Enter ${labels[activeField]}.`); return; }
    setError(null); setBusy("save");
    try {
      const result = await apiRequest<{ progress: Progress }>("/api/v1/me/profile-field", { field: activeField, value: activeField === "semester" ? Number(value) : activeField === "policies" ? policyChoice : value }, "PATCH");
      setValue("");
      setPolicyChoice({ terms: false, privacy: false, analytics: false });
      await queryClient.invalidateQueries({ queryKey: ["profile-progress"] });
      await queryClient.invalidateQueries({ queryKey: ["me-profile"] });
      await queryClient.invalidateQueries({ queryKey: ["student-dashboard"] });
      void result;
    } catch (cause) { setError(cause instanceof ApiError ? cause.message : "Could not save this yet. Please try again."); } finally { setBusy(null); }
  }

  async function skip() {
    setError(null); setBusy("skip");
    try { await apiRequest("/api/v1/me/profile-progress", undefined, "POST"); await queryClient.invalidateQueries({ queryKey: ["profile-progress"] }); }
    catch (cause) { setError(cause instanceof ApiError ? cause.message : "Could not postpone this reminder."); } finally { setBusy(null); }
  }

  return <section aria-labelledby="profile-prompt-title" className="rounded-xl border border-primary/20 bg-primary/[0.06] p-4 shadow-subtle transition-[opacity,transform] duration-200 sm:p-5">
    <div className="flex items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><UserRound className="size-4" aria-hidden="true" /></span>
      <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><h2 id="profile-prompt-title" className="font-semibold">Complete your profile</h2><span className="text-xs font-medium text-muted-foreground">{completionPercent}% complete</span></div><p className="mt-1 text-sm text-muted-foreground">Just one thing: tell us {labels[activeField]}.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
          {activeField === "name" && <Input value={value} onChange={(event) => setValue(event.target.value)} placeholder="Full name" autoComplete="name" aria-label="Full name" />}
          {activeField === "semester" && <Input value={value} onChange={(event) => setValue(event.target.value)} type="number" min={1} max={20} placeholder="Semester number" aria-label="Semester" />}
          {activeField === "universityId" && <SearchableSelect value={value} options={universities.data ?? []} onChange={setValue} ariaLabel="Search and choose a university" placeholder="Search or choose a university" emptyMessage="No matching universities." />}
          {activeField === "programmeId" && <Select value={value} onValueChange={(next) => setValue(next ?? "")}><SelectTrigger className="w-full sm:max-w-sm"><SelectValue>{profile.data?.programmes.find((item) => item.id === value)?.name || "Choose your programme"}</SelectValue></SelectTrigger><SelectContent>{(profile.data?.programmes ?? []).map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>}
          {activeField === "policies" && <div className="w-full space-y-3 rounded-lg border border-border bg-background/60 p-3 text-sm sm:max-w-xl">
            <label className="flex items-start gap-2"><Checkbox checked={policyChoice.terms} onCheckedChange={(checked) => setPolicyChoice((current) => ({ ...current, terms: checked === true }))} /><span>I agree to the <a className="font-medium underline underline-offset-2" href="/terms" target="_blank" rel="noreferrer">Terms of Use</a>.</span></label>
            <label className="flex items-start gap-2"><Checkbox checked={policyChoice.privacy} onCheckedChange={(checked) => setPolicyChoice((current) => ({ ...current, privacy: checked === true }))} /><span>I have read and accept the <a className="font-medium underline underline-offset-2" href="/privacy" target="_blank" rel="noreferrer">Privacy Policy</a>.</span></label>
            <label className="flex items-start gap-2 text-muted-foreground"><Checkbox checked={policyChoice.analytics} onCheckedChange={(checked) => setPolicyChoice((current) => ({ ...current, analytics: checked === true }))} /><span>I consent to OpenMind using my learning activity and responses for analytics and product improvement. This optional choice helps us improve OpenMind.</span></label>
          </div>}
          <Button type="button" onClick={() => void save()} disabled={busy !== null}>{busy === "save" ? "Saving..." : <><Check className="size-4" aria-hidden="true" />Save</>}</Button>
          <Button type="button" variant="ghost" onClick={() => void skip()} disabled={busy !== null}>Maybe later</Button>
        </div>
        {error && <Notice tone="error" title="Profile update">{error}</Notice>}
      </div>
      <ChevronRight className="mt-1 hidden size-4 text-muted-foreground sm:block" aria-hidden="true" />
    </div>
  </section>;
}
