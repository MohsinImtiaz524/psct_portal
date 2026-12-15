"use client";

import { useId, useRef } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function SearchField({ value, onValueChange, label = "Search", placeholder = "Search...", disabled = false }: {
  value: string; onValueChange: (value: string) => void; label?: string; placeholder?: string; disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="relative w-full min-w-0 sm:max-w-sm">
      <label className="sr-only" htmlFor={id}>{label}</label>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input id={id} ref={input} type="search" value={value} disabled={disabled} placeholder={placeholder}
        onChange={(event) => onValueChange(event.target.value)} className="pl-10 pr-12 [&::-webkit-search-cancel-button]:appearance-none" />
      {value && <Button type="button" variant="ghost" size="icon" disabled={disabled} aria-label={`Clear ${label.toLowerCase()}`}
        className="absolute top-0 right-0" onClick={() => { onValueChange(""); input.current?.focus(); }}><X aria-hidden="true" /></Button>}
    </div>
  );
}
