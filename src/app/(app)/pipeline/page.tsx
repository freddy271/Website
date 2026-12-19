"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  DndContext, DragOverlay, PointerSensor, KeyboardSensor, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragStartEvent,
} from "@dnd-kit/core";
import { useQueryClient } from "@tanstack/react-query";
import { differenceInCalendarDays, parseISO } from "date-fns";
import { Clock, Globe, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, ErrorBlock, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { SearchInput, matches } from "@/components/ui/search";
import { BusinessForm } from "@/components/business/business-form";
import { businessHref } from "@/components/common/business-link";
import { STAGES, type Tone } from "@/lib/constants";
import { useDb, useTable, withToast } from "@/lib/db";
import { money } from "@/lib/format";
import type { Business, Stage } from "@/lib/types";
import { cn } from "@/lib/utils";

const TONE_BAR: Record<Tone, string> = {
  gray: "bg-[#8b8d98]", blue: "bg-active", green: "bg-revenue", red: "bg-expense", amber: "bg-warn", violet: "bg-brand", cyan: "bg-cyan-400", pink: "bg-pink-400",
};

export default function PipelinePage() {
  const { data = [], isLoading, error } = useTable("businesses");
  const db = useDb();
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [addStage, setAddStage] = useState<Stage | null>(null);
  const [hideClosed, setHideClosed] = useState(false);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));

  const filtered = useMemo(() => data.filter((b) => matches(query, b.name, b.contact_name, b.city, b.category)), [data, query]);
  const byStage = useMemo(() => {
    const map = Object.fromEntries(STAGES.map((s) => [s.value, [] as Business[]])) as Record<Stage, Business[]>;
    for (const b of filtered) map[b.stage]?.push(b);
    for (const k of Object.keys(map) as Stage[]) map[k].sort((a, b) => b.stage_changed_at.localeCompare(a.stage_changed_at));
    return map;
  }, [filtered]);

  const stages = hideClosed ? STAGES.filter((s) => s.value !== "won" && s.value !== "lost") : STAGES;
  const active = activeId ? data.find((b) => b.id === activeId) : null;
  const openValue = data.filter((b) => b.stage !== "won" && b.stage !== "lost").reduce((s, b) => s + Number(b.estimated_value), 0);

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = async (e: DragEndEvent) => {
    setActiveId(null);
    const to = e.over?.id as Stage | undefined;
    const b = data.find((x) => x.id === e.active.id);
    if (!to || !b || b.stage === to) return;
    // Optimistic update so the card lands instantly
    qc.setQueryData<Business[]>(["businesses"], (old) => old?.map((x) => (x.id === b.id ? { ...x, stage: to, stage_changed_at: new Date().toISOString() } : x)));
    const ok = await withToast(() => db.update("businesses", b.id, { stage: to }), `${b.name} → ${STAGES.find((s) => s.value === to)?.label}`);
    if (!ok) qc.invalidateQueries({ queryKey: ["businesses"] });
  };

  if (isLoading) return <LoadingBlock />;
  if (error) return <ErrorBlock error={error} />;

  return (
    <>
      <PageHeader
        title="Sales Pipeline"
        description={`Drag businesses between stages · ${money(openValue)} in open deals`}
        actions={
          <>
            <label className="flex items-center gap-2 text-xs text-muted">
              <input type="checkbox" className="accent-[#6e79ff]" checked={hideClosed} onChange={(e) => setHideClosed(e.target.checked)} /> Hide Won / Lost
            </label>
            <SearchInput value={query} onChange={setQuery} placeholder="Filter cards…" className="sm:w-52" />
            <Button variant="primary" onClick={() => setAddStage("new_lead")}><Plus className="h-3.5 w-3.5" /> Add lead</Button>
          </>
        }
      />
      <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
        <div className="-mx-4 overflow-x-auto px-4 pb-4 lg:-mx-8 lg:px-8">
          <div className="flex min-w-max gap-3">
            {stages.map((s) => (
              <Column key={s.value} stage={s.value} label={s.label} tone={s.tone} items={byStage[s.value]} onAdd={() => setAddStage(s.value)} />
            ))}
          </div>
        </div>
        <DragOverlay dropAnimation={null}>{active ? <CardView b={active} dragging /> : null}</DragOverlay>
      </DndContext>
      <BusinessForm open={!!addStage} defaultStage={addStage ?? "new_lead"} onClose={() => setAddStage(null)} />
    </>
  );
}

function Column({ stage, label, tone, items, onAdd }: { stage: Stage; label: string; tone: Tone; items: Business[]; onAdd: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const total = items.reduce((s, b) => s + Number(b.estimated_value), 0);
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex w-[264px] shrink-0 flex-col rounded-xl border bg-surface/60 transition-colors",
        isOver ? "border-brand/50 bg-brand/[0.04]" : "border-line",
      )}
    >
      <div className="flex items-center gap-2 px-3 pt-3 pb-2">
        <span className={cn("h-2 w-2 rounded-full", TONE_BAR[tone])} />
        <span className="text-[13px] font-medium">{label}</span>
        <span className="rounded-full bg-white/5 px-1.5 text-[11px] text-muted tabular">{items.length}</span>
        <button type="button" onClick={onAdd} className="ml-auto rounded p-0.5 text-faint hover:bg-white/5 hover:text-fg" aria-label={`Add lead to ${label}`}>
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="px-3 pb-2 text-[11px] text-faint tabular">{money(total)}</div>
      <div className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto px-2 pb-2" style={{ maxHeight: "calc(100vh - 260px)" }}>
        {items.map((b) => <DraggableCard key={b.id} b={b} />)}
        {!items.length && <div className="rounded-lg border border-dashed border-line py-6 text-center text-[11px] text-faint">Drop here</div>}
      </div>
    </div>
  );
}

function DraggableCard({ b }: { b: Business }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: b.id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={cn("touch-none outline-none", isDragging && "opacity-30")}>
      <CardView b={b} />
    </div>
  );
}

function CardView({ b, dragging }: { b: Business; dragging?: boolean }) {
  const router = useRouter();
  const days = differenceInCalendarDays(new Date(), parseISO(b.stage_changed_at));
  const stale = days > 14 && b.stage !== "won" && b.stage !== "lost";
  return (
    <div
      onClick={() => !dragging && router.push(businessHref(b))}
      className={cn(
        "cursor-grab rounded-lg border border-line bg-surface-2 p-3 transition-all hover:border-line-strong active:cursor-grabbing",
        dragging && "rotate-[1.5deg] border-brand/50 shadow-2xl shadow-black/60",
      )}
    >
      <div className="flex items-start gap-2">
        <Avatar name={b.name} className="h-6 w-6 text-[10px]" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-medium text-fg">{b.name}</div>
          <div className="truncate text-[11px] text-muted">{b.contact_name ?? b.category ?? "—"}</div>
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between text-[11px]">
        <span className="font-medium text-fg tabular">{money(b.estimated_value, { compact: true })}</span>
        <span className="flex items-center gap-2 text-faint">
          {!b.website && <span title="No website"><Globe className="h-3 w-3 text-warn" /></span>}
          <span className={cn("flex items-center gap-1", stale && "text-warn")} title="Days in this stage">
            <Clock className="h-3 w-3" />{days}d
          </span>
        </span>
      </div>
    </div>
  );
}
