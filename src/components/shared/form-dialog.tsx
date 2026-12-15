"use client";
import { useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
export function FormDialog({ title, description = "Changes are validated and recorded in the audit log.", children }: { title: string; description?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  return <Dialog open={open} onOpenChange={next => { if (!next && content.current?.querySelector('[aria-busy="true"]')) return; setOpen(next); }}><DialogTrigger render={<Button variant="outline" type="button" />}>{title}</DialogTrigger><DialogContent ref={content}><DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader>{children(() => setOpen(false))}</DialogContent></Dialog>;
}
