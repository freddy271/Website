"use client";

import { useMemo } from "react";
import Link from "next/link";
import { format, subMonths } from "date-fns";
import {
  AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, Clock, FolderKanban, Handshake, Percent, PhoneOutgoing, Target, TrendingUp, Users,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { LoadingBlock } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { CountBars, DonutChart, ProfitChart, RankedBars, RevenueExpenseChart } from "@/components/charts";
import { ActivityFeed } from "@/components/common/activity-feed";
import { useBusinessMap } from "@/components/common/business-select";
import { TaskRow } from "@/components/tasks/task-row";
import { CHART } from "@/lib/chart-colors";
import { EXPENSE_CATEGORIES } from "@/lib/constants";
import { useSettings, useTable } from "@/lib/db";
import { money, pct, todayISO } from "@/lib/format";
import { byCategory, financeSummary, isActiveProject, monthRange, monthlySeries, salesStats } from "@/lib/metrics";
import { useState } from "react";
import type { Task } from "@/lib/types";
import { TaskForm } from "@/components/tasks/task-form";

export default function DashboardPage() {
  const { data: settings } = useSettings();
  const { data: businesses = [], isLoading } = useTable("businesses");
  const { data: calls = [] } = useTable("calls");
  const { data: emails = [] } = useTable("emails");
  const { data: income = [] } = useTable("income");
  const { data: expenses = [] } = useTable("expenses");
  const { data: invoices = [] } = useTable("invoices");
  const { data: services = [] } = useTable("client_services");
  const { data: projects = [] } = useTable("projects");
  const { data: tasks = [] } = useTable("tasks");
  const { data: activity = [] } = useTable("activity_log");
  const bmap = useBusinessMap();
  const [task, setTask] = useState<Task | null | undefined>(undefined);

  const all = financeSummary(income, expenses, invoices, services);
  const month = salesStats(businesses, calls, emails, monthRange(0));
  const allSales = salesStats(businesses, calls, emails);
  const series = useMemo(() => monthlySeries(income, expenses, 12), [income, expenses]);
  const expByCat = byCategory(expenses.filter((e) => e.spent_on >= format(subMonths(new Date(), 12), "yyyy-MM-dd")));

  const wonLost = useMemo(
    () =>
      Array.from({ length: 6 }, (_, i) => {
        const m = subMonths(new Date(), 5 - i);
        const key = format(m, "yyyy-MM");
        return {
          label: format(m, "MMM"),
          won: businesses.filter((b) => b.stage === "won" && b.won_at?.startsWith(key)).length,
          lost: businesses.filter((b) => b.stage === "lost" && b.lost_at?.startsWith(key)).length,
        };
      }),
    [businesses],
  );

  const revenueByClient = useMemo(() => {
    const totals = new Map<string, number>();
    for (const i of income) if (i.business_id) totals.set(i.business_id, (totals.get(i.business_id) ?? 0) + Number(i.amount));
    // Payments always belong to an existing business (deletes cascade), but right after a refresh the
    // payments list can arrive before the businesses list. Skip names we can't resolve yet; key rows by id
    // so two clients with the same name never collide.
    return [...totals.entries()]
      .flatMap(([id, value]) => {
        const name = bmap.get(id)?.name;
        return name ? [{ id, label: name, value }] : [];
      })
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [income, bmap]);

  const today = todayISO();
  const urgent = tasks
    .filter((t) => t.status !== "done" && t.due_date && t.due_date <= today)
    .sort((a, b) => (a.due_date ?? "").localeCompare(b.due_date ?? ""))
    .slice(0, 6);
  const overdueCount = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < today).length;

  const activeClients = businesses.filter((b) => b.client_status === "active").length;
  const potential = businesses.filter((b) => !b.client_status && !["won", "lost"].includes(b.stage)).length;
  const paidInvoices = invoices.filter((i) => i.effective_status === "paid");
  const hour = new Date().getHours();

  if (isLoading) return <LoadingBlock />;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Good {hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening"}{settings?.owner_name ? `, ${settings.owner_name.split(" ")[0]}` : ""}
          </h1>
          <p className="mt-1 text-[13px] text-muted">Here&apos;s how {settings?.business_name ?? "your agency"} is doing.</p>
        </div>
        {overdueCount > 0 && (
          <Link href="/tasks" className="flex items-center gap-2 rounded-lg border border-expense/30 bg-expense/[0.07] px-3 py-2 text-xs text-[#ff9a9d] hover:bg-expense/10">
            <AlertTriangle className="h-3.5 w-3.5" /> {overdueCount} overdue task{overdueCount > 1 ? "s" : ""}
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        <StatCard label="Total revenue" value={money(all.revenue)} sub="All payments received" icon={ArrowUpRight} tone="revenue" />
        <StatCard label="Total expenses" value={money(all.expenses)} icon={ArrowDownRight} tone="expense" />
        <StatCard label="Net profit" value={money(all.profit)} sub={`${pct(all.margin)} margin`} icon={TrendingUp} tone={all.profit >= 0 ? "revenue" : "expense"} />
        <StatCard label="Outstanding invoices" value={money(all.outstanding)} sub={`${invoices.filter((i) => i.effective_status === "overdue").length} overdue`} icon={Clock} tone="warn" />
        <StatCard label="Paid invoices" value={paidInvoices.length} sub={money(paidInvoices.reduce((s, i) => s + Number(i.total), 0))} icon={CheckCircle2} tone="revenue" />
        <StatCard label="Active clients" value={activeClients} icon={Users} tone="active" />
        <StatCard label="Potential clients" value={potential} sub="Open leads in pipeline" icon={Target} tone="brand" />
        <StatCard label="Active projects" value={projects.filter(isActiveProject).length} icon={FolderKanban} tone="active" />
        <StatCard label="Completed projects" value={projects.filter((p) => ["completed", "delivered"].includes(p.status)).length} icon={CheckCircle2} />
        <StatCard label="Leads contacted this month" value={month.contacted} sub={`${month.calls} calls · ${month.emailsSent} emails`} icon={PhoneOutgoing} />
        <StatCard label="Deals closed this month" value={month.won} sub={month.won ? money(month.avgDealValue * month.won) : undefined} icon={Handshake} tone="revenue" />
        <StatCard label="Conversion rate" value={pct(allSales.conversionRate)} sub={`Win rate ${pct(allSales.winRate)} of decided deals`} icon={Percent} tone="brand" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Revenue over time" description="Payments received vs expenses, last 12 months" action={<Link href="/finances" className="text-xs text-muted hover:text-fg">Finances →</Link>} />
          <CardBody><RevenueExpenseChart data={series} height={240} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Recent activity" />
          <CardBody className="max-h-[316px] overflow-y-auto"><ActivityFeed items={activity.slice(0, 14)} /></CardBody>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader title="Monthly profit" description="Revenue minus expenses" />
          <CardBody><ProfitChart data={series} height={200} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Today & overdue" action={<Link href="/tasks" className="text-xs text-muted hover:text-fg">All tasks →</Link>} />
          <CardBody className="space-y-0.5 px-2">
            {urgent.length ? urgent.map((t) => <TaskRow key={t.id} task={t} business={t.business_id ? bmap.get(t.business_id) : undefined} onEdit={setTask} />) : <p className="py-6 text-center text-xs text-faint">You&apos;re all caught up.</p>}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Expenses by category" description="Last 12 months" />
          <CardBody><DonutChart height={150} data={EXPENSE_CATEGORIES.map((c) => ({ label: c.label, value: expByCat[c.value] ?? 0 }))} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Leads won vs lost" description="Last 6 months" />
          <CardBody><CountBars data={wonLost} height={180} series={[{ key: "won", label: "Won", color: CHART.revenue }, { key: "lost", label: "Lost", color: CHART.expense }]} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Revenue by client" description="All time, top 6" />
          <CardBody><RankedBars data={revenueByClient} empty="No client payments yet." /></CardBody>
        </Card>
      </div>
      <TaskForm open={task !== undefined} task={task} onClose={() => setTask(undefined)} />
    </>
  );
}
