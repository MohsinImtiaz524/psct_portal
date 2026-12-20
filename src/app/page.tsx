import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return <main className="flex flex-1 items-center justify-center px-5 py-12 sm:px-8">
    <section className="w-full max-w-content rounded-surface border bg-card p-6 shadow-subtle sm:p-10">
      <p className="text-sm font-medium text-primary">NSCT Prep Portal</p>
      <h1 className="mt-3 max-w-reading text-3xl font-semibold tracking-tight sm:text-4xl">Prepare with focused practice.</h1>
      <p className="mt-3 max-w-reading text-base leading-relaxed text-muted-foreground">Study your subjects, practise questions, and track your progress in one place.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link className={buttonVariants()} href="/login">Sign in</Link>
        <Link className={buttonVariants({ variant: "outline" })} href="/signup">Create account</Link>
      </div>
    </section>
  </main>;
}
