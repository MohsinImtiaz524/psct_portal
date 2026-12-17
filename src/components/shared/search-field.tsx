"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export function SearchField({ value, onValueChange, label = "Search", placeholder = "Search...", disabled = false }: {
  value: string; onValueChange: (value: string) => void; label?: string; placeholder?: string; disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onValueChangeRef = useRef(onValueChange);
  const [state, setState] = useState({ externalValue: value, draft: value, focused: false });
  if (!state.focused && state.externalValue !== value) {
    setState({ externalValue: value, draft: value, focused: false });
  }
  const { draft } = state;

  useEffect(() => { onValueChangeRef.current = onValueChange; }, [onValueChange]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function commit(nextValue: string) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    onValueChangeRef.current(nextValue);
  }

  function change(nextValue: string) {
    setState(current => ({ ...current, draft: nextValue }));
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = null;
      onValueChangeRef.current(nextValue);
    }, 300);
  }

  return (
    <div className="relative w-full min-w-0 sm:max-w-sm">
      <label className="sr-only" htmlFor={id}>{label}</label>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input id={id} ref={input} type="search" value={draft} disabled={disabled} placeholder={placeholder}
        onFocus={() => setState(current => ({ externalValue: value, draft: current.draft, focused: true }))}
        onBlur={() => { setState(current => ({ ...current, focused: false })); if (timer.current) commit(draft); }}
        onChange={(event) => change(event.target.value)} className="pl-10 pr-12 [&::-webkit-search-cancel-button]:appearance-none" />
      {draft && <Button type="button" variant="ghost" size="icon" disabled={disabled} aria-label={`Clear ${label.toLowerCase()}`}
        className="absolute top-0 right-0" onClick={() => { setState(current => ({ ...current, draft: "" })); commit(""); input.current?.focus(); }}><X aria-hidden="true" /></Button>}
    </div>
  );
}
