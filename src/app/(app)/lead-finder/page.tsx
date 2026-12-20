"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Gauge, Globe, Plus, Radar, Search, Star } from "lucide-react";
import { toast } from "sonner";
import { AuditSummary } from "@/components/audit/audit-card";
import { fetchAudit, postApi } from "@/components/audit/api";
import { VerdictBadge } from "@/components/audit/verdict-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { EmptyState, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { Modal } from "@/components/ui/modal";
import { DataTable, type Column } from "@/components/ui/table";
import { auditColumns, type WebsiteAudit } from "@/lib/audit";
import { BUSINESS_CATEGORIES } from "@/lib/constants";
import { useTable, withToast } from "@/lib/db";
import {
  buildDuplicateIndex, cityFromAddress, hostOf, websiteKind, WEBSITE_KIND_LABEL, type LeadSearchResponse, type PlaceResult,
} from "@/lib/lead-finder";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type Row = PlaceResult & { id: string };
type AuditState = { status: "running" } | { status: "done"; audit: WebsiteAudit } | { status: "error"; error: string };
type Filter = "best" | "all";

interface SavedSearch {
  what: string;
  where: string;
  query: string;
  results: PlaceResult[];
  next: string | null;
}

const STORAGE_KEY = "agencyos.leadFinder";
const AUDIT_CONCURRENCY = 2;

function loadSaved(): SavedSearch | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

export default function LeadFinderPage() {
  const [configured, setConfigured] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    fetch("/api/lead-finder").then((r) => r.json()).then((d) => setConfigured(!!d.configured)).catch(() => setConfigured(false));
  }, []);

  return (
    <>
      <PageHeader
        title="Lead Finder"
        description="Search Google Maps for local businesses, spot the ones with no website or a weak one, and add them as leads."
        actions={<Link href="/leads"><Button>Go to leads</Button></Link>}
      />
      {configured === undefined ? <LoadingBlock /> : configured ? <Finder /> : <SetupNeeded />}
    </>
  );
}

function SetupNeeded() {
  return (
    <Card className="max-w-2xl">
      <CardHeader title={<span className="flex items-center gap-2">Google Places API key needed <Badge tone="amber">Needs credentials</Badge></span>} />
      <CardBody className="space-y-3 text-[13px] text-muted">
        <p>The lead finder searches Google Maps through Google&apos;s Places API. It needs your own Google Cloud API key. Google gives a free monthly allowance (about 1,000 searches of up to 20 businesses each at the time of writing) but asks for a billing account.</p>
        <p>Follow <strong className="text-fg">README → Lead finder and website audits</strong>, add <code className="text-fg">GOOGLE_API_KEY=…</code> to <code className="text-fg">.env.local</code>, then restart the app.</p>
        <p>Website audits already work without a key: open any lead that has a website and click <strong className="text-fg">Run audit</strong>.</p>
      </CardBody>
    </Card>
  );
}

