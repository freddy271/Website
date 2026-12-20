"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Download, Gauge, Globe, Pencil, Phone, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { auditBusiness } from "@/components/audit/api";
import { VerdictBadge } from "@/components/audit/verdict-badge";
import { VERDICTS } from "@/lib/audit";
import { websiteKind, WEBSITE_KIND_LABEL } from "@/lib/lead-finder";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/table";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Avatar } from "@/components/ui/misc";
import { SearchInput, matches } from "@/components/ui/search";
import { RowMenu } from "@/components/ui/menu";
import { useConfirm } from "@/components/ui/confirm";
import { BusinessForm } from "@/components/business/business-form";
import { CallForm } from "@/components/calls/call-form";
import { businessHref } from "@/components/common/business-link";
import { useNewParam } from "@/components/common/use-new-param";
import { BUSINESS_CATEGORIES, LEAD_SOURCES, STAGES } from "@/lib/constants";
import { useDb, useTable, withToast } from "@/lib/db";
import { fmtDate, money } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";
import type { Business, Stage } from "@/lib/types";

type View = "open" | "all" | "won" | "lost";

export default function LeadsPage() {
  return (
    <Suspense>
      <Leads />
    </Suspense>
  );
}

function Leads() {
  const router = useRouter();
  const db = useDb();
  const confirm = useConfirm();
  const { data = [], isLoading, error } = useTable("businesses");
  const [query, setQuery] = useState("");
  const [view, setView] = useState<View>("open");
  const [stage, setStage] = useState("");
  const [category, setCategory] = useState("");
  const [source, setSource] = useState("");
  const [site, setSite] = useState("");
  const qc = useQueryClient();
  const [auditing, setAuditing] = useState<string | null>(null);
  const [editing, setEditing] = useState<Business | null | undefined>(undefined);
  const [callFor, setCallFor] = useState<string | null>(null);

  useNewParam(() => setEditing(null));

  const rows = useMemo(
    () =>
      data.filter((b) => {
        if (view === "open" && (b.stage === "won" || b.stage === "lost")) return false;
        if (view === "won" && b.stage !== "won") return false;
        if (view === "lost" && b.stage !== "lost") return false;
        if (stage && b.stage !== stage) return false;
        if (category && b.category !== category) return false;
        if (source && b.lead_source !== source) return false;
        if (site === "none" && websiteKind(b.website) === "own") return false;
        if (site === "not_audited" && (websiteKind(b.website) !== "own" || b.website_verdict)) return false;
        if (site && !["none", "not_audited"].includes(site) && b.website_verdict !== site) return false;
        return matches(query, b.name, b.contact_name, b.email, b.phone, b.city, b.category, b.notes);
      }),
    [data, view, stage, category, source, site, query],
  );

  const pipelineValue = rows.filter((b) => b.stage !== "lost").reduce((s, b) => s + Number(b.estimated_value), 0);

  const remove = async (b: Business) => {
    if (
      await confirm({
        title: `Delete ${b.name}?`,
        message: "This permanently deletes the business and all of its calls, emails, tasks, projects, invoices and recorded payments. This cannot be undone.",
      })
    )
      await withToast(() => db.remove("businesses", b.id), "Lead deleted");
  };

  const runAudit = async (b: Business) => {
    setAuditing(b.id);
    try {
      const a = await auditBusiness(b);
      await qc.invalidateQueries();
      toast.success(`${b.name}: ${a.overall ?? "–"}/100`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Audit failed");
    } finally {
      setAuditing(null);
    }
  };

  const setStageFor = (b: Business, s: Stage) => withToast(() => db.update("businesses", b.id, { stage: s }), `Moved to ${STAGES.find((x) => x.value === s)?.label}`);

  const columns: Column<Business>[] = [
    {
      key: "name",
      header: "Business",
      sortValue: (b) => b.name.toLowerCase(),
      cell: (b) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={b.name} />
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-medium text-fg">
              {b.name}
              {b.client_status && <Badge tone="green" dot={false}>Client</Badge>}
            </div>
            <div className="truncate text-xs text-muted">{[b.category, b.city].filter(Boolean).join(" · ") || "—"}</div>
          </div>
        </div>
      ),
    },
    {
      key: "contact",
      header: "Contact",
      sortValue: (b) => b.contact_name?.toLowerCase(),
      cell: (b) => (
        <div className="min-w-0">
          <div className="text-fg">{b.contact_name ?? "—"}</div>
          <div className="text-xs text-muted">{b.phone ?? b.email ?? ""}</div>
        </div>
      ),
    },
    {
      key: "website",
      header: "Website",
      sortValue: (b) => (b.website ? b.website_audit?.overall ?? 101 : -1),
      cell: (b) => {
        const kind = websiteKind(b.website);
        return (
          <div className="flex flex-col items-start gap-1">
            {b.website ? (
              <a href={b.website} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
                <Globe className="h-3 w-3" /> {b.website.replace(/^https?:\/\//, "").slice(0, 24)}
              </a>
            ) : null}
            {kind !== "own" ? (
              <Badge tone="amber" dot={false}>{WEBSITE_KIND_LABEL[kind]}</Badge>
            ) : (
              <VerdictBadge verdict={b.website_verdict} score={b.website_audit?.overall} />
            )}
          </div>
        );
      },
    },
    {
      key: "stage",
      header: "Stage",
      sortValue: (b) => STAGES.findIndex((s) => s.value === b.stage),
      cell: (b) => (
        <div onClick={(e) => e.stopPropagation()} className="w-40">
          <Select value={b.stage} onChange={(e) => setStageFor(b, e.target.value as Stage)} className="[&_select]:h-7 [&_select]:text-xs">
            {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </div>
      ),
    },
    { key: "source", header: "Source", sortValue: (b) => b.lead_source, cell: (b) => <span className="text-muted">{b.lead_source ?? "—"}</span> },
    { key: "value", header: "Est. value", align: "right", sortValue: (b) => Number(b.estimated_value), cell: (b) => <span className="text-fg">{money(b.estimated_value)}</span> },
    { key: "added", header: "Added", sortValue: (b) => b.created_at, cell: (b) => <span className="text-muted">{fmtDate(b.created_at)}</span> },
    {
      key: "actions",
      header: "",
      className: "w-10",
      cell: (b) => (
        <RowMenu
          items={[
            { label: "Log call", icon: <Phone className="h-3.5 w-3.5" />, onClick: () => setCallFor(b.id) },
            !!b.website && { label: auditing === b.id ? "Auditing…" : b.website_audit ? "Re-run website audit" : "Audit website", icon: <Gauge className="h-3.5 w-3.5" />, disabled: !!auditing, onClick: () => runAudit(b) },
            { label: "Edit", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => setEditing(b) },
            { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: () => remove(b) },
          ]}
        />
      ),
    },
  ];

  const exportCsv = () =>
    downloadCsv(
      "leads.csv",
      rows.map((b) => ({
        Business: b.name, Category: b.category, Contact: b.contact_name, Phone: b.phone, Email: b.email, Address: b.address, City: b.city,
        Website: b.website, "Website verdict": VERDICTS.find((v) => v.value === b.website_verdict)?.label, "Website score": b.website_audit?.overall, Stage: STAGES.find((s) => s.value === b.stage)?.label, Source: b.lead_source, "Estimated value": b.estimated_value,
        Added: fmtDate(b.created_at, "yyyy-MM-dd"), Notes: b.notes,
      })),
    );

  const views: { value: View; label: string; count: number }[] = [
    { value: "open", label: "Open", count: data.filter((b) => b.stage !== "won" && b.stage !== "lost").length },
    { value: "won", label: "Won", count: data.filter((b) => b.stage === "won").length },
    { value: "lost", label: "Lost", count: data.filter((b) => b.stage === "lost").length },
    { value: "all", label: "All", count: data.length },
  ];

  return (
    <>
      <PageHeader
        title="Leads"
        description={`${rows.length} businesses · ${money(pipelineValue)} potential value`}
        actions={
          <>
            <Button onClick={exportCsv} disabled={!rows.length}><Download className="h-3.5 w-3.5" /> Export CSV</Button>
            <Link href="/lead-finder"><Button><Search className="h-3.5 w-3.5" /> Find leads</Button></Link>
            <Button variant="primary" onClick={() => setEditing(null)}><Plus className="h-3.5 w-3.5" /> Add lead</Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="flex rounded-md border border-line-strong bg-surface-2 p-0.5">
            {views.map((v) => (
              <button
                key={v.value}
                type="button"
                onClick={() => setView(v.value)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${view === v.value ? "bg-white/10 text-fg" : "text-muted hover:text-fg"}`}
              >
                {v.label} <span className="ml-1 text-faint tabular">{v.count}</span>
              </button>
            ))}
          </div>
          <SearchInput value={query} onChange={setQuery} placeholder="Search name, contact, city…" />
          <Select value={stage} onChange={(e) => setStage(e.target.value)} className="w-40">
            <option value="">All stages</option>
            {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-40">
            <option value="">All categories</option>
            {BUSINESS_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Select value={source} onChange={(e) => setSource(e.target.value)} className="w-40">
            <option value="">All sources</option>
            {LEAD_SOURCES.map((c) => <option key={c}>{c}</option>)}
          </Select>
          <Select value={site} onChange={(e) => setSite(e.target.value)} className="w-44">
            <option value="">Any website</option>
            <option value="none">No real website</option>
            {VERDICTS.map((v) => <option key={v.value} value={v.value}>{v.label}</option>)}
            <option value="not_audited">Not audited yet</option>
          </Select>
          {(stage || category || source || site || query) && (
            <Button variant="ghost" size="sm" onClick={() => { setStage(""); setCategory(""); setSource(""); setSite(""); setQuery(""); }}>Clear filters</Button>
          )}
        </div>
        {isLoading ? (
          <LoadingBlock />
        ) : error ? (
          <div className="p-4"><ErrorBlock error={error} /></div>
        ) : (
          <DataTable
            rows={rows}
            columns={columns}
            defaultSort={{ key: "added", dir: "desc" }}
            onRowClick={(b) => router.push(businessHref(b))}
            empty={
              <EmptyState
                icon={Building2}
                title={data.length ? "No leads match these filters" : "No leads yet"}
                description={data.length ? "Try clearing the filters or search." : "Add the first business you want to contact."}
                action={!data.length && <Button variant="primary" onClick={() => setEditing(null)}><Plus className="h-3.5 w-3.5" /> Add lead</Button>}
              />
            }
          />
        )}
      </Card>

      <BusinessForm open={editing !== undefined} business={editing} onClose={() => setEditing(undefined)} />
      <CallForm open={!!callFor} businessId={callFor ?? undefined} onClose={() => setCallFor(null)} />
    </>
  );
}
