"use client";
import { Controller, useForm, type DefaultValues, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { useState } from "react";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/forms/form-field";
import { AsyncButton } from "@/components/feedback/async-button";
import { Notice } from "@/components/feedback/notice";
import { ApiError } from "@/lib/api-client";
import { useRouteFeedbackState } from "@/hooks/route-feedback";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { Eye, EyeOff } from "lucide-react";

export type FieldSpec<T extends FieldValues> = { name: Path<T>; label: string; type?: "text" | "email" | "password" | "number" | "textarea"; autoComplete?: string; description?: string; optional?: boolean; options?: { id: string; name: string }[] };

type AccountFormProps<T extends FieldValues> = {
  schema: z.ZodType<T>; defaults: DefaultValues<T>; fields: FieldSpec<T>[]; submitLabel: string; pendingLabel: string;
  onSubmit: (values: T) => Promise<{ message: string } | void>; disabled?: boolean; hideOnSuccess?: boolean;
};

function RegisteredAccountField<T extends FieldValues>({ spec, form, disabled }: {
  spec: FieldSpec<T>; form: UseFormReturn<T>; disabled: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [passwordAnimating, setPasswordAnimating] = useState(false);
  const registration = form.register(spec.name, spec.type === "number"
    ? { setValueAs: (value: string) => value === "" ? "" : Number(value) }
    : undefined);
  const error = form.getFieldState(spec.name, form.formState).error?.message;

  return <FormField label={spec.label} description={spec.description} error={error} required={!spec.optional}>
    {(control) => spec.type === "textarea" ? <Textarea {...control} {...registration} disabled={disabled} rows={5} /> : <div className="relative">
      <Input {...control} {...registration}
        type={spec.type === "password" ? (visible ? "text" : "password") : spec.type === "email" || spec.type === "number" ? spec.type : "text"}
        autoComplete={spec.autoComplete} disabled={disabled} min={spec.type === "number" ? 1 : undefined} max={spec.type === "number" ? 20 : undefined}
        className={`${spec.type === "password" ? "pr-11 transition-[filter,opacity] duration-200" : ""} ${spec.type === "password" && passwordAnimating ? "animate-password-reveal" : ""}`} />
      {spec.type === "password" && <button type="button" aria-label={visible ? `Hide ${spec.label.toLowerCase()}` : `Show ${spec.label.toLowerCase()}`} title={visible ? "Hide password" : "Show password"} onClick={() => { setPasswordAnimating(true); setVisible(current => !current); window.setTimeout(() => setPasswordAnimating(false), 220); }} disabled={disabled}
        className="absolute top-1/2 right-3 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50">
        {visible ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
      </button>}
    </div>}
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
              {(control) => spec.name === "universityId" ? <SearchableSelect value={String(field.value ?? "")} options={options} onChange={field.onChange} disabled={disabled} control={control} ariaLabel="Search and choose a university" placeholder="Search or choose a university" emptyMessage="No matching universities." /> : <Select value={String(field.value ?? "")} onValueChange={field.onChange} disabled={disabled}>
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
