"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Gauge, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { WebsiteAudit } from "@/lib/audit";
import { fmtDateTime } from "@/lib/format";
import type { Business } from "@/lib/types";
import { cn } from "@/lib/utils";
import { auditBusiness } from "./api";
import { scoreTone, VerdictBadge } from "./verdict-badge";

/** Website audit panel on a lead's profile: scores, checks and sales talking points. */
export function AuditCard({ business }: { business: Business }) {
  const qc = useQueryClient();
  const [running, setRunning] = useState(false);
  const [showChecks, setShowChecks] = useState(false);
  const a = business.website_audit;

  const run = async () => {
    setRunning(true);
    try {
      const audit = await auditBusiness(business);
      await qc.invalidateQueries();
      toast.success(`Audit done: ${audit.overall ?? "–"}/100`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Audit failed");
    } finally {
      setRunning(false);
    }
  };

  if (!business.website) {
    return (
      <Card>
        <CardHeader title="Website audit" />
        <CardBody className="space-y-2 text-[13px] text-muted">
          <p><strong className="text-fg">No website.</strong> This is the easiest pitch: customers who search for them on Google find nothing to click.</p>
          <p className="text-xs text-faint">Add their website in Edit details if they have one, then run an audit.</p>
        </CardBody>
      </Card>
    );
  }

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast.success("Copied");
  };

  return (
    <Card>
      <CardHeader
        title="Website audit"
        description={a ? `Checked ${fmtDateTime(a.audited_at)}` : "Scores their site for speed, mobile and SEO, with points to use on a call."}
        action={
          <Button size="sm" variant={a ? "ghost" : "primary"} onClick={run} loading={running}>
            {a ? <RefreshCw className="h-3 w-3" /> : <Gauge className="h-3 w-3" />} {a ? "Re-run" : "Run audit"}
          </Button>
        }
      />
      <CardBody className="space-y-4">
        {running && <p className="text-xs text-muted">Checking the site with Google PageSpeed. This takes 20 to 60 seconds…</p>}
        {!a && !running && <p className="text-[13px] text-muted">No audit yet.</p>}
        {a && <AuditSummary audit={a} />}
        {a && a.talking_points.length > 0 && (
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-fg">Talking points for your call</span>
              <Button size="sm" variant="ghost" onClick={() => copy(a.talking_points.map((p) => `• ${p}`).join("\n"))}><Copy className="h-3 w-3" /> Copy</Button>
            </div>
            <ul className="grid gap-2 xl:grid-cols-2">
              {a.talking_points.map((p) => (
                <li key={p} className="rounded-md border border-line bg-surface-2/60 px-3 py-2 text-[13px] leading-relaxed text-muted">{p}</li>
              ))}
            </ul>
          </div>
        )}
        {a && a.checks.length > 0 && (
          <div>
            <button type="button" onClick={() => setShowChecks((v) => !v)} className="text-xs font-medium text-muted hover:text-fg">
              {showChecks ? "Hide" : "Show"} all {a.checks.length} checks ({a.checks.filter((c) => !c.pass).length} failed)
            </button>
            {showChecks && (
              <ul className="mt-2 divide-y divide-line/60">
                {[...a.checks].sort((x, y) => Number(x.pass) - Number(y.pass)).map((c) => (
                  <li key={c.id} className="flex gap-2 py-1.5 text-xs">
                    {c.pass ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-revenue" /> : <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-expense" />}
                    <span><span className="font-medium text-fg">{c.label}:</span> <span className="text-muted">{c.detail}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

/** Verdict, overall score and the four headline scores. Used on the profile and in the lead finder. */
export function AuditSummary({ audit: a, compact }: { audit: WebsiteAudit; compact?: boolean }) {
  const tiles: { label: string; value: number | null; text?: string }[] = [
    { label: "Speed (mobile)", value: a.scores.performance },
    { label: "Mobile-friendly", value: a.mobile_friendly === null ? null : a.mobile_friendly ? 100 : 0, text: a.mobile_friendly === null ? "–" : a.mobile_friendly ? "Yes" : "No" },
    { label: "SEO", value: a.scores.seo },
    { label: "Basics", value: a.scores.basics },
  ];
  const facts = [
    a.metrics.lcp_ms ? `Main content shows in ${(a.metrics.lcp_ms / 1000).toFixed(1)} s on a phone` : null,
    a.metrics.page_bytes ? `${(a.metrics.page_bytes / 1_000_000).toFixed(1)} MB page` : null,
    a.copyright_year ? `© ${a.copyright_year}` : null,
    a.generator ? `Built with ${a.generator}` : null,
  ].filter(Boolean);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className={cn("text-3xl font-semibold tracking-tight tabular", scoreTone(a.overall))}>{a.overall ?? "–"}<span className="text-sm text-faint">/100</span></div>
        <VerdictBadge verdict={a.verdict} />
      </div>
      <div className={cn("grid gap-2", compact ? "grid-cols-4" : "grid-cols-2 sm:grid-cols-4")}>
        {tiles.map((t) => (
          <div key={t.label} className="rounded-md border border-line bg-surface-2/60 px-2.5 py-2">
            <div className="text-[11px] text-muted">{t.label}</div>
            <div className={cn("text-base font-semibold tabular", scoreTone(t.value))}>{t.text ?? t.value ?? "–"}</div>
          </div>
        ))}
      </div>
      {facts.length > 0 && <p className="text-xs text-muted">{facts.join(" · ")}</p>}
      {a.pagespeed_note && <p className="text-xs text-warn">Speed and SEO scores missing: {a.pagespeed_note}</p>}
      {a.fetch_note && a.verdict !== "unreachable" && <p className="text-xs text-faint">Page checks skipped: {a.fetch_note}</p>}
      {a.verdict === "unreachable" && a.fetch_note && <p className="text-xs text-expense">{a.fetch_note}</p>}
    </div>
  );
}
