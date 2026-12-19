"use client";

import { Check, Pencil, Trash2 } from "lucide-react";
import { OptionBadge, Badge } from "@/components/ui/badge";
import { RowMenu } from "@/components/ui/menu";
import { useConfirm } from "@/components/ui/confirm";
import { BusinessLink } from "@/components/common/business-link";
import { TASK_PRIORITIES } from "@/lib/constants";
import { useDb, withToast } from "@/lib/db";
import { fmtDate, todayISO } from "@/lib/format";
import type { Business, Task } from "@/lib/types";
import { cn } from "@/lib/utils";

export function TaskRow({ task, business, onEdit, showBusiness = true }: { task: Task; business?: Business; onEdit: (t: Task) => void; showBusiness?: boolean }) {
  const db = useDb();
  const confirm = useConfirm();
  const today = todayISO();
  const done = task.status === "done";
  const overdue = !done && !!task.due_date && task.due_date < today;
  const dueToday = !done && task.due_date === today;

  const toggle = () => withToast(() => db.update("tasks", task.id, { status: done ? "todo" : "done" }), done ? "Task reopened" : "Task completed");
  const remove = async () => {
    if (await confirm({ title: "Delete task?", message: `"${task.title}" will be permanently deleted.` })) await withToast(() => db.remove("tasks", task.id), "Task deleted");
  };

  return (
    <div className={cn("group flex items-start gap-3 rounded-lg border border-transparent px-3 py-2.5 transition-colors hover:border-line hover:bg-white/[0.02]", overdue && "border-expense/20 bg-expense/[0.04]")}>
      <button
        type="button"
        onClick={toggle}
        aria-label={done ? "Mark as not done" : "Mark as done"}
        className={cn(
          "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors",
          done ? "border-revenue bg-revenue text-black" : "border-line-strong hover:border-brand",
        )}
      >
        {done && <Check className="h-3 w-3" strokeWidth={3} />}
      </button>
      <div className="min-w-0 flex-1 cursor-pointer" onClick={() => onEdit(task)}>
        <div className={cn("text-[13px] font-medium", done ? "text-faint line-through" : "text-fg")}>{task.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          {task.kind === "follow_up" && <Badge tone="pink" dot={false}>Follow-up</Badge>}
          <OptionBadge options={TASK_PRIORITIES} value={task.priority} />
          {task.due_date && (
            <span className={cn(overdue && "font-medium text-expense", dueToday && "font-medium text-warn")}>
              {overdue ? "Overdue · " : dueToday ? "Today · " : "Due "}
              {fmtDate(task.due_date)}
            </span>
          )}
          {showBusiness && business && <BusinessLink business={business} className="text-muted hover:text-fg" />}
          {task.status === "in_progress" && <span className="text-active">In progress</span>}
        </div>
        {task.description && <p className="mt-1 line-clamp-2 text-xs text-faint">{task.description}</p>}
      </div>
      <RowMenu
        className="opacity-60 group-hover:opacity-100"
        items={[
          { label: "Edit", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => onEdit(task) },
          { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: remove },
        ]}
      />
    </div>
  );
}
