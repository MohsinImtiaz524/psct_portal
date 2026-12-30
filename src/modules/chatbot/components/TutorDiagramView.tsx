import { ArrowDown, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TutorDiagram } from "../tutor-diagram";

export function TutorDiagramView({ diagram }: { diagram: TutorDiagram }) {
  const compact = diagram.steps.length <= 3;

  return <figure className="@container my-4 min-w-0 space-y-3 rounded-surface border border-border bg-card p-3 sm:p-4">
    <figcaption className="text-sm font-semibold text-foreground">{diagram.title}</figcaption>
    <ol role="list" className={cn("m-0 flex list-none flex-col gap-2 p-0", compact && "@min-[32rem]:flex-row")}>
      {diagram.steps.map((step, index) => <li key={index}
        className={cn("flex min-w-0 flex-col items-center gap-2", compact && "@min-[32rem]:flex-1 @min-[32rem]:flex-row @min-[32rem]:items-stretch")}>
        <div className={cn("w-full min-w-0 flex-1 rounded-control border bg-background px-3 py-2.5",
          step.highlight ? "border-primary border-l-4" : "border-border")}>
          <p className="m-0 [overflow-wrap:anywhere] text-sm font-semibold leading-snug">{step.label}</p>
          {step.detail && <p className="mb-0 mt-1 [overflow-wrap:anywhere] text-sm leading-snug text-muted-foreground">{step.detail}</p>}
        </div>
        {index < diagram.steps.length - 1 && <span className="flex shrink-0 items-center self-center text-muted-foreground" aria-hidden="true">
          <ArrowDown className={cn("size-4", compact && "@min-[32rem]:hidden")} />
          {compact && <ArrowRight className="hidden size-4 @min-[32rem]:block" />}
        </span>}
      </li>)}
    </ol>
    <p className="m-0 [overflow-wrap:anywhere] text-sm leading-relaxed text-muted-foreground">{diagram.summary}</p>
  </figure>;
}
