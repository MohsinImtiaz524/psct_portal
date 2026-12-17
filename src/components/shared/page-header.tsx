import type { ReactNode } from "react";

export function PageHeader({ title, description, actions, level = 1, hideTitleOnMobile = false }: { title: string; description?: string; actions?: ReactNode; level?: 1 | 2; hideTitleOnMobile?: boolean }) {
  const Heading = level === 1 ? "h1" : "h2";
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-3">
        <Heading className={`${hideTitleOnMobile ? "sr-only lg:not-sr-only" : ""} text-page font-semibold tracking-tight text-foreground`}>{title}</Heading>
        {description && <p className="max-w-reading text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
