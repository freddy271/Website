"use client";

import { z } from "zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { BusinessSelect } from "@/components/common/business-select";
import { useForm } from "@/hooks/use-form";
import { PROJECT_STATUSES } from "@/lib/constants";
import { useDb, withToast } from "@/lib/db";
import { todayISO } from "@/lib/format";
import type { Project } from "@/lib/types";
import { money, optionalDate, optionalText, requiredText } from "@/lib/validation";

const DEFAULT_CHECKLIST = [
  "Kickoff call & requirements", "Collect logo, photos and copy", "Sitemap & wireframes", "Homepage design", "Inner page designs",
  "Build pages", "Mobile & browser testing", "SEO basics (titles, meta, sitemap)", "Client review", "Launch & DNS", "Handover & training",
];

const schema = z
  .object({
    business_id: z.string().min(1, "Choose a client"),
    name: requiredText("Project name"),
    price: money("Price"),
    start_date: optionalDate,
    deadline: optionalDate,
    status: z.string(),
    description: optionalText,
    dev_notes: optionalText,
    add_checklist: z.boolean().optional(),
  })
  .refine((v) => !v.start_date || !v.deadline || v.deadline >= v.start_date, { path: ["deadline"], message: "Deadline must be after the start date" });

export function ProjectForm({ open, onClose, project, businessId, onSaved }: { open: boolean; onClose: () => void; project?: Project | null; businessId?: string; onSaved?: (p: Project) => void }) {
  return open ? <Inner onClose={onClose} project={project} businessId={businessId} onSaved={onSaved} /> : null;
}

function Inner({ onClose, project, businessId, onSaved }: { onClose: () => void; project?: Project | null; businessId?: string; onSaved?: (p: Project) => void }) {
  const db = useDb();
  const f = useForm(schema, {
    business_id: project?.business_id ?? businessId ?? "",
    name: project?.name ?? "",
    price: project ? String(project.price) : "",
    start_date: project?.start_date ?? todayISO(),
    deadline: project?.deadline ?? "",
    status: project?.status ?? "not_started",
    description: project?.description ?? "",
    dev_notes: project?.dev_notes ?? "",
    add_checklist: !project,
  });

  const submit = f.handleSubmit(async ({ add_checklist, ...v }) => {
    let saved: Project | undefined;
    const ok = await withToast(async () => {
      if (project) {
        saved = await db.update<Project>("projects", project.id, v);
        return;
      }
      saved = await db.insert<Project>("projects", v);
      if (add_checklist) await db.insertMany("project_checklist_items", DEFAULT_CHECKLIST.map((title, position) => ({ project_id: saved!.id, title, position })));
    }, project ? "Project saved" : "Project created");
    if (ok && saved) {
      onSaved?.(saved);
      onClose();
    }
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={project ? "Edit project" : "New website project"}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => submit()} loading={f.submitting}>{project ? "Save" : "Create project"}</Button></>}
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Project name" required error={f.errors.name} className="sm:col-span-2"><Input {...f.field("name")} autoFocus placeholder="e.g. Sunrise Bakery website" /></Field>
        <Field label="Client" required error={f.errors.business_id}>
          <BusinessSelect value={f.values.business_id as string} onChange={(v) => f.set("business_id", v)} invalid={!!f.errors.business_id} />
        </Field>
        <Field label="Project price" error={f.errors.price}><Input type="number" min="0" step="50" {...f.field("price")} /></Field>
        <Field label="Start date"><Input type="date" {...f.field("start_date")} /></Field>
        <Field label="Deadline" error={f.errors.deadline}><Input type="date" {...f.field("deadline")} /></Field>
        <Field label="Status">
          <Select {...f.field("status")}>{PROJECT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</Select>
        </Field>
        <div />
        <Field label="Description" className="sm:col-span-2"><Textarea {...f.field("description")} rows={3} placeholder="Pages, features, goals…" /></Field>
        <Field label="Development notes" className="sm:col-span-2"><Textarea {...f.field("dev_notes")} rows={3} placeholder="Tech stack, logins, hosting, decisions…" /></Field>
        {!project && (
          <label className="flex items-center gap-2 text-xs text-muted sm:col-span-2">
            <input type="checkbox" className="accent-[#6e79ff]" {...f.checkbox("add_checklist")} /> Add the standard website checklist (11 steps, editable)
          </label>
        )}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
