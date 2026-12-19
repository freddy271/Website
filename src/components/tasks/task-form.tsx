"use client";

import { z } from "zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { BusinessSelect } from "@/components/common/business-select";
import { useForm } from "@/hooks/use-form";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/lib/constants";
import { useDb, useTable, withToast } from "@/lib/db";
import type { Task } from "@/lib/types";
import { optionalDate, optionalText, requiredText } from "@/lib/validation";

const schema = z.object({
  title: requiredText("Title"),
  description: optionalText,
  business_id: optionalText,
  project_id: optionalText,
  kind: z.enum(["task", "follow_up"]),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  due_date: optionalDate,
  status: z.enum(["todo", "in_progress", "done"]),
});

export function TaskForm({
  open, onClose, task, businessId, projectId, defaultKind = "task",
}: { open: boolean; onClose: () => void; task?: Task | null; businessId?: string; projectId?: string; defaultKind?: "task" | "follow_up" }) {
  return open ? <Inner onClose={onClose} task={task} businessId={businessId} projectId={projectId} defaultKind={defaultKind} /> : null;
}

function Inner({ onClose, task, businessId, projectId, defaultKind }: { onClose: () => void; task?: Task | null; businessId?: string; projectId?: string; defaultKind: "task" | "follow_up" }) {
  const db = useDb();
  const { data: projects = [] } = useTable("projects");
  const f = useForm(schema, {
    title: task?.title ?? "",
    description: task?.description ?? "",
    business_id: task?.business_id ?? businessId ?? "",
    project_id: task?.project_id ?? projectId ?? "",
    kind: task?.kind ?? defaultKind,
    priority: task?.priority ?? "medium",
    due_date: task?.due_date ?? "",
    status: task?.status ?? "todo",
  });
  const businessProjects = projects.filter((p) => !f.values.business_id || p.business_id === f.values.business_id);

  const submit = f.handleSubmit(async (data) => {
    const ok = await withToast(
      () => (task ? db.update("tasks", task.id, data) : db.insert("tasks", data)),
      task ? "Task updated" : "Task created",
    );
    if (ok) onClose();
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={task ? "Edit task" : defaultKind === "follow_up" ? "New follow-up" : "New task"}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => submit()} loading={f.submitting}>{task ? "Save" : "Create"}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Title" required error={f.errors.title} className="sm:col-span-2">
          <Input {...f.field("title")} autoFocus placeholder="e.g. Call back about pricing" />
        </Field>
        <Field label="Description" className="sm:col-span-2">
          <Textarea {...f.field("description")} rows={3} />
        </Field>
        <Field label="Business / client">
          <BusinessSelect value={f.values.business_id as string} onChange={(v) => f.set("business_id", v)} allowEmpty />
        </Field>
        <Field label="Project">
          <Select {...f.field("project_id")}>
            <option value="">— None —</option>
            {businessProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </Select>
        </Field>
        <Field label="Type">
          <Select {...f.field("kind")}>
            <option value="task">Task</option>
            <option value="follow_up">Follow-up</option>
          </Select>
        </Field>
        <Field label="Priority">
          <Select {...f.field("priority")}>
            {TASK_PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </Select>
        </Field>
        <Field label="Due date" error={f.errors.due_date}>
          <Input type="date" {...f.field("due_date")} />
        </Field>
        <Field label="Status">
          <Select {...f.field("status")}>
            {TASK_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
