"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { CalendarClock, FolderKanban, LayoutGrid, List, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { OptionBadge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/table";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Progress } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { SearchInput, matches } from "@/components/ui/search";
import { ProjectForm } from "@/components/projects/project-form";
import { BusinessLink } from "@/components/common/business-link";
import { useBusinessMap } from "@/components/common/business-select";
import { useNewParam } from "@/components/common/use-new-param";
import { PROJECT_STATUSES } from "@/lib/constants";
import { useTable } from "@/lib/db";
import { fmtDate, money, todayISO } from "@/lib/format";
import { isActiveProject, projectProgress } from "@/lib/metrics";
import type { Project } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function ProjectsPage() {
  return <Suspense><Projects /></Suspense>;
}

function Projects() {
  const router = useRouter();
  const { data = [], isLoading, error } = useTable("projects");
  const { data: checklist = [] } = useTable("project_checklist_items");
  const businesses = useBusinessMap();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [view, setView] = useState<"board" | "list">("board");
  const [creating, setCreating] = useState<string | null | undefined>(undefined);
  useNewParam((v) => setCreating(v === "1" ? null : v));

  const today = todayISO();
  const rows = useMemo(
    () => data.filter((p) => (!status || p.status === status) && matches(query, p.name, businesses.get(p.business_id)?.name, p.description)),
    [data, status, query, businesses],
  );
  const active = data.filter(isActiveProject);
  const overdue = data.filter((p) => p.deadline && p.deadline < today && !["completed", "delivered"].includes(p.status));
  const completed = data.filter((p) => ["completed", "delivered"].includes(p.status));

  const deadlineLabel = (p: Project) => {
    if (!p.deadline) return <span className="text-faint">No deadline</span>;
    if (["completed", "delivered"].includes(p.status)) return <span className="text-muted">{fmtDate(p.deadline)}</span>;
    const days = differenceInCalendarDays(parseISO(p.deadline), new Date());
    return (
      <span className={cn(days < 0 ? "text-expense" : days <= 7 ? "text-warn" : "text-muted")}>
        {days < 0 ? `${-days}d overdue` : days === 0 ? "Due today" : `${days}d left`}
      </span>
    );
  };

  const columns: Column<Project>[] = [
    { key: "name", header: "Project", sortValue: (p) => p.name, cell: (p) => <div><div className="font-medium text-fg">{p.name}</div><BusinessLink business={businesses.get(p.business_id)} className="text-xs text-muted hover:text-fg" /></div> },
    { key: "status", header: "Stage", sortValue: (p) => PROJECT_STATUSES.findIndex((s) => s.value === p.status), cell: (p) => <OptionBadge options={PROJECT_STATUSES} value={p.status} /> },
    {
      key: "progress", header: "Progress", sortValue: (p) => projectProgress(p, checklist),
      cell: (p) => { const v = projectProgress(p, checklist); return <div className="flex w-36 items-center gap-2"><Progress value={v} tone={v === 100 ? "green" : "blue"} /><span className="w-8 text-right text-xs text-muted tabular">{v}%</span></div>; },
    },
    { key: "price", header: "Price", align: "right", sortValue: (p) => Number(p.price), cell: (p) => money(p.price) },
    { key: "start", header: "Started", sortValue: (p) => p.start_date, cell: (p) => <span className="text-muted">{fmtDate(p.start_date)}</span> },
    { key: "deadline", header: "Deadline", sortValue: (p) => p.deadline, cell: (p) => <div className="text-xs">{fmtDate(p.deadline)}<div>{deadlineLabel(p)}</div></div> },
  ];

  return (
    <>
      <PageHeader
        title="Projects"
        description="Every website you're building, from kickoff to delivery."
        actions={
          <>
            <div className="flex rounded-md border border-line-strong bg-surface-2 p-0.5">
              <button type="button" onClick={() => setView("board")} className={cn("rounded p-1.5", view === "board" ? "bg-white/10 text-fg" : "text-muted")} aria-label="Board view"><LayoutGrid className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => setView("list")} className={cn("rounded p-1.5", view === "list" ? "bg-white/10 text-fg" : "text-muted")} aria-label="List view"><List className="h-3.5 w-3.5" /></button>
            </div>
            <Button variant="primary" onClick={() => setCreating(null)}><Plus className="h-3.5 w-3.5" /> New project</Button>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active projects" value={active.length} icon={FolderKanban} tone="active" />
        <StatCard label="Value in progress" value={money(active.reduce((s, p) => s + Number(p.price), 0))} tone="active" />
        <StatCard label="Completed / delivered" value={completed.length} tone="revenue" />
        <StatCard label="Past deadline" value={overdue.length} icon={CalendarClock} tone={overdue.length ? "expense" : "default"} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={query} onChange={setQuery} placeholder="Search projects…" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40">
          <option value="">All stages</option>
          {PROJECT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </div>

      {isLoading ? <LoadingBlock /> : error ? <ErrorBlock error={error} /> : !rows.length ? (
        <Card><EmptyState icon={FolderKanban} title={data.length ? "No projects match" : "No projects yet"} action={!data.length && <Button variant="primary" onClick={() => setCreating(null)}>Create a project</Button>} /></Card>
      ) : view === "list" ? (
        <Card><DataTable rows={rows} columns={columns} defaultSort={{ key: "deadline", dir: "asc" }} onRowClick={(p) => router.push(`/projects/${p.id}`)} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows
            .sort((a, b) => Number(["completed", "delivered"].includes(a.status)) - Number(["completed", "delivered"].includes(b.status)) || (a.deadline ?? "9").localeCompare(b.deadline ?? "9"))
            .map((p) => {
              const v = projectProgress(p, checklist);
              const items = checklist.filter((c) => c.project_id === p.id);
              return (
                <Card key={p.id} onClick={() => router.push(`/projects/${p.id}`)} className={cn("cursor-pointer p-4 transition-all hover:-translate-y-0.5 hover:border-line-strong", isActiveProject(p) && "border-l-2 border-l-active")}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-fg">{p.name}</div>
                      <div className="truncate text-xs text-muted">{businesses.get(p.business_id)?.name ?? "—"}</div>
                    </div>
                    <OptionBadge options={PROJECT_STATUSES} value={p.status} />
                  </div>
                  <div className="mt-4 flex items-center gap-3">
                    <Progress value={v} tone={v === 100 ? "green" : "blue"} />
                    <span className="text-xs text-muted tabular">{v}%</span>
                  </div>
                  <div className="mt-1 text-[11px] text-faint">{items.filter((c) => c.done).length}/{items.length} checklist items</div>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-xs">
                    <span className="font-medium text-fg tabular">{money(p.price)}</span>
                    {deadlineLabel(p)}
                  </div>
                </Card>
              );
            })}
        </div>
      )}
      <ProjectForm open={creating !== undefined} businessId={creating ?? undefined} onClose={() => setCreating(undefined)} onSaved={(p) => router.push(`/projects/${p.id}`)} />
    </>
  );
}
