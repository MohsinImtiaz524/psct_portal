"use client";

import { useRef, useState, type ReactElement } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AsyncButton } from "@/components/feedback/async-button";
import { useRouteFeedbackState } from "@/hooks/route-feedback";

export function ConfirmDialog({ title, description, trigger, confirmLabel, pendingLabel, onConfirm, destructive = false }: {
  title: string; description: string; trigger: ReactElement; confirmLabel: string; pendingLabel: string; onConfirm: () => Promise<void>; destructive?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useRouteFeedbackState(false);
  const inFlight = useRef(false);
  const cancel = useRef<HTMLButtonElement>(null);

  async function confirm() {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true); setFailed(false);
    try { await onConfirm(); setOpen(false); }
    catch { setFailed(true); }
    finally { inFlight.current = false; setPending(false); }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!inFlight.current) { setOpen(next); setFailed(false); } }}>
      <DialogTrigger render={trigger} />
      <DialogContent initialFocus={cancel} showCloseButton={!pending}>
        <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>
        {failed && <p role="alert" className="text-sm text-destructive">We couldn&apos;t complete this action. Please try again.</p>}
        <DialogFooter>
          <Button ref={cancel} type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>Cancel</Button>
          <AsyncButton type="button" pending={pending} pendingLabel={pendingLabel} variant={destructive ? "destructive" : "default"} onClick={confirm}>{confirmLabel}</AsyncButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
