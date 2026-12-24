"use client";

import { useId, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import { Input } from "@/components/ui/input";

type SearchableOption = { id: string; name: string };

export function SearchableSelect({ value, options, onChange, disabled = false, control, ariaLabel = "Search and choose an option", placeholder = "Search or choose an option", emptyMessage = "No matching options." }: {
  value: string;
  options: SearchableOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  control?: React.HTMLAttributes<HTMLDivElement>;
  ariaLabel?: string;
  placeholder?: string;
  emptyMessage?: string;
}) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const selected = options.find(option => option.id === value);
  const filtered = options.filter(option => option.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  function choose(option: SearchableOption) { onChange(option.id); setSearch(option.name); setOpen(false); }
  return <div {...control} ref={root} className="relative">
    <div className="relative">
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-listbox`} aria-activedescendant={open && filtered[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
        aria-label={ariaLabel} autoComplete="off" placeholder={placeholder} value={open ? search : selected?.name || search} disabled={disabled}
        className="h-11 w-full pr-10 pl-10" onFocus={event => { setSearch(selected?.name || ""); setOpen(true); setActiveIndex(0); event.currentTarget.select(); }}
        onChange={event => { setSearch(event.target.value); setOpen(true); setActiveIndex(0); }}
        onBlur={event => { if (!root.current?.contains(event.relatedTarget as Node | null)) setOpen(false); }}
        onKeyDown={event => {
          if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); setActiveIndex(index => Math.min(index + 1, Math.max(0, filtered.length - 1))); }
          else if (event.key === "ArrowUp") { event.preventDefault(); setActiveIndex(index => Math.max(0, index - 1)); }
          else if (event.key === "Enter" && open && filtered[activeIndex]) { event.preventDefault(); choose(filtered[activeIndex]); }
          else if (event.key === "Escape") { setOpen(false); setSearch(selected?.name || ""); }
        }} />
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
    {open && <div className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-control border bg-popover p-1 text-popover-foreground shadow-md" role="listbox" id={`${id}-listbox`} aria-label={ariaLabel}>
      {filtered.length ? filtered.map((option, index) => <button key={option.id} id={`${id}-option-${index}`} type="button" role="option" aria-selected={option.id === value}
        className={`w-full rounded-sm px-3 py-2 text-left text-sm outline-none hover:bg-accent focus:bg-accent ${index === activeIndex ? "bg-accent" : ""}`}
        onMouseEnter={() => setActiveIndex(index)} onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>{option.name}</button>) : <p className="px-3 py-2 text-sm text-muted-foreground">{emptyMessage}</p>}
    </div>}
    {!options.length && <p className="mt-2 text-sm text-destructive">No choices are available right now.</p>}
  </div>;
}
