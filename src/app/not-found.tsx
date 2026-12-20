import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen, Compass, Home, Search } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found | NSCT Prep Portal",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="relative isolate flex flex-1 items-center justify-center overflow-hidden px-5 py-14 sm:px-8 sm:py-20">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-28 top-12 size-72 rounded-full bg-chart-5/10 blur-3xl" />
        <div className="absolute -right-24 bottom-0 size-80 rounded-full bg-chart-2/10 blur-3xl" />
      </div>

      <div className="w-full max-w-content">
        <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <section className="mx-auto w-full max-w-2xl lg:mx-0">
            <div className="inline-flex items-center gap-2 rounded-full border bg-card/80 px-3 py-1.5 text-sm font-medium text-muted-foreground shadow-subtle">
              <Compass className="size-4 text-primary" aria-hidden="true" />
              <span>404 | Page not found</span>
            </div>

            <p className="mt-7 text-7xl font-semibold leading-none tracking-[-0.08em] text-primary sm:text-8xl" aria-hidden="true">
              404
            </p>
            <h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-4xl">
              We couldn&apos;t find that page.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-muted-foreground sm:text-lg">
              The address may be incorrect, or the page may have moved. You can head back into the portal from here.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/login" className={buttonVariants({ size: "lg", className: "justify-center" })}>
                Go to sign in
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href="/" className={buttonVariants({ variant: "outline", size: "lg", className: "justify-center" })}>
                <Home className="size-4" aria-hidden="true" />
                Portal home
              </Link>
            </div>
          </section>

          <div className="mx-auto w-full max-w-md" aria-hidden="true">
            <div className="relative overflow-hidden rounded-[2rem] border bg-card/80 p-6 shadow-subtle backdrop-blur sm:p-8">
              <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-chart-5/50 via-primary/60 to-chart-2/50" />
              <div className="flex items-center justify-between border-b pb-5">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
                    <BookOpen className="size-5" />
                  </span>
                  <div className="space-y-1.5">
                    <span className="block h-2.5 w-24 rounded-full bg-foreground/75" />
                    <span className="block h-2 w-16 rounded-full bg-muted-foreground/30" />
                  </div>
                </div>
                <span className="rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground">Portal</span>
              </div>

              <div className="relative grid min-h-64 place-items-center py-8">
                <div className="absolute size-48 rounded-full border border-dashed border-border sm:size-56" />
                <div className="absolute size-36 rounded-full bg-secondary/80 sm:size-44" />
                <div className="relative grid size-28 place-items-center rounded-3xl border bg-background shadow-popup sm:size-32">
                  <BookOpen className="size-12 stroke-[1.5] text-muted-foreground" />
                </div>
                <span className="absolute right-[13%] top-[20%] grid size-12 place-items-center rounded-2xl border bg-card shadow-subtle">
                  <Search className="size-5 text-primary" />
                </span>
                <span className="absolute bottom-[17%] left-[13%] rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-subtle">
                  Page not found
                </span>
              </div>

              <div className="space-y-2 border-t pt-5">
                <span className="block h-2.5 w-4/5 rounded-full bg-foreground/15" />
                <span className="block h-2.5 w-3/5 rounded-full bg-foreground/10" />
                <span className="block h-2.5 w-2/5 rounded-full bg-foreground/10" />
              </div>
            </div>
            <p className="mt-4 text-center text-xs text-muted-foreground">NSCT Prep Portal</p>
          </div>
        </div>
      </div>
    </main>
  );
}
