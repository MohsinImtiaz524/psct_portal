"use client";
import { Controller, useForm, type DefaultValues, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { useId, useRef, useState } from "react";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/forms/form-field";
import { AsyncButton } from "@/components/feedback/async-button";
import { Notice } from "@/components/feedback/notice";
import { ApiError } from "@/lib/api-client";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
import { ChevronDown, Search } from "lucide-react";

export type FieldSpec<T extends FieldValues> = { name: Path<T>; label: string; type?: "text" | "email" | "password" | "number" | "textarea"; autoComplete?: string; description?: string; optional?: boolean; options?: { id: string; name: string }[] };

type AccountFormProps<T extends FieldValues> = {
  schema: z.ZodType<T>; defaults: DefaultValues<T>; fields: FieldSpec<T>[]; submitLabel: string; pendingLabel: string;
  onSubmit: (values: T) => Promise<{ message: string } | void>; disabled?: boolean; hideOnSuccess?: boolean;
};

function RegisteredAccountField<T extends FieldValues>({ spec, form, disabled }: {
  spec: FieldSpec<T>; form: UseFormReturn<T>; disabled: boolean;
}) {
  const registration = form.register(spec.name, spec.type === "number"
    ? { setValueAs: (value: string) => value === "" ? "" : Number(value) }
    : undefined);
  const error = form.getFieldState(spec.name, form.formState).error?.message;

  return <FormField label={spec.label} description={spec.description} error={error} required={!spec.optional}>
    {(control) => spec.type === "textarea" ? <Textarea {...control} {...registration} disabled={disabled} rows={5} /> : <Input {...control} {...registration}
      type={spec.type === "email" || spec.type === "password" || spec.type === "number" ? spec.type : "text"}
      autoComplete={spec.autoComplete} disabled={disabled} min={spec.type === "number" ? 1 : undefined} max={spec.type === "number" ? 20 : undefined} />}
  </FormField>;
}

export function AccountForm<T extends FieldValues>({ schema, defaults, fields, submitLabel, pendingLabel, onSubmit, disabled = false, hideOnSuccess = false }: AccountFormProps<T>) {
  const form = useForm<T>({ defaultValues: defaults });
  const [failure, setFailure] = useRouteFeedbackState<string | undefined>(undefined);
  const [success, setSuccess] = useRouteFeedbackState<string | undefined>(undefined);
  async function submit(values: T) {
    setFailure(undefined); setSuccess(undefined); form.clearErrors();
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) if (issue.path[0]) form.setError(String(issue.path[0]) as Path<T>, { message: issue.message }, { shouldFocus: true });
      const hidden = parsed.error.issues.find((issue) => !fields.some((field) => field.name === issue.path[0]));
      setFailure(hidden?.message || "Please check the highlighted fields.");
      return;
    }
    try { const result = await onSubmit(parsed.data); if (result) setSuccess(result.message); }
    catch (error) {
      if (error instanceof ApiError) {
        if (error.fieldErrors) for (const [key, messages] of Object.entries(error.fieldErrors)) form.setError(key as Path<T>, { message: messages[0] }, { shouldFocus: true });
        const hidden = Object.entries(error.fieldErrors || {}).find(([key]) => !fields.some((field) => field.name === key));
        setFailure(hidden?.[1]?.[0] || error.message);
      } else setFailure("Something went wrong. Your input is still here. Please try again.");
    }
  }
  return (
    <form noValidate onSubmit={form.handleSubmit(submit)} className="space-y-5" onChange={() => { if (success !== undefined) setSuccess(undefined); }}>
      {failure && <Notice tone="error" title="Please try again">{failure}</Notice>}
      {success && <Notice tone="success" title="Request complete">{success}</Notice>}
      {!(success && hideOnSuccess) && <>
        {fields.map((spec) => {
          const options = spec.options;
          if (!options) return <RegisteredAccountField key={spec.name} spec={spec} form={form} disabled={disabled} />;
          return <Controller key={spec.name} control={form.control} name={spec.name} render={({ field, fieldState }) => (
            <FormField label={spec.label} description={spec.description} error={fieldState.error?.message} required={!spec.optional}>
              {(control) => spec.name === "universityId" ? <UniversityPicker value={String(field.value ?? "")} options={options} onChange={field.onChange} disabled={disabled} control={control} /> : <Select value={String(field.value ?? "")} onValueChange={field.onChange} disabled={disabled}>
                <SelectTrigger {...control} ref={field.ref} onBlur={field.onBlur} className="h-11 w-full"><SelectValue>{options.find((option) => option.id === field.value)?.name || `Choose ${spec.label.toLowerCase()}`}</SelectValue></SelectTrigger>
                <SelectContent>{options.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent>
              </Select>}
            </FormField>
          )} />;
        })}
        <AsyncButton type="submit" className="w-full" disabled={disabled} pending={form.formState.isSubmitting} pendingLabel={pendingLabel}>{submitLabel}</AsyncButton>
      </>}
    </form>
  );
}

function UniversityPicker({ value, options, onChange, disabled, control }: { value: string; options: { id: string; name: string }[]; onChange: (value: string) => void; disabled: boolean; control: React.HTMLAttributes<HTMLDivElement> }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const selected = options.find(option => option.id === value);
  const filtered = options.filter(option => option.name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  function choose(option: { id: string; name: string }) { onChange(option.id); setSearch(option.name); setOpen(false); }
  return <div {...control} ref={root} className="relative">
    <div className="relative">
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input id={id} role="combobox" aria-autocomplete="list" aria-expanded={open} aria-controls={`${id}-listbox`} aria-activedescendant={open && filtered[activeIndex] ? `${id}-option-${activeIndex}` : undefined}
        aria-label="Search and choose a university" autoComplete="off" placeholder="Search or choose a university" value={open ? search : selected?.name || search} disabled={disabled}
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
    {open && <div className="absolute z-50 mt-1 max-h-64 w-full overflow-y-auto rounded-control border bg-popover p-1 text-popover-foreground shadow-md" role="listbox" id={`${id}-listbox`} aria-label="Universities">
      {filtered.length ? filtered.map((option, index) => <button key={option.id} id={`${id}-option-${index}`} type="button" role="option" aria-selected={option.id === value}
        className={`w-full rounded-sm px-3 py-2 text-left text-sm outline-none hover:bg-accent focus:bg-accent ${index === activeIndex ? "bg-accent" : ""}`}
        onMouseEnter={() => setActiveIndex(index)} onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}>{option.name}</button>) : <p className="px-3 py-2 text-sm text-muted-foreground">No matching universities.</p>}
    </div>}
    {!options.length && <p className="mt-2 text-sm text-destructive">The university list is empty. Contact an administrator to add choices.</p>}
  </div>;
}
