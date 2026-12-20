import type { ReactNode } from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { ThemeToggle } from "@/components/shared/theme-toggle";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="auth-page flex min-h-dvh flex-1 flex-col overflow-x-hidden">
      <header className="mx-auto flex w-full max-w-content items-center justify-between gap-4 px-5 py-3 sm:px-8 sm:py-5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-control border border-border bg-card px-3.5 py-2 text-base font-bold tracking-tight text-foreground shadow-subtle transition-colors hover:bg-muted"
        >
          <BrandLogo size={24} showText={false} className="auth-brand-icon text-foreground" />
          <span>
            NSCT<span className="font-normal">Prep</span>
          </span>
        </Link>
        <ThemeToggle />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-3 sm:px-5 sm:py-8">
        {children}
      </main>
    </div>
  );
}
