import Link from "next/link";
import { Pencil } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ProfileView } from "./auth-forms";

type Progress = { completionPercent: number; completedFields: string[] };

function Row({ label, value }: { label: string; value: string }) {
  return <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] items-center gap-3 border-t border-border/70 py-3.5 text-sm first:border-t-0 sm:grid-cols-[7.75rem_minmax(0,1fr)]"><span className="text-muted-foreground">{label}</span><span className="min-w-0 truncate font-medium text-foreground">{value}</span></div>;
}

export function ProfileSummary({ profile, progress }: { profile: ProfileView; progress: Progress }) {
  const displayName = profile.name || "Your name is not added yet";
  const initial = profile.name?.trim().charAt(0).toUpperCase() || "?";
  const academic = profile.role === "STUDENT";
  const programme = profile.programmes.find((item) => item.id === profile.profile?.programmeId)?.name || "Not added yet";

  return <div className="mx-auto w-full max-w-5xl space-y-4 sm:space-y-5">
    <section className="rounded-2xl bg-[#1b2a20] px-5 py-6 text-white shadow-subtle sm:px-7 sm:py-7">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span className="flex size-[4.5rem] shrink-0 items-center justify-center rounded-2xl bg-brand-lime text-3xl font-bold text-[#1b2a20]" aria-hidden="true">{initial}</span>
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">{displayName}</h2>
            <p className="mt-1 truncate text-sm text-white/80">{profile.email}</p>
            <p className="mt-2 text-xs font-medium text-brand-lime">✓ Profile {progress.completionPercent}% complete</p>
          </div>
        </div>
        <Link href="/profile/edit" className={cn(buttonVariants({ variant: "secondary", size: "default" }), "w-full shrink-0 bg-white text-[#1b2a20] hover:bg-white/90 sm:w-auto")}><Pencil className="size-4" aria-hidden="true" />Edit profile</Link>
      </div>
    </section>

    <div className={cn("grid gap-4", academic ? "lg:grid-cols-2" : "lg:grid-cols-1")}>
      <section className="rounded-2xl border border-border bg-card px-5 py-5 shadow-subtle sm:px-6">
        <h3 className="text-base font-semibold">Account</h3>
        <div className="mt-3"><Row label="Name" value={profile.name || "Not added yet"} /><Row label="Email" value={profile.email} /></div>
      </section>
      {academic && <section className="rounded-2xl border border-border bg-card px-5 py-5 shadow-subtle sm:px-6">
        <h3 className="text-base font-semibold">Education</h3>
        <div className="mt-3"><Row label="University" value={profile.profile?.universityName || "Not added yet"} /><Row label="Programme" value={programme} /><Row label="Semester" value={profile.profile?.semester ? `Semester ${profile.profile.semester}` : "Not added yet"} /></div>
      </section>}
    </div>
  </div>;
}
