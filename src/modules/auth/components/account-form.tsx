"use client";
import { Controller, useForm, type DefaultValues, type FieldValues, type Path } from "react-hook-form";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FormField } from "@/components/forms/form-field";
import { AsyncButton } from "@/components/feedback/async-button";
import { Notice } from "@/components/feedback/notice";
import { ApiError } from "@/lib/api-client";
import { useRouteFeedbackState } from "@/hooks/route-feedback";

export type FieldSpec<T extends FieldValues> = { name: Path<T>; label: string; type?: "text" | "email" | "password" | "number" | "textarea"; autoComplete?: string; description?: string; optional?: boolean; options?: { id: string; name: string }[] };

type AccountFormProps<T extends FieldValues> = {
  schema: z.ZodType<T>; defaults: DefaultValues<T>; fields: FieldSpec<T>[]; submitLabel: string; pendingLabel: string;
  onSubmit: (values: T) => Promise<{ message: string } | void>; disabled?: boolean; hideOnSuccess?: boolean;
};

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
    <form noValidate onSubmit={form.handleSubmit(submit)} className="space-y-5" onChange={() => setSuccess(undefined)}>
      {failure && <Notice tone="error" title="Please try again">{failure}</Notice>}
      {success && <Notice tone="success" title="Request complete">{success}</Notice>}
      {!(success && hideOnSuccess) && <>
        {fields.map((spec) => <Controller key={spec.name} control={form.control} name={spec.name} render={({ field, fieldState }) => (
          <FormField label={spec.label} description={spec.description} error={fieldState.error?.message} required={!spec.optional}>
            {(control) => spec.options ? <Select value={String(field.value ?? "")} onValueChange={field.onChange} disabled={disabled}>
              <SelectTrigger {...control} ref={field.ref} onBlur={field.onBlur} className="h-11 w-full"><SelectValue>{spec.options.find((option) => option.id === field.value)?.name || `Choose ${spec.label.toLowerCase()}`}</SelectValue></SelectTrigger>
              <SelectContent>{spec.options.map((option) => <SelectItem key={option.id} value={option.id}>{option.name}</SelectItem>)}</SelectContent>
            </Select> : spec.type === "textarea" ? <Textarea {...control} {...field} value={String(field.value ?? "")} disabled={disabled} rows={5} /> : <Input {...control} name={field.name} ref={field.ref} onBlur={field.onBlur} value={typeof field.value === "string" || typeof field.value === "number" ? field.value : ""}
              type={spec.type || "text"} autoComplete={spec.autoComplete} disabled={disabled} min={spec.type === "number" ? 1 : undefined} max={spec.type === "number" ? 20 : undefined}
              onChange={(event) => field.onChange(spec.type === "number" ? event.target.value === "" ? "" : Number(event.target.value) : event.target.value)} />}
          </FormField>
        )} />)}
        <AsyncButton type="submit" className="w-full" disabled={disabled} pending={form.formState.isSubmitting} pendingLabel={pendingLabel}>{submitLabel}</AsyncButton>
      </>}
    </form>
  );
}
