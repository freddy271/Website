"use client";

import { useState } from "react";
import type { z } from "zod";

/**
 * Tiny form helper: keeps values as strings/booleans, validates with a zod schema on submit,
 * and exposes per-field errors.
 */
export function useForm<S extends z.ZodType<Record<string, unknown>>>(schema: S, initial: Record<string, unknown>) {
  const [values, setValues] = useState<Record<string, unknown>>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const set = (name: string, value: unknown) => {
    setValues((v) => ({ ...v, [name]: value }));
    if (errors[name])
      setErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
  };

  /** Spread onto <Input>, <Select> or <Textarea>. */
  const field = (name: string) => ({
    name,
    value: (values[name] ?? "") as string,
    onChange: (e: { target: { value: string } }) => set(name, e.target.value),
    invalid: !!errors[name],
  });

  const checkbox = (name: string) => ({
    name,
    checked: Boolean(values[name]),
    onChange: (e: { target: { checked: boolean } }) => set(name, e.target.checked),
  });

  const handleSubmit = (onValid: (data: z.infer<S>) => Promise<unknown> | unknown) => async (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    const result = schema.safeParse(values);
    if (!result.success) {
      const errs: Record<string, string> = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path[0] ?? "form");
        errs[key] ||= issue.message;
      }
      setErrors(errs);
      return;
    }
    setSubmitting(true);
    try {
      await onValid(result.data as z.infer<S>);
    } finally {
      setSubmitting(false);
    }
  };

  return { values, set, setValues, errors, field, checkbox, handleSubmit, submitting, reset: () => setValues(initial) };
}
