"use client";

import { useId, type ReactNode } from "react";
import { Label } from "@/components/ui/label";

type FieldControl = { id: string; required: boolean; "aria-invalid": boolean; "aria-describedby"?: string };

export function FormField({ label, description, error, required = false, children }: {
  label: string; description?: string; error?: string; required?: boolean; children: (control: FieldControl) => ReactNode;
}) {
  const id = useId();
  const describedBy = [description && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}{required && <><span aria-hidden="true">*</span><span className="sr-only"> (required)</span></>}</Label>
      {description && <p id={`${id}-hint`} className="text-sm text-muted-foreground">{description}</p>}
      {children({ id, required, "aria-invalid": Boolean(error), "aria-describedby": describedBy })}
      {error && <p id={`${id}-error`} role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
