"use client";

import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

type Props = Omit<ComponentProps<typeof Button>, "children"> & {
  children: ReactNode;
  pending?: boolean;
  pendingLabel?: string;
};

/** Pending is controlled by the actual mutation owner, never an artificial timer. */
export function AsyncButton({ children, pending = false, pendingLabel = "Saving...", disabled, ...props }: Props) {
  return (
    <Button {...props} disabled={disabled || pending} aria-busy={pending}>
      {pending && <LoaderCircle aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />}
      {pending ? pendingLabel : children}
    </Button>
  );
}