function Finder() {
  const qc = useQueryClient();
  const { data: businesses = [] } = useTable("businesses");
  const saved = useMemo(loadSaved, []);
  const [what, setWhat] = useState(saved?.what ?? "");
  const [where, setWhere] = useState(saved?.where ?? "");
  const [query, setQuery] = useState(saved?.query ?? "");
  const [results, setResults] = useState<PlaceResult[]>(saved?.results ?? []);
  const [next, setNext] = useState<string | null>(saved?.next ?? null);
  const [searching, setSearching] = useState<"new" | "more" | null>(null);
  const [usage, setUsage] = useState<{ used: number; limit: number } | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [filter, setFilter] = useState<Filter>("best");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [audits, setAudits] = useState<Record<string, AuditState>>({});
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<Row | null>(null);

  // Usage this month and recent searches.
  const loadUsage = useCallback(async () => {
    const sb = supabase();
    const d = new Date();
    const monthStart = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
    const [{ count }, { data: s }, { data: hist }] = await Promise.all([
      sb.from("lead_searches").select("id", { count: "exact", head: true }).gte("created_at", monthStart),
      sb.from("settings").select("places_monthly_limit").maybeSingle(),
      sb.from("lead_searches").select("query").order("created_at", { ascending: false }).limit(40),
    ]);
    setUsage({ used: count ?? 0, limit: s?.places_monthly_limit ?? 1000 });
    setRecent([...new Set((hist ?? []).map((h: { query: string }) => h.query))].slice(0, 6));
  }, []);
  useEffect(() => {
    loadUsage().catch(() => undefined);
  }, [loadUsage]);

  useEffect(() => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ what, where, query, results, next } satisfies SavedSearch));
  }, [what, where, query, results, next]);

  const existing = useMemo(() => buildDuplicateIndex(businesses), [businesses]);
  const rows: Row[] = useMemo(() => results.map((r) => ({ ...r, id: r.place_id })), [results]);

  const isGoodLead = useCallback(
    (r: Row) => {
      if (websiteKind(r.website) !== "own") return true;
      const a = audits[r.place_id];
      return a?.status === "done" ? a.audit.verdict !== "good" : true;
    },
    [audits],
  );
  const visible = useMemo(
    () => rows.filter((r) => filter === "all" || (isGoodLead(r) && !existing(r))),
    [rows, filter, isGoodLead, existing],
  );

  const runSearch = async (q: string, pageToken?: string) => {
    if (q.trim().length < 3) return toast.error("Type a business type and a place, like \"plumbers\" in \"Dallas, TX\".");
    setSearching(pageToken ? "more" : "new");
    try {
      const res = await postApi<LeadSearchResponse>("/api/lead-finder", { query: q, pageToken });
      setUsage({ used: res.used, limit: res.limit });
      setNext(res.next_page_token);
      setQuery(q);
      if (pageToken) {
        setResults((prev) => [...prev, ...res.results.filter((r) => !prev.some((p) => p.place_id === r.place_id))]);
      } else {
        setResults(res.results);
        setSelected(new Set());
        setAudits({});
      }
      if (!res.results.length && !pageToken) toast("Google found no businesses for that search. Try a broader type or a bigger area.");
      loadUsage().catch(() => undefined);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Search failed");
    } finally {
      setSearching(null);
    }
  };

  const search = (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = [what.trim(), where.trim()].filter(Boolean).join(" in ");
    runSearch(q);
  };

  const auditMany = async (targets: Row[]) => {
    const todo = targets.filter((r) => websiteKind(r.website) === "own" && audits[r.place_id]?.status !== "running");
    if (!todo.length) return toast("None of those have their own website to audit.");
    setAudits((prev) => ({ ...prev, ...Object.fromEntries(todo.map((r) => [r.place_id, { status: "running" } as AuditState])) }));
    let i = 0;
    const worker = async () => {
      while (i < todo.length) {
        const r = todo[i++];
        try {
          const audit = await fetchAudit(r.website!, { category: categoryFor(what, r), city: cityFromAddress(r.address) });
          setAudits((prev) => ({ ...prev, [r.place_id]: { status: "done", audit } }));
        } catch (e) {
          setAudits((prev) => ({ ...prev, [r.place_id]: { status: "error", error: e instanceof Error ? e.message : "Audit failed" } }));
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(AUDIT_CONCURRENCY, todo.length) }, worker));
  };

  const addSelected = async () => {
    const picked = rows.filter((r) => selected.has(r.place_id) && !existing(r));
    if (!picked.length) return;
    setAdding(true);
    const ok = await withToast(async () => {
      const values = picked.map((r) => leadFromPlace(r, what, query, audits[r.place_id]));
      const { error } = await supabase().from("businesses").insert(values);
      if (error) {
        if (/google_place_id|website_audit/.test(error.message)) throw new Error("The database is missing the lead finder update. Run the newest file in supabase/migrations (see README).");
        if (/duplicate key/.test(error.message)) throw new Error("One of these businesses is already in your leads. Refresh and try again.");
        throw new Error(error.message);
      }
      await qc.invalidateQueries();
    }, `Added ${picked.length} lead${picked.length === 1 ? "" : "s"}`);
    if (ok) setSelected(new Set());
    setAdding(false);
  };

  const selectable = visible.filter((r) => !existing(r));
  const allSelected = selectable.length > 0 && selectable.every((r) => selected.has(r.place_id));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const s = new Set(prev);
      if (s.has(id)) s.delete(id);
      else s.add(id);
      return s;
    });
  const selectedRows = rows.filter((r) => selected.has(r.place_id));
  const auditingCount = Object.values(audits).filter((a) => a.status === "running").length;
  const counts = {
    none: rows.filter((r) => websiteKind(r.website) === "none").length,
    weak: rows.filter((r) => ["social", "builder"].includes(websiteKind(r.website))).length,
    own: rows.filter((r) => websiteKind(r.website) === "own").length,
  };

  const columns: Column<Row>[] = [
    {
      key: "pick",
      header: (
        <input
          type="checkbox"
          aria-label="Select all"
          checked={allSelected}
          disabled={!selectable.length}
          onChange={() => setSelected(allSelected ? new Set() : new Set(selectable.map((r) => r.place_id)))}
          className="accent-[var(--color-brand)]"
        />
      ),
      className: "w-8",
      cell: (r) => (
        <input
          type="checkbox"
          aria-label={`Select ${r.name}`}
          checked={selected.has(r.place_id)}
          disabled={!!existing(r)}
          onClick={(e) => e.stopPropagation()}
          onChange={() => toggle(r.place_id)}
          className="accent-[var(--color-brand)]"
        />
      ),
    },
    {
      key: "name",
      header: "Business",
      sortValue: (r) => r.name.toLowerCase(),
      cell: (r) => (
        <div className="min-w-0 max-w-72">
          <div className="flex flex-wrap items-center gap-2 font-medium text-fg">
            {r.name}
            {r.temporarily_closed && <Badge tone="gray" dot={false}>Temporarily closed</Badge>}
          </div>
          <div className="truncate text-xs text-muted">{[r.category_label, r.address].filter(Boolean).join(" · ")}</div>
        </div>
      ),
    },
    { key: "phone", header: "Phone", cell: (r) => <span className="whitespace-nowrap text-muted">{r.phone ?? "—"}</span> },
    {
      key: "rating",
      header: "Google rating",
      sortValue: (r) => r.review_count ?? 0,
      cell: (r) =>
        r.rating != null ? (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-muted">
            <Star className="h-3 w-3 fill-warn text-warn" /> {r.rating} <span className="text-faint">({r.review_count ?? 0})</span>
          </span>
        ) : <span className="text-faint">No reviews</span>,
    },
    {
      key: "website",
      header: "Website",
      sortValue: (r) => {
        const kind = websiteKind(r.website);
        if (kind !== "own") return kind === "none" ? -2 : -1;
        const a = audits[r.place_id];
        return a?.status === "done" ? a.audit.overall ?? 0 : 101;
      },
      cell: (r) => <WebsiteCell r={r} state={audits[r.place_id]} onAudit={() => auditMany([r])} onView={() => setViewing(r)} />,
    },
    {
      key: "status",
      header: "",
      cell: (r) => {
        const id = existing(r);
        return id ? (
          <Link href={`/leads/${id}`} onClick={(e) => e.stopPropagation()} className="whitespace-nowrap text-xs text-[#a2a9ff] hover:underline">Already a lead</Link>
        ) : r.maps_url ? (
          <a href={r.maps_url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 whitespace-nowrap text-xs text-muted hover:text-fg">
            Maps <ExternalLink className="h-3 w-3" />
          </a>
        ) : null;
      },
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardBody>
          <form onSubmit={search} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <Field label="Type of business">
              <Input value={what} onChange={(e) => setWhat(e.target.value)} placeholder="Plumbers, hair salons, dentists…" list="lead-finder-types" />
            </Field>
            <Field label="Where">
              <Input value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Dallas, TX" />
            </Field>
            <Button type="submit" variant="primary" loading={searching === "new"} disabled={!!searching}>
              <Search className="h-3.5 w-3.5" /> Search Google Maps
            </Button>
            <datalist id="lead-finder-types">
              {BUSINESS_CATEGORIES.filter((c) => c !== "Other").map((c) => <option key={c} value={c} />)}
            </datalist>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
            {usage && (
              <span className={cn(usage.used >= usage.limit * 0.9 && "text-warn")}>
                {usage.used.toLocaleString()} of {usage.limit.toLocaleString()} searches used this month · each search or &quot;Load more&quot; uses 1
              </span>
            )}
            {recent.length > 0 && <span className="text-faint">· Recent:</span>}
            {recent.map((q) => (
              <button key={q} type="button" disabled={!!searching} onClick={() => runSearch(q)} className="rounded-full border border-line px-2 py-0.5 text-[11px] text-muted hover:border-line-strong hover:text-fg">
                {q}
              </button>
            ))}
          </div>
        </CardBody>
      </Card>

      {results.length > 0 ? (
        <Card>
          <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
            <div className="mr-1 text-xs text-muted">
              <span className="font-medium text-fg">{results.length}</span> found for &quot;{query}&quot; ·{" "}
              <span className="text-warn">{counts.none} no website</span> · {counts.weak} social/builder only · {counts.own} with a site
            </div>
            <div className="flex rounded-md border border-line-strong bg-surface-2 p-0.5">
              {([["best", "Best leads"], ["all", "All results"]] as [Filter, string][]).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setFilter(v)}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${filter === v ? "bg-white/10 text-fg" : "text-muted hover:text-fg"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              <Button
                onClick={() => auditMany((selectedRows.length ? selectedRows : visible).filter((r) => !existing(r)))}
                disabled={auditingCount > 0}
                loading={auditingCount > 0}
              >
                <Gauge className="h-3.5 w-3.5" /> {auditingCount > 0 ? `Auditing ${auditingCount}…` : selectedRows.length ? "Audit selected sites" : "Audit shown sites"}
              </Button>
              <Button variant="primary" onClick={addSelected} loading={adding} disabled={!selectedRows.length}>
                <Plus className="h-3.5 w-3.5" /> Add {selectedRows.length || ""} as lead{selectedRows.length === 1 ? "" : "s"}
              </Button>
            </div>
          </div>
          {filter === "best" && (
            <p className="border-b border-line px-4 py-2 text-xs text-faint">
              Showing businesses with no website, only a social page or free builder site, or a site that hasn&apos;t passed an audit, and hiding ones already in your leads. Audit the remaining sites to sort out the outdated ones.
            </p>
          )}
          <DataTable
            rows={visible}
            columns={columns}
            pageSize={60}
            onRowClick={(r) => !existing(r) && toggle(r.place_id)}
            rowClassName={(r) => (selected.has(r.place_id) ? "bg-brand/[0.06]" : existing(r) ? "opacity-60" : undefined)}
            empty={<EmptyState icon={Radar} title="No strong leads in these results" description="Every business here has a site that passed its audit or is already a lead. Switch to All results, load more, or try another area." />}
          />
          {next && (
            <div className="border-t border-line p-3 text-center">
              <Button size="sm" onClick={() => runSearch(query, next)} loading={searching === "more"} disabled={!!searching}>
                Load 20 more (uses 1 search)
              </Button>
            </div>
          )}
        </Card>
      ) : (
        !searching && (
          <Card>
            <EmptyState
              icon={Radar}
              title="Search for businesses to contact"
              description="Try a trade and a town, like “roofers” in “Tampa, FL”. Businesses without a website are your best leads; for the rest, run an audit to find outdated sites."
            />
          </Card>
        )
      )}
      {searching === "new" && <LoadingBlock label="Searching Google Maps…" />}

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing ? `Website audit: ${viewing.name}` : ""}>
        {viewing && audits[viewing.place_id]?.status === "done" && (
          <AuditDetails audit={(audits[viewing.place_id] as { audit: WebsiteAudit }).audit} />
        )}
      </Modal>
    </div>
  );
}

function WebsiteCell({ r, state, onAudit, onView }: { r: Row; state?: AuditState; onAudit: () => void; onView: () => void }) {
  const kind = websiteKind(r.website);
  if (kind !== "own") {
    return (
      <div className="flex flex-col items-start gap-1">
        <Badge tone="amber" dot={false}>{WEBSITE_KIND_LABEL[kind]}</Badge>
        {r.website && <span className="text-[11px] text-faint">{hostOf(r.website)}</span>}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1" onClick={(e) => e.stopPropagation()}>
      <a href={r.website!} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-muted hover:text-fg">
        <Globe className="h-3 w-3" /> {hostOf(r.website)?.slice(0, 26)}
      </a>
      {!state && <button type="button" onClick={onAudit} className="text-[11px] font-medium text-[#a2a9ff] hover:underline">Audit site</button>}
      {state?.status === "running" && <span className="text-[11px] text-muted">Auditing… (up to a minute)</span>}
      {state?.status === "error" && (
        <span className="text-[11px] text-expense" title={state.error}>
          Audit failed · <button type="button" onClick={onAudit} className="underline">retry</button>
        </span>
      )}
      {state?.status === "done" && (
        <button type="button" onClick={onView} className="text-left">
          <VerdictBadge verdict={state.audit.verdict} score={state.audit.overall} />
        </button>
      )}
    </div>
  );
}

function AuditDetails({ audit }: { audit: WebsiteAudit }) {
  return (
    <div className="space-y-4">
      <AuditSummary audit={audit} />
      {audit.talking_points.length > 0 && (
        <div>
          <div className="mb-2 text-xs font-medium text-fg">Talking points</div>
          <ul className="space-y-2">
            {audit.talking_points.map((p) => (
              <li key={p} className="rounded-md border border-line bg-surface-2/60 px-3 py-2 text-[13px] leading-relaxed text-muted">{p}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-xs text-faint">The audit is saved on the lead when you add this business.</p>
    </div>
  );
}

/** Uses the typed business type when it is one of the app's categories, else Google's category. */
function categoryFor(what: string, r: PlaceResult) {
  const typed = BUSINESS_CATEGORIES.find((c) => c.toLowerCase() === what.trim().toLowerCase() || `${c.toLowerCase()}s` === what.trim().toLowerCase());
  return typed ?? r.category_label ?? (what.trim() || null);
}

/** Turns a Google listing into a new lead row (plus its audit, if one was run). */
function leadFromPlace(r: PlaceResult, what: string, query: string, state?: AuditState) {
  const kind = websiteKind(r.website);
  const host = hostOf(r.website) ?? "";
  const social = kind === "social" ? r.website : null;
  const notes = [
    `Found with Lead Finder ("${query}").`,
    kind === "none" ? "No website listed on Google." : kind === "social" ? "Only a social/listing page on Google, no own website." : kind === "builder" ? "Uses a free website-builder address." : null,
    r.rating != null ? `Google rating ${r.rating} from ${r.review_count ?? 0} reviews.` : "No Google reviews yet.",
  ].filter(Boolean).join(" ");
  return {
    name: r.name,
    category: categoryFor(what, r),
    phone: r.phone,
    address: r.address,
    city: cityFromAddress(r.address),
    website: kind === "own" || kind === "builder" ? r.website : null,
    facebook: social && /facebook\.com|fb\.(com|me)$/.test(host) ? social : null,
    instagram: social && /instagram\.com$/.test(host) ? social : null,
    other_social: social && !/facebook\.com|fb\.(com|me)$|instagram\.com$/.test(host) ? social : null,
    lead_source: "Google Maps",
    stage: "new_lead",
    notes,
    google_place_id: r.place_id,
    google_maps_url: r.maps_url,
    google_rating: r.rating,
    google_review_count: r.review_count,
    ...(state?.status === "done" ? auditColumns(state.audit) : {}),
  };
}
