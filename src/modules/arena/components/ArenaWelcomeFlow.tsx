"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Award, CalendarDays, Flame, Play } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ARENA_CONFIG, type SparkColor } from "../config";
import { SparkCompanion, SPARK_PALETTE } from "./SparkCompanion";
import { cn } from "@/lib/utils";

export function ArenaWelcomeFlow() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [examDate, setExamDate] = useState("");
  const [sparkName, setSparkName] = useState("Spark");
  const [sparkColor, setSparkColor] = useState<SparkColor>("lime");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveProfileAndContinue(completeWelcome = false) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/arena/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          sparkName: sparkName.trim() || "Spark",
          sparkColor,
          examDate: examDate || null,
          ...(completeWelcome ? { completeWelcome: true } : {}),
        }),
      });
      if (!res.ok) throw new Error("Could not save your Spark settings.");
      if (completeWelcome) {
        router.push("/arena");
      } else {
        setStep((s) => (s < 4 ? ((s + 1) as 1 | 2 | 3 | 4) : 4));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-lg space-y-5">
      <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
        <span>5-minute welcome</span>
        <span className="tabular-nums">Step {step} of 4</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className="h-full rounded-full bg-brand-green transition-[width] duration-300"
          style={{ width: `${(step / 4) * 100}%` }}
        />
      </div>

      <section className="space-y-5 rounded-2xl border border-foreground/20 bg-card p-6 shadow-feature sm:p-8 dark:border-border">
        {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}

        {step === 1 && (
          <div className="space-y-4">
            <span className="flex size-12 items-center justify-center rounded-2xl border border-foreground/10 bg-brand-lime/60">
              <CalendarDays className="size-6 text-foreground" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight">When is your NSCT exam?</h1>
            <p className="text-sm text-muted-foreground">
              This starts your countdown. You can skip it and add a date anytime.
            </p>
            <Input
              type="date"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              aria-label="Exam date"
            />
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button className="w-full sm:flex-1" onClick={() => setStep(2)}>
                Continue <ArrowRight className="ml-1 size-4" aria-hidden="true" />
              </Button>
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => { setExamDate(""); setStep(2); }}>
                Skip for now
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Meet your Spark</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Give your companion a name and pick a color. Spark never dies or looks sad.
              </p>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <SparkCompanion name={sparkName} color={sparkColor} size={52} />
            </div>

            <div className="space-y-2">
              <label htmlFor="spark-name" className="text-sm font-semibold">Spark name</label>
              <Input
                id="spark-name"
                value={sparkName}
                maxLength={ARENA_CONFIG.spark.maxNameLength}
                onChange={(e) => setSparkName(e.target.value)}
                placeholder="Spark"
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold">Pick a color</p>
              <div className="grid grid-cols-4 gap-2">
                {ARENA_CONFIG.spark.colors.map((c) => {
                  const selected = sparkColor === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSparkColor(c)}
                      className={cn(
                        "rounded-xl border px-2 py-2.5 text-xs font-semibold capitalize transition",
                        selected
                          ? "border-foreground bg-secondary text-secondary-foreground shadow-subtle"
                          : "border-border bg-background hover:bg-muted",
                      )}
                    >
                      {SPARK_PALETTE[c].label}
                    </button>
                  );
                })}
              </div>
            </div>

            <Button className="w-full" disabled={saving} onClick={() => void saveProfileAndContinue(false)}>
              {saving ? "Saving..." : "Save Spark & continue"}
              <ArrowRight className="ml-1 size-4" aria-hidden="true" />
            </Button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <span className="flex size-12 items-center justify-center rounded-2xl border border-foreground/10 bg-brand-lavender/50">
              <Flame className="size-6 text-foreground" aria-hidden="true" />
            </span>
            <h1 className="text-2xl font-bold tracking-tight">Try 10 discovery questions</h1>
            <p className="text-sm text-muted-foreground">
              Think of this as discovery, not a test. It helps unlock your first Readiness Score and shows your strongest and weakest subjects.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link
                href="/subjects"
                className={buttonVariants({ variant: "default", className: "w-full sm:flex-1" })}
              >
                <Play className="mr-1 size-4 fill-current" aria-hidden="true" />
                Start 10 questions
              </Link>
              <Button variant="outline" className="w-full sm:w-auto" onClick={() => setStep(4)}>
                Continue preview
              </Button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-foreground/15 bg-brand-lime/45 p-4">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-foreground/15 bg-card">
                <Award className="size-5 text-brand-green" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold">First Flame awaits!</p>
                <p className="text-xs text-foreground/80">
                  Finish your first set of 10 questions to unlock the First Flame badge.
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-4 text-sm">
              <p className="font-semibold">Tomorrow&apos;s first quest</p>
              <p className="mt-1 text-muted-foreground">
                Answer 15 new questions (+{ARENA_CONFIG.dailyRun.newQuestionsBonusXp} XP) and keep your streak alive.
              </p>
            </div>

            <Button className="w-full" disabled={saving} onClick={() => void saveProfileAndContinue(true)}>
              {saving ? "Finishing..." : "Go to my Arena Dashboard"}
              <ArrowRight className="ml-1 size-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
