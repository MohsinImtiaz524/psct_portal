import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/** Announce once per region, not once per decorative skeleton. */
export function LoadingState({ label = "Loading content", className }: { label?: string; className?: string }) {
  return (
    <div role="status" aria-label={label} className={cn("space-y-4", className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-3">
        <Skeleton className="h-5 w-2/5" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    </div>
  );
}
