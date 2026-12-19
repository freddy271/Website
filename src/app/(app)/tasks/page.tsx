"use client";

import { Suspense, useMemo, useState } from "react";
import { addDays, format } from "date-fns";
import { AlertTriangle, CalendarDays, CheckCircle2, CheckSquare, Clock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Tabs } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { SearchInput, matches } from "@/components/ui/search";
import { TaskForm } from "@/components/tasks/task-form";
import { TaskRow } from "@/components/tasks/task-row";
import { useBusinessMap } from "@/components/common/business-select";
import { useNewParam } from "@/components/common/use-new-param";
import { TASK_PRIORITIES } from "@/lib/constants";
import { useTable } from "@/lib/db";
import { todayISO } from "@/lib/format";
import type { Task } from "@/lib/types";

type View = "focus" | "upcoming" | "all" | "completed";
const PRIORITY_RANK = { urgent: 0, high: 1, medium: 2, low: 3 } as const;

export default function TasksPage() {
  return <Suspense><Tasks /></Suspense>;
}

function Tasks() {
  const { data = [], isLoading, error } = useTable("tasks");
  const businesses = useBusinessMap();
  const [view, setView] = useState<View>("focus");
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("");
  const [priority, setPriority] = useState("");
  const [editing, setEditing] = useState<Task | null | undefined>(undefined);
  const [newKind, setNewKind] = useState<"task" | "follow_up">("task");
  useNewParam(() => { setNewKind("task"); setEditing(null); });

  const today = todayISO();
  const weekEnd = format(addDays(new Date(), 7), "yyyy-MM-dd");

  const filtered = useMemo(
    () => data.filter((t) => (!kind || t.kind === kind) && (!priority || t.priority === priority) && matches(query, t.title, t.description, t.business_id ? businesses.get(t.business_id)?.name : null)),
    [data, kind, priority, query, businesses],
  );
  const sortOpen = (a: Task, b: Task) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  const open = filtered.filter((t) => t.status !== "done");
  const overdue = open.filter((t) => t.due_date && t.due_date < today).sort(sortOpen);
  const dueToday = open.filter((t) => t.due_date === today).sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  const upcoming = open.filter((t) => t.due_date && t.due_date > today).sort(sortOpen);
  const noDate = open.filter((t) => !t.due_date);
  const followUps = upcoming.filter((t) => t.kind === "follow_up");
  const completed = filtered.filter((t) => t.status === "done").sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  const overdueFollowUps = data.filter((t) => t.status !== "done" && t.kind === "follow_up" && t.due_date && t.due_date < today).length;

  const list = (tasks: Task[], emptyText: string) =>
    tasks.length ? <div className="space-y-0.5 p-2">{tasks.map((t) => <TaskRow key={t.id} task={t} business={t.business_id ? businesses.get(t.business_id) : undefined} onEdit={setEditing} />)}</div> : <p className="px-4 pb-4 text-xs text-faint">{emptyText}</p>;

  return (
    <>
      <PageHeader
        title="Tasks & Follow-ups"
        description="Never forget a potential customer."
        actions={
          <>
            <Button onClick={() => { setNewKind("follow_up"); setEditing(null); }}><Clock className="h-3.5 w-3.5" /> New follow-up</Button>
            <Button variant="primary" onClick={() => { setNewKind("task"); setEditing(null); }}><Plus className="h-3.5 w-3.5" /> New task</Button>
          </>
        }
      />

      {overdueFollowUps > 0 && (
        <div className="mb-5 flex items-center gap-3 rounded-lg border border-expense/30 bg-expense/[0.07] px-4 py-3 text-[13px] text-[#ff9a9d]">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span><strong>{overdueFollowUps} follow-up{overdueFollowUps > 1 ? "s are" : " is"} overdue.</strong> These potential customers are waiting to hear from you.</span>
        </div>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Overdue" value={overdue.length} icon={AlertTriangle} tone={overdue.length ? "expense" : "default"} />
        <StatCard label="Due today" value={dueToday.length} icon={CalendarDays} tone={dueToday.length ? "warn" : "default"} />
        <StatCard label="Due this week" value={upcoming.filter((t) => t.due_date! <= weekEnd).length} icon={Clock} tone="active" />
        <StatCard label="Completed (7 days)" value={completed.filter((t) => t.completed_at && t.completed_at >= format(addDays(new Date(), -7), "yyyy-MM-dd")).length} icon={CheckCircle2} tone="revenue" />
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={view}
          onChange={setView}
          tabs={[
            { value: "focus", label: "Today & overdue", count: overdue.length + dueToday.length },
            { value: "upcoming", label: "Upcoming", count: upcoming.length },
            { value: "all", label: "All open", count: open.length },
            { value: "completed", label: "Completed", count: completed.length },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <SearchInput value={query} onChange={setQuery} placeholder="Search tasks…" className="sm:w-52" />
          <Select value={kind} onChange={(e) => setKind(e.target.value)} className="w-32"><option value="">All types</option><option value="task">Tasks</option><option value="follow_up">Follow-ups</option></Select>
          <Select value={priority} onChange={(e) => setPriority(e.target.value)} className="w-32"><option value="">Any priority</option>{TASK_PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>
        </div>
      </div>

      {isLoading ? <LoadingBlock /> : error ? <ErrorBlock error={error} /> : !data.length ? (
        <Card><EmptyState icon={CheckSquare} title="No tasks yet" action={<Button variant="primary" onClick={() => setEditing(null)}>Create a task</Button>} /></Card>
      ) : view === "focus" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className={overdue.length ? "border-expense/25" : undefined}>
            <CardHeader title={<span className="flex items-center gap-2 text-expense"><AlertTriangle className="h-3.5 w-3.5" /> Overdue</span>} description="Past their due date" />
            {list(overdue, "Nothing overdue. Nice work!")}
          </Card>
          <Card>
            <CardHeader title={<span className="flex items-center gap-2"><CalendarDays className="h-3.5 w-3.5 text-warn" /> Today</span>} />
            {list(dueToday, "Nothing due today.")}
          </Card>
          <Card className="lg:col-span-2">
            <CardHeader title={<span className="flex items-center gap-2"><Clock className="h-3.5 w-3.5 text-pink-300" /> Upcoming follow-ups</span>} description="Potential customers to contact soon" />
            {list(followUps.slice(0, 10), "No follow-ups scheduled.")}
          </Card>
        </div>
      ) : view === "upcoming" ? (
        <Card>{list([...upcoming, ...noDate], "Nothing upcoming.")}</Card>
      ) : view === "all" ? (
        <Card>{list([...overdue, ...dueToday, ...upcoming, ...noDate], "No open tasks.")}</Card>
      ) : (
        <Card>{list(completed, "No completed tasks yet.")}</Card>
      )}

      <TaskForm open={editing !== undefined} task={editing} defaultKind={newKind} onClose={() => setEditing(undefined)} />
    </>
  );
}
