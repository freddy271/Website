"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, CheckSquare, FileText, FolderKanban, Pencil, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { OptionBadge } from "@/components/ui/badge";
import { EmptyState, ErrorBlock, KeyValue, LoadingBlock, Progress } from "@/components/ui/misc";
import { RowMenu } from "@/components/ui/menu";
import { useConfirm } from "@/components/ui/confirm";
import { ProjectForm } from "@/components/projects/project-form";
import { TaskForm } from "@/components/tasks/task-form";
import { TaskRow } from "@/components/tasks/task-row";
import { BusinessLink } from "@/components/common/business-link";
import { useBusinessMap } from "@/components/common/business-select";
import { INVOICE_STATUSES, PROJECT_STATUSES } from "@/lib/constants";
import { useDb, useTable, withToast } from "@/lib/db";
import { fmtDate, fmtDateTime, money } from "@/lib/format";
import { projectProgress } from "@/lib/metrics";
import type { ChecklistItem, ProjectStatus, Task } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const db = useDb();
  const confirm = useConfirm();
  const projects = useTable("projects");
  const { data: checklist = [] } = useTable("project_checklist_items");
  const { data: activity = [] } = useTable("activity_log");
  const { data: tasks = [] } = useTable("tasks");
  const { data: invoices = [] } = useTable("invoices");
  const { data: expenses = [] } = useTable("expenses");
  const businesses = useBusinessMap();
  const [editOpen, setEditOpen] = useState(false);
  const [task, setTask] = useState<Task | null | undefined>(undefined);
  const [newItem, setNewItem] = useState("");
  const [notes, setNotes] = useState<string | null>(null);

  const p = projects.data?.find((x) => x.id === id);
  const items = useMemo(() => checklist.filter((c) => c.project_id === id).sort((a, b) => a.position - b.position), [checklist, id]);
  const history = activity.filter((a) => a.project_id === id);
  const projectTasks = tasks.filter((t) => t.project_id === id);
  const projectInvoices = invoices.filter((i) => i.project_id === id);
  const projectExpenses = expenses.filter((e) => e.project_id === id);

  if (projects.isLoading) return <LoadingBlock />;
  if (projects.error) return <ErrorBlock error={projects.error} />;
  if (!p) return <EmptyState icon={FolderKanban} title="Project not found" action={<Button onClick={() => router.push("/projects")}>Back to projects</Button>} />;

  const business = businesses.get(p.business_id);
  const progress = projectProgress(p, checklist);
  const invoiced = projectInvoices.filter((i) => i.effective_status !== "cancelled").reduce((s, i) => s + Number(i.total), 0);
  const paid = projectInvoices.reduce((s, i) => s + Number(i.amount_paid), 0);
  const costs = projectExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const stageIndex = PROJECT_STATUSES.findIndex((s) => s.value === p.status);

  const setStatus = (status: ProjectStatus) => withToast(() => db.update("projects", p.id, { status }), `Moved to ${PROJECT_STATUSES.find((s) => s.value === status)?.label}`);
  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItem.trim()) return;
    const ok = await withToast(() => db.insert("project_checklist_items", { project_id: p.id, title: newItem.trim(), position: (items.at(-1)?.position ?? -1) + 1 }));
    if (ok) setNewItem("");
  };
  const toggleItem = (c: ChecklistItem) => withToast(() => db.update("project_checklist_items", c.id, { done: !c.done }));
  const removeItem = (c: ChecklistItem) => withToast(() => db.remove("project_checklist_items", c.id));
  const move = async (c: ChecklistItem, dir: -1 | 1) => {
    const idx = items.findIndex((x) => x.id === c.id);
    const other = items[idx + dir];
    if (!other) return;
    await withToast(async () => {
      await db.update("project_checklist_items", c.id, { position: other.position });
      await db.update("project_checklist_items", other.id, { position: c.position });
    });
  };
  const remove = async () => {
    if (await confirm({ title: `Delete ${p.name}?`, message: "The project, its checklist and history are permanently deleted. Invoices linked to it are kept but unlinked." })) {
      const ok = await withToast(() => db.remove("projects", p.id), "Project deleted");
      if (ok) router.push("/projects");
    }
  };
  const saveNotes = async () => {
    if (notes === null) return;
    const ok = await withToast(() => db.update("projects", p.id, { dev_notes: notes || null }), "Notes saved");
    if (ok) setNotes(null);
  };

  return (
    <>
      <Link href="/projects" className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg"><ArrowLeft className="h-3.5 w-3.5" /> Projects</Link>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{p.name}</h1>
          <div className="mt-1 flex items-center gap-2 text-xs text-muted">
            <OptionBadge options={PROJECT_STATUSES} value={p.status} />
            <span>for</span> <BusinessLink business={business} />
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setTask(null)}><CheckSquare className="h-3.5 w-3.5" /> Add task</Button>
          <Link href={`/invoices/new?business=${p.business_id}&project=${p.id}`}><Button><FileText className="h-3.5 w-3.5" /> Invoice</Button></Link>
          <Button variant="primary" onClick={() => setEditOpen(true)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>
          <RowMenu items={[{ label: "Delete project", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: remove }]} />
        </div>
      </div>

      <Card className="mb-6 p-4">
        <div className="mb-3 flex items-center justify-between text-xs">
          <span className="text-muted">Progress</span>
          <span className="font-medium text-fg tabular">{progress}%</span>
        </div>
        <Progress value={progress} tone={progress === 100 ? "green" : "blue"} className="h-2" />
        <div className="mt-5 grid grid-cols-4 gap-1 sm:grid-cols-8">
          {PROJECT_STATUSES.map((s, i) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setStatus(s.value)}
              className={cn(
                "rounded-md border px-1 py-2 text-center text-[11px] font-medium transition-colors",
                i === stageIndex ? "border-active/50 bg-active/15 text-[#9cc5ff]" : i < stageIndex ? "border-line bg-white/[0.03] text-muted" : "border-line text-faint hover:text-fg",
              )}
            >
              {i < stageIndex && <Check className="mx-auto mb-0.5 h-3 w-3" />}
              {s.label}
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Checklist" description={`${items.filter((c) => c.done).length} of ${items.length} done`} />
            <CardBody>
              <div className="space-y-0.5">
                {items.map((c, i) => (
                  <div key={c.id} className="group flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-white/[0.03]">
                    <button type="button" onClick={() => toggleItem(c)} className={cn("flex h-4 w-4 shrink-0 items-center justify-center rounded border", c.done ? "border-revenue bg-revenue text-black" : "border-line-strong hover:border-brand")} aria-label="Toggle">
                      {c.done && <Check className="h-3 w-3" strokeWidth={3} />}
                    </button>
                    <span className={cn("flex-1 text-[13px]", c.done ? "text-faint line-through" : "text-fg")}>{c.title}</span>
                    <button type="button" disabled={i === 0} onClick={() => move(c, -1)} className="px-1 text-xs text-faint opacity-0 hover:text-fg group-hover:opacity-100 disabled:invisible" aria-label="Move up">↑</button>
                    <button type="button" disabled={i === items.length - 1} onClick={() => move(c, 1)} className="px-1 text-xs text-faint opacity-0 hover:text-fg group-hover:opacity-100 disabled:invisible" aria-label="Move down">↓</button>
                    <button type="button" onClick={() => removeItem(c)} className="text-faint opacity-0 hover:text-expense group-hover:opacity-100" aria-label="Remove item"><X className="h-3.5 w-3.5" /></button>
                  </div>
                ))}
              </div>
              <form onSubmit={addItem} className="mt-3 flex gap-2">
                <Input value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add a checklist item…" />
                <Button type="submit" disabled={!newItem.trim()}><Plus className="h-3.5 w-3.5" /> Add</Button>
              </form>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Tasks" action={<Button size="sm" variant="ghost" onClick={() => setTask(null)}><Plus className="h-3 w-3" /> Add</Button>} />
            <CardBody>
              {projectTasks.length ? projectTasks.map((t) => <TaskRow key={t.id} task={t} onEdit={setTask} showBusiness={false} />) : <p className="text-xs text-faint">No tasks linked to this project.</p>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Development notes"
              action={notes === null ? <Button size="sm" variant="ghost" onClick={() => setNotes(p.dev_notes ?? "")}><Pencil className="h-3 w-3" /> Edit</Button> : (
                <div className="flex gap-1"><Button size="sm" onClick={() => setNotes(null)}>Cancel</Button><Button size="sm" variant="primary" onClick={saveNotes}>Save</Button></div>
              )}
            />
            <CardBody>
              {notes === null ? <p className="whitespace-pre-line text-[13px] leading-relaxed text-muted">{p.dev_notes || "No notes yet."}</p> : <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={8} autoFocus />}
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Details" />
            <CardBody className="divide-y divide-line/60">
              <KeyValue label="Client"><BusinessLink business={business} /></KeyValue>
              <KeyValue label="Price">{money(p.price)}</KeyValue>
              <KeyValue label="Start date">{fmtDate(p.start_date)}</KeyValue>
              <KeyValue label="Deadline">{fmtDate(p.deadline)}</KeyValue>
              {p.completed_at && <KeyValue label="Completed">{fmtDate(p.completed_at)}</KeyValue>}
              <KeyValue label="Invoiced">{money(invoiced)}</KeyValue>
              <KeyValue label="Paid"><span className="text-revenue">{money(paid)}</span></KeyValue>
              <KeyValue label="Project costs"><span className={costs ? "text-expense" : ""}>{money(costs)}</span></KeyValue>
            </CardBody>
          </Card>
          {p.description && (
            <Card><CardHeader title="Description" /><CardBody><p className="whitespace-pre-line text-[13px] leading-relaxed text-muted">{p.description}</p></CardBody></Card>
          )}
          <Card>
            <CardHeader title="Invoices" />
            <CardBody className="space-y-1">
              {projectInvoices.length ? projectInvoices.map((i) => (
                <Link key={i.id} href={`/invoices/${i.id}`} className="flex items-center justify-between rounded-md px-2 py-1.5 text-[13px] hover:bg-white/[0.03]">
                  <span>{i.invoice_number} · {money(i.total)}</span>
                  <OptionBadge options={INVOICE_STATUSES} value={i.effective_status} />
                </Link>
              )) : <p className="text-xs text-faint">No invoices for this project yet.</p>}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Project history" />
            <CardBody>
              {history.length ? (
                <ol className="space-y-3">
                  {history.map((h) => (
                    <li key={h.id} className="flex gap-2.5 text-xs">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-active" />
                      <div><div className="text-muted">{h.title}</div><div className="text-faint">{fmtDateTime(h.occurred_at)}</div></div>
                    </li>
                  ))}
                </ol>
              ) : <p className="text-xs text-faint">Stage changes will appear here.</p>}
            </CardBody>
          </Card>
        </div>
      </div>

      <ProjectForm open={editOpen} project={p} onClose={() => setEditOpen(false)} />
      <TaskForm open={task !== undefined} task={task} businessId={p.business_id} projectId={p.id} onClose={() => setTask(undefined)} />
    </>
  );
}
