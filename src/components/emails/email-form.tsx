"use client";

import { z } from "zod";
import { ExternalLink } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { BusinessSelect, useBusinessMap } from "@/components/common/business-select";
import { useForm } from "@/hooks/use-form";
import { EMAIL_STATUSES, TEMPLATE_CATEGORIES, labelOf } from "@/lib/constants";
import { useDb, useSettings, useTable, withToast } from "@/lib/db";
import { money, toLocalInput } from "@/lib/format";
import { fillTemplate, templateVars } from "@/lib/templates";
import type { Email } from "@/lib/types";
import { optionalDate, optionalEmail, optionalText, requiredText } from "@/lib/validation";

const schema = z.object({
  business_id: optionalText,
  direction: z.enum(["sent", "received"]),
  counterpart_email: optionalEmail,
  subject: requiredText("Subject"),
  body: optionalText,
  sent_at: z.string().min(1, "Date is required"),
  status: z.string(),
  follow_up_date: optionalDate,
  template_id: optionalText,
  create_task: z.boolean().optional(),
});

export function EmailForm({
  open, onClose, email, businessId, templateId, extraVars,
}: { open: boolean; onClose: () => void; email?: Email | null; businessId?: string; templateId?: string; extraVars?: Record<string, string> }) {
  return open ? <Inner onClose={onClose} email={email} businessId={businessId} templateId={templateId} extraVars={extraVars} /> : null;
}

function Inner({ onClose, email, businessId, templateId, extraVars }: { onClose: () => void; email?: Email | null; businessId?: string; templateId?: string; extraVars?: Record<string, string> }) {
  const db = useDb();
  const businesses = useBusinessMap();
  const { data: templates = [] } = useTable("email_templates");
  const { data: settings } = useSettings();

  const fillFrom = (tplId: string, bizId: string) => {
    const tpl = templates.find((t) => t.id === tplId);
    if (!tpl) return null;
    const vars = templateVars({ business: businesses.get(bizId), settings, money: (n) => money(n), extra: extraVars });
    return { subject: fillTemplate(tpl.subject, vars), body: fillTemplate(tpl.body, vars) };
  };

  const initialBiz = email?.business_id ?? businessId ?? "";
  const initialFill = !email && templateId ? fillFrom(templateId, initialBiz) : null;

  const f = useForm(schema, {
    business_id: initialBiz,
    direction: email?.direction ?? "sent",
    counterpart_email: email?.counterpart_email ?? (initialBiz ? businesses.get(initialBiz)?.email ?? "" : ""),
    subject: email?.subject ?? initialFill?.subject ?? "",
    body: email?.body ?? initialFill?.body ?? "",
    sent_at: toLocalInput(email?.sent_at ?? new Date()),
    status: email?.status ?? "sent",
    follow_up_date: email?.follow_up_date ?? "",
    template_id: email?.template_id ?? templateId ?? "",
    create_task: !email,
  });

  const applyTemplate = (tplId: string) => {
    f.set("template_id", tplId);
    const filled = fillFrom(tplId, f.values.business_id as string);
    if (filled) {
      f.set("subject", filled.subject);
      f.set("body", filled.body);
    }
  };

  const mailto = () => {
    const to = encodeURIComponent((f.values.counterpart_email as string) || "");
    const subject = encodeURIComponent((f.values.subject as string) || "");
    const body = encodeURIComponent((f.values.body as string) || "");
    window.open(`mailto:${to}?subject=${subject}&body=${body}`, "_blank");
  };

  const unfilled = /\{\{\s*\w+\s*\}\}/.test(`${f.values.subject} ${f.values.body}`);

  const submit = f.handleSubmit(async ({ create_task, ...data }) => {
    const values = { ...data, sent_at: new Date(data.sent_at).toISOString(), status: data.direction === "received" ? "received" : data.status };
    const ok = await withToast(async () => {
      if (email) return db.update("emails", email.id, values);
      await db.insert("emails", values);
      if (create_task && data.follow_up_date) {
        const b = data.business_id ? businesses.get(data.business_id) : undefined;
        await db.insert("tasks", {
          title: `Follow up on email: ${data.subject}`,
          business_id: data.business_id,
          kind: "follow_up",
          priority: "medium",
          due_date: data.follow_up_date,
          description: b ? `Email to ${b.name}` : null,
        });
      }
    }, email ? "Email updated" : "Email recorded");
    if (ok) onClose();
  });

  const direction = f.values.direction as string;

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={email ? "Edit email record" : "Record an email"}
      description="Log emails you sent or received. Automatic sending and syncing need the Gmail integration (see Settings → Integrations)."
      footer={
        <>
          <Button onClick={mailto} className="mr-auto" title="Opens your default email app with this message filled in">
            <ExternalLink className="h-3.5 w-3.5" /> Open in email app
          </Button>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => submit()} loading={f.submitting}>{email ? "Save" : "Save record"}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Business">
          <BusinessSelect
            value={f.values.business_id as string}
            allowEmpty
            onChange={(id) => {
              f.set("business_id", id);
              const b = businesses.get(id);
              if (b?.email) f.set("counterpart_email", b.email);
              if (f.values.template_id) {
                const filled = fillFrom(f.values.template_id as string, id);
                if (filled) {
                  f.set("subject", filled.subject);
                  f.set("body", filled.body);
                }
              }
            }}
          />
        </Field>
        <Field label="Direction">
          <Select {...f.field("direction")}>
            <option value="sent">Sent by me</option>
            <option value="received">Received from them</option>
          </Select>
        </Field>
        <Field label={direction === "sent" ? "Recipient email" : "Sender email"} error={f.errors.counterpart_email}>
          <Input type="email" {...f.field("counterpart_email")} />
        </Field>
        <Field label={direction === "sent" ? "Date sent" : "Date received"} required error={f.errors.sent_at}>
          <Input type="datetime-local" {...f.field("sent_at")} />
        </Field>
        {direction === "sent" && !email && (
          <Field label="Use template" className="sm:col-span-2">
            <Select value={f.values.template_id as string} onChange={(e) => applyTemplate(e.target.value)}>
              <option value="">— No template —</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({labelOf(TEMPLATE_CATEGORIES, t.category)})</option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Subject" required error={f.errors.subject} className="sm:col-span-2">
          <Input {...f.field("subject")} />
        </Field>
        <Field
          label="Content or summary"
          className="sm:col-span-2"
          hint={unfilled ? <span className="text-warn">Some {"{{placeholders}}"} are still empty. Fill them in before sending.</span> : undefined}
        >
          <Textarea {...f.field("body")} rows={10} className="font-mono text-[12px]" />
        </Field>
        {direction === "sent" && (
          <Field label="Status">
            <Select {...f.field("status")}>
              {EMAIL_STATUSES.filter((s) => s.value !== "received").map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Follow-up date">
          <Input type="date" {...f.field("follow_up_date")} />
        </Field>
        {!email && (
          <label className="flex items-center gap-2 text-xs text-muted sm:col-span-2">
            <input type="checkbox" className="accent-[#6e79ff]" {...f.checkbox("create_task")} />
            Create a follow-up task on the follow-up date
          </label>
        )}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
