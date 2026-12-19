"use client";

import { useState } from "react";
import { format, subMonths } from "date-fns";
import { Clock, DollarSign, Mail, Phone, Repeat, Sparkles, Target, ThumbsUp, Trophy, Send, Users, Percent } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { LoadingBlock, PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { CountBars, DonutChart, ProfitChart, RankedBars, RevenueExpenseChart } from "@/components/charts";
import { SERIES } from "@/lib/chart-colors";
import { CALL_OUTCOMES, STAGES } from "@/lib/constants";
import { useTable } from "@/lib/db";
import { money, pct } from "@/lib/format";
import { inRange, monthlySeries, mrr, salesStats } from "@/lib/metrics";
import { PERIODS, periodRange, type PeriodKey } from "@/lib/periods";
import type { Stage } from "@/lib/types";

const ORDER: Stage[] = STAGES.map((s) => s.value).filter((s) => s !== "lost");

export default function AnalyticsPage() {
  const { data: businesses = [], isLoading } = useTable("businesses");
  const { data: history = [] } = useTable("stage_history");
  const { data: calls = [] } = useTable("calls");
  const { data: emails = [] } = useTable("emails");
  const { data: income = [] } = useTable("income");
  const { data: expenses = [] } = useTable("expenses");
  const { data: services = [] } = useTable("client_services");
  const [period, setPeriod] = useState<PeriodKey>("all");
  const range = periodRange(period);

  const stats = salesStats(businesses, calls, emails, range);

  /** Businesses that reached a stage (or any later stage) during the period, based on stage history. */
  const reached = (stage: Stage) => {
    const idx = ORDER.indexOf(stage);
    const ids = new Set(
      history.filter((h) => ORDER.indexOf(h.to_stage) >= idx && h.to_stage !== "lost" && inRange(h.changed_at, range)).map((h) => h.business_id),
    );
    return ids.size;
  };
  const interested = reached("interested");
  const proposals = reached("proposal_sent");

  const periodIncome = income.filter((i) => inRange(i.received_on, range));
  const clientIds = new Set(periodIncome.filter((i) => i.business_id).map((i) => i.business_id));
  const clientRevenue = periodIncome.filter((i) => i.business_id).reduce((s, i) => s + Number(i.amount), 0);

  const activityByMonth = Array.from({ length: 12 }, (_, i) => {
        const m = subMonths(new Date(), 11 - i);
        const key = format(m, "yyyy-MM");
        return {
          label: format(m, "MMM"),
          leads: businesses.filter((b) => b.created_at.startsWith(key)).length,
          calls: calls.filter((c) => c.called_at.startsWith(key)).length,
          emails: emails.filter((e) => e.direction === "sent" && e.status !== "draft" && e.sent_at.startsWith(key)).length,
        };
      });
  const series = monthlySeries(income, expenses, 12);

  const funnel = [
    { label: "Leads generated", value: stats.leads },
    { label: "Contacted", value: stats.contacted },
    { label: "Interested", value: interested },
    { label: "Proposal sent", value: proposals },
    { label: "Deals closed", value: stats.won },
  ];

  const sources = (() => {
    const map = new Map<string, { leads: number; won: number; value: number }>();
    for (const b of businesses.filter((x) => inRange(x.created_at, range))) {
      const k = b.lead_source ?? "Unknown";
      const r = map.get(k) ?? { leads: 0, won: 0, value: 0 };
      r.leads++;
      if (b.stage === "won") { r.won++; r.value += Number(b.estimated_value); }
      map.set(k, r);
    }
    return [...map.entries()].sort((a, b) => b[1].leads - a[1].leads);
  })();

  const outcomes = CALL_OUTCOMES.map((o) => ({ label: o.label, value: calls.filter((c) => c.outcome === o.value && inRange(c.called_at, range)).length }));

  if (isLoading) return <LoadingBlock />;

  return (
    <>
      <PageHeader
        title="Analytics"
        description="How well your outreach turns into clients and revenue."
        actions={<Select value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)} className="w-40">{PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <StatCard label="Leads generated" value={stats.leads} icon={Sparkles} tone="brand" />
        <StatCard label="Calls made" value={stats.calls} icon={Phone} tone="active" />
        <StatCard label="Emails sent" value={stats.emailsSent} icon={Mail} tone="active" />
        <StatCard label="Businesses interested" value={interested} icon={ThumbsUp} />
        <StatCard label="Proposals sent" value={proposals} icon={Send} />
        <StatCard label="Deals closed" value={stats.won} sub={`${stats.lost} lost`} icon={Trophy} tone="revenue" />
        <StatCard label="Average time to close" value={`${Math.round(stats.avgDaysToClose)} days`} sub="From lead added to won" icon={Clock} />
        <StatCard label="Average website sale" value={money(stats.avgDealValue)} sub="Value of won deals" icon={DollarSign} tone="revenue" />
        <StatCard label="Lead conversion" value={pct(stats.conversionRate)} sub="Leads in period that became won" icon={Percent} tone="brand" />
        <StatCard label="Win rate" value={pct(stats.winRate)} sub="Won ÷ (won + lost)" icon={Target} tone="brand" />
        <StatCard label="Revenue per client" value={money(clientIds.size ? clientRevenue / clientIds.size : 0)} sub={`${clientIds.size} paying clients in period`} icon={Users} tone="revenue" />
        <StatCard label="Monthly recurring revenue" value={money(mrr(services))} sub="Current" icon={Repeat} tone="brand" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Sales funnel" description="How many businesses reach each step" />
          <CardBody>
            <RankedBars data={funnel} color={SERIES[0]} format={(v) => `${v}${funnel[0]!.value ? ` · ${Math.round((v / funnel[0]!.value) * 100)}%` : ""}`} empty="No leads in this period." />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Outreach activity" description="Last 12 months" />
          <CardBody>
            <CountBars data={activityByMonth} height={200} series={[{ key: "leads", label: "Leads added", color: SERIES[0]! }, { key: "calls", label: "Calls", color: SERIES[1]! }, { key: "emails", label: "Emails sent", color: SERIES[2]! }]} />
          </CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Monthly revenue" description="Payments received vs expenses" />
          <CardBody><RevenueExpenseChart data={series} height={220} /></CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Monthly profit" />
          <CardBody><ProfitChart data={series} height={200} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Lead sources" description="Which channels bring clients" />
          <CardBody className="px-0">
            <table className="w-full text-[13px]">
              <thead><tr className="border-b border-line text-[11px] uppercase tracking-wide text-faint"><th className="h-8 px-4 text-left font-medium">Source</th><th className="px-3 text-right font-medium">Leads</th><th className="px-3 text-right font-medium">Won</th><th className="px-3 text-right font-medium">Conversion</th><th className="px-4 text-right font-medium">Won value</th></tr></thead>
              <tbody>
                {sources.map(([src, r]) => (
                  <tr key={src} className="border-b border-line/60 last:border-0">
                    <td className="h-10 px-4">{src}</td>
                    <td className="px-3 text-right tabular text-muted">{r.leads}</td>
                    <td className="px-3 text-right tabular text-revenue">{r.won}</td>
                    <td className="px-3 text-right tabular">{pct((r.won / r.leads) * 100, 0)}</td>
                    <td className="px-4 text-right tabular">{money(r.value)}</td>
                  </tr>
                ))}
                {!sources.length && <tr><td colSpan={5} className="py-8 text-center text-xs text-faint">No leads in this period.</td></tr>}
              </tbody>
            </table>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Call outcomes" />
          <CardBody><RankedBars data={outcomes.filter((o) => o.value).sort((a, b) => b.value - a.value)} color={SERIES[1]} format={(v) => String(v)} empty="No calls in this period." /></CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Pipeline by stage" description="Current open leads and their value" />
          <CardBody>
            <DonutChartCounts businesses={businesses} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}

function DonutChartCounts({ businesses }: { businesses: { stage: Stage; estimated_value: number }[] }) {
  const data = STAGES.filter((s) => s.value !== "won" && s.value !== "lost").map((s) => ({
    label: `${s.label} (${businesses.filter((b) => b.stage === s.value).length})`,
    value: businesses.filter((b) => b.stage === s.value).reduce((sum, b) => sum + Number(b.estimated_value), 0),
  }));
  return <DonutChart data={data} height={180} />;
}
