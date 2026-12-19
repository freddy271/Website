"use client";

import { z } from "zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { useForm } from "@/hooks/use-form";
import { TEMPLATE_CATEGORIES } from "@/lib/constants";
import { useDb, withToast } from "@/lib/db";
import { PLACEHOLDERS } from "@/lib/templates";
import type { EmailTemplate } from "@/lib/types";
import { requiredText } from "@/lib/validation";

const schema = z.object({
  name: requiredText("Name"),
  category: z.string(),
  subject: requiredText("Subject"),
  body: requiredText("Body"),
});

export function TemplateForm({ open, onClose, template }: { open: boolean; onClose: () => void; template?: EmailTemplate | null }) {
  return open ? <Inner onClose={onClose} template={template} /> : null;
}

function Inner({ onClose, template }: { onClose: () => void; template?: EmailTemplate | null }) {
  const db = useDb();
  const f = useForm(schema, {
    name: template?.name ?? "",
    category: template?.category ?? "initial_offer",
    subject: template?.subject ?? "",
    body: template?.body ?? "",
  });
  const submit = f.handleSubmit(async (v) => {
    const ok = await withToast(() => (template ? db.update("email_templates", template.id, v) : db.insert("email_templates", v)), template ? "Template saved" : "Template created");
    if (ok) onClose();
  });
  const insert = (key: string) => f.set("body", `${f.values.body as string}{{${key}}}`);

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={template ? "Edit template" : "New template"}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => submit()} loading={f.submitting}>Save template</Button></>}
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Template name" required error={f.errors.name}><Input {...f.field("name")} autoFocus /></Field>
        <Field label="Type">
          <Select {...f.field("category")}>{TEMPLATE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>
        </Field>
        <Field label="Subject" required error={f.errors.subject} className="sm:col-span-2"><Input {...f.field("subject")} /></Field>
        <Field label="Body" required error={f.errors.body} className="sm:col-span-2">
          <Textarea {...f.field("body")} rows={14} className="font-mono text-[12px]" />
        </Field>
        <div className="sm:col-span-2">
          <p className="mb-2 text-xs text-muted">Placeholders (click to insert). They are filled in automatically when you use the template.</p>
          <div className="flex flex-wrap gap-1.5">
            {PLACEHOLDERS.map((p) => (
              <button key={p.key} type="button" title={p.description} onClick={() => insert(p.key)} className="rounded-md border border-line bg-surface-2 px-2 py-0.5 font-mono text-[11px] text-muted hover:border-brand/50 hover:text-fg">
                {`{{${p.key}}}`}
              </button>
            ))}
          </div>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
