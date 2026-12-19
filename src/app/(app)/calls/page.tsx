"use client";

import { Suspense, useMemo, useState } from "react";
import { Download, Pencil, Phone, PhoneCall, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { OptionBadge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/table";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { SearchInput, matches } from "@/components/ui/search";
import { RowMenu } from "@/components/ui/menu";
import { useConfirm } from "@/components/ui/confirm";
import { CallForm } from "@/components/calls/call-form";
import { BusinessLink } from "@/components/common/business-link";
import { useBusinessMap } from "@/components/common/business-select";
import { useNewParam } from "@/components/common/use-new-param";
import { CALL_OUTCOMES, labelOf } from "@/lib/constants";
import { useDb, useTable, withToast } from "@/lib/db";
import { fmtDate, fmtDateTime, pct, todayISO } from "@/lib/format";
import { inRange, monthRange } from "@/lib/metrics";
import { downloadCsv } from "@/lib/csv";
import type { Call } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function CallsPage() {
  return <Suspense><Calls /></Suspense>;
}

function Calls() {
  const { data = [], isLoading, error } = useTable("calls");
  const businesses = useBusinessMap();
  const db = useDb();
  const confirm = useConfirm();
  const [query, setQuery] = useState("");
  const [outcome, setOutcome] = useState("");
  const [period, setPeriod] = useState("all");
  const [editing, setEditing] = useState<Call | null | undefined>(undefined);
  useNewParam(() => setEditing(null));

  const today = todayISO();
  const rows = useMemo(() => {
    const range = period === "month" ? monthRange(0) : period === "last" ? monthRange(1) : undefined;
    return data.filter((c) => {
      if (outcome && c.outcome !== outcome) return false;
      if (period === "followups" && !(c.follow_up_date && c.follow_up_date >= today)) return false;
      if (range && !inRange(c.called_at, range)) return false;
      const b = businesses.get(c.business_id);
      return matches(query, b?.name, b?.contact_name, c.notes, c.phone);
    });
  }, [data, outcome, period, query, businesses, today]);

  const month = data.filter((c) => inRange(c.called_at, monthRange(0)));
  const connected = month.filter((c) => !["no_answer", "voicemail"].includes(c.outcome)).length;
  const positive = month.filter((c) => ["interested", "deal_closed"].includes(c.outcome)).length;
  const totalMinutes = month.reduce((s, c) => s + c.duration_minutes, 0);

  const remove = async (c: Call) => {
    if (await confirm({ title: "Delete call log?", message: "This call record will be permanently deleted." })) await withToast(() => db.remove("calls", c.id), "Call deleted");
  };

  const columns: Column<Call>[] = [
    { key: "date", header: "Date & time", sortValue: (c) => c.called_at, cell: (c) => <span className="whitespace-nowrap text-muted">{fmtDateTime(c.called_at)}</span> },
    { key: "business", header: "Business", sortValue: (c) => businesses.get(c.business_id)?.name, cell: (c) => <div><BusinessLink business={businesses.get(c.business_id)} /><div className="text-xs text-muted">{c.phone ?? ""}</div></div> },
    { key: "outcome", header: "Outcome", sortValue: (c) => c.outcome, cell: (c) => <OptionBadge options={CALL_OUTCOMES} value={c.outcome} /> },
    { key: "duration", header: "Duration", align: "right", sortValue: (c) => c.duration_minutes, cell: (c) => <span className="text-muted">{c.duration_minutes} min</span> },
    { key: "notes", header: "Notes", cell: (c) => <span className="line-clamp-2 max-w-md text-xs text-muted">{c.notes ?? "—"}</span> },
    {
      key: "follow",
      header: "Follow-up",
      sortValue: (c) => c.follow_up_date,
      cell: (c) =>
        c.follow_up_date ? (
          <span className={cn("whitespace-nowrap text-xs", c.follow_up_date < today ? "text-expense" : c.follow_up_date === today ? "text-warn" : "text-muted")}>{fmtDate(c.follow_up_date)}</span>
        ) : <span className="text-faint">—</span>,
    },
    {
      key: "actions", header: "", className: "w-10",
      cell: (c) => <RowMenu items={[{ label: "Edit", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => setEditing(c) }, { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: () => remove(c) }]} />,
    },
  ];

  return (
    <>
      <PageHeader
        title="Call Logs"
        description="Every call you make, linked to the business it was with."
        actions={
          <>
            <Button disabled={!rows.length} onClick={() => downloadCsv("calls.csv", rows.map((c) => ({ Date: fmtDateTime(c.called_at), Business: businesses.get(c.business_id)?.name, Phone: c.phone, Outcome: labelOf(CALL_OUTCOMES, c.outcome), Minutes: c.duration_minutes, Notes: c.notes, "Follow-up": c.follow_up_date })))}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button variant="primary" onClick={() => setEditing(null)}><Plus className="h-3.5 w-3.5" /> Log call</Button>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Calls this month" value={month.length} icon={Phone} />
        <StatCard label="Connect rate" value={pct(month.length ? (connected / month.length) * 100 : 0)} sub="Reached a person" icon={PhoneCall} tone="active" />
        <StatCard label="Positive outcomes" value={positive} sub="Interested or closed" tone="revenue" />
        <StatCard label="Talk time" value={`${totalMinutes} min`} sub="This month" />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <SearchInput value={query} onChange={setQuery} placeholder="Search business, notes…" />
          <Select value={outcome} onChange={(e) => setOutcome(e.target.value)} className="w-44">
            <option value="">All outcomes</option>
            {CALL_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
          <Select value={period} onChange={(e) => setPeriod(e.target.value)} className="w-44">
            <option value="all">All time</option>
            <option value="month">This month</option>
            <option value="last">Last month</option>
            <option value="followups">Upcoming follow-ups</option>
          </Select>
        </div>
        {isLoading ? <LoadingBlock /> : error ? <div className="p-4"><ErrorBlock error={error} /></div> : (
          <DataTable
            rows={rows}
            columns={columns}
            defaultSort={{ key: "date", dir: "desc" }}
            onRowClick={setEditing}
            empty={<EmptyState icon={Phone} title={data.length ? "No calls match" : "No calls logged yet"} action={!data.length && <Button variant="primary" onClick={() => setEditing(null)}>Log your first call</Button>} />}
          />
        )}
      </Card>
      <CallForm open={editing !== undefined} call={editing} onClose={() => setEditing(undefined)} />
    </>
  );
}
