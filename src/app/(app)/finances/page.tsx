"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import { ArrowDownRight, ArrowUpRight, Download, Percent, Plus, Repeat, TrendingUp, Wallet, Clock, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { OptionBadge, Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/table";
import { EmptyState, LoadingBlock, PageHeader, Tabs } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { RowMenu } from "@/components/ui/menu";
import { useConfirm } from "@/components/ui/confirm";
import { DonutChart, ProfitChart, RevenueExpenseChart } from "@/components/charts";
import { ExpenseForm, IncomeForm } from "@/components/finances/money-forms";
import { BusinessLink } from "@/components/common/business-link";
import { useBusinessMap } from "@/components/common/business-select";
import { useNewParam } from "@/components/common/use-new-param";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, labelOf } from "@/lib/constants";
import { useDb, useTable, withToast } from "@/lib/db";
import { fmtDate, money, pct } from "@/lib/format";
import { byCategory, financeSummary, inRange, monthlySeries } from "@/lib/metrics";
import { PERIODS, daysAgoISO, periodRange, type PeriodKey } from "@/lib/periods";
import { downloadCsv } from "@/lib/csv";
import type { Expense, Income } from "@/lib/types";
import { cn, sum } from "@/lib/utils";

type Tab = "overview" | "income" | "expenses" | "reports";

export default function FinancesPage() {
  return <Suspense><Finances /></Suspense>;
}

function Finances() {
  const { data: income = [], isLoading } = useTable("income");
  const { data: expenses = [] } = useTable("expenses");
  const { data: invoices = [] } = useTable("invoices");
  const { data: services = [] } = useTable("client_services");
  const [period, setPeriod] = useState<PeriodKey>("this_year");
  const [tab, setTab] = useState<Tab>("overview");
  const [expense, setExpense] = useState<Expense | null | undefined>(undefined);
  const [inc, setInc] = useState<Income | null | undefined>(undefined);
  useNewParam((v) => (v === "income" ? setInc(null) : setExpense(null)));

  const range = periodRange(period);
  const s = financeSummary(income, expenses, invoices, services, range);
  const series = monthlySeries(income, expenses, 12);
  const incomeInRange = income.filter((i) => inRange(i.received_on, range));
  const expensesInRange = expenses.filter((e) => inRange(e.spent_on, range));
  const incByCat = byCategory(incomeInRange);
  const expByCat = byCategory(expensesInRange);

  if (isLoading) return <LoadingBlock />;

  return (
    <>
      <PageHeader
        title="Finances"
        description="Based only on payments you actually received and expenses you recorded."
        actions={
          <>
            <Select value={period} onChange={(e) => setPeriod(e.target.value as PeriodKey)} className="w-40">
              {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </Select>
            <Button onClick={() => setInc(null)}><Plus className="h-3.5 w-3.5" /> Income</Button>
            <Button variant="primary" onClick={() => setExpense(null)}><Plus className="h-3.5 w-3.5" /> Expense</Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Gross revenue" value={money(s.revenue)} sub={`${s.paymentsCount} payments`} icon={ArrowUpRight} tone="revenue" />
        <StatCard label="Total expenses" value={money(s.expenses)} sub={`${expensesInRange.length} expenses`} icon={ArrowDownRight} tone="expense" />
        <StatCard label="Net profit" value={money(s.profit)} icon={TrendingUp} tone={s.profit >= 0 ? "revenue" : "expense"} />
        <StatCard label="Profit margin" value={pct(s.margin)} icon={Percent} tone="brand" />
        <StatCard label="Outstanding revenue" value={money(s.outstanding)} sub={<Link href="/invoices" className="hover:text-fg">Unpaid invoices (today)</Link>} icon={Clock} tone="warn" />
        <StatCard label="Recurring monthly revenue" value={money(s.mrr)} sub="Active monthly & yearly services" icon={Repeat} tone="brand" />
        <StatCard label="Average project invoice" value={money(s.avgProjectInvoice)} sub="Invoices linked to projects" icon={Wallet} />
        <StatCard label="Monthly recurring costs" value={money(sum(expenses.filter((e) => e.is_recurring && e.spent_on >= daysAgoISO(31)).map((e) => Number(e.amount))))} sub="Recurring expenses, last 31 days" icon={Repeat} tone="expense" />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        className="mb-5"
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "income", label: "Income", count: incomeInRange.length },
          { value: "expenses", label: "Expenses", count: expensesInRange.length },
          { value: "reports", label: "Reports" },
        ]}
      />

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="lg:col-span-2"><CardHeader title="Revenue vs expenses" description="Last 12 months" /><CardBody><RevenueExpenseChart data={series} /></CardBody></Card>
          <Card className="lg:col-span-2"><CardHeader title="Monthly net profit" description="Revenue minus expenses, last 12 months" /><CardBody><ProfitChart data={series} /></CardBody></Card>
          <Card>
            <CardHeader title="Revenue by category" description={PERIODS.find((p) => p.value === period)?.label} />
            <CardBody><DonutChart data={INCOME_CATEGORIES.map((c) => ({ label: c.label, value: incByCat[c.value] ?? 0 }))} center={<><div className="text-[11px] text-muted">Revenue</div><div className="text-sm font-semibold tabular">{money(s.revenue, { compact: true })}</div></>} /></CardBody>
          </Card>
          <Card>
            <CardHeader title="Expenses by category" description={PERIODS.find((p) => p.value === period)?.label} />
            <CardBody><DonutChart data={EXPENSE_CATEGORIES.map((c) => ({ label: c.label, value: expByCat[c.value] ?? 0 }))} center={<><div className="text-[11px] text-muted">Expenses</div><div className="text-sm font-semibold tabular">{money(s.expenses, { compact: true })}</div></>} /></CardBody>
          </Card>
        </div>
      )}
      {tab === "income" && <IncomeTable rows={incomeInRange} onEdit={setInc} />}
      {tab === "expenses" && <ExpenseTable rows={expensesInRange} onEdit={setExpense} />}
      {tab === "reports" && <Reports income={income} expenses={expenses} />}

      <ExpenseForm open={expense !== undefined} expense={expense} onClose={() => setExpense(undefined)} />
      <IncomeForm open={inc !== undefined} income={inc} onClose={() => setInc(undefined)} />
    </>
  );
}

function IncomeTable({ rows, onEdit }: { rows: Income[]; onEdit: (i: Income) => void }) {
  const businesses = useBusinessMap();
  const { data: invoices = [] } = useTable("invoices");
  const db = useDb();
  const confirm = useConfirm();
  const [cat, setCat] = useState("");
  const filtered = rows.filter((r) => !cat || r.category === cat);
  const remove = async (i: Income) => {
    if (await confirm({ title: "Delete income?", message: i.invoice_id ? `This is a payment on an invoice. Deleting it raises that invoice's balance by ${money(i.amount)}.` : `${money(i.amount)} will be removed from your income.` }))
      await withToast(() => db.remove("income", i.id), "Income deleted");
  };
  const columns: Column<Income>[] = [
    { key: "date", header: "Date", sortValue: (i) => i.received_on, cell: (i) => <span className="text-muted">{fmtDate(i.received_on)}</span> },
    { key: "amount", header: "Amount", align: "right", sortValue: (i) => Number(i.amount), cell: (i) => <span className="font-medium text-revenue">{money(i.amount)}</span> },
    { key: "category", header: "Category", sortValue: (i) => i.category, cell: (i) => <OptionBadge options={INCOME_CATEGORIES} value={i.category} /> },
    { key: "client", header: "Client", cell: (i) => <BusinessLink business={i.business_id ? businesses.get(i.business_id) : undefined} /> },
    {
      key: "source", header: "Source",
      cell: (i) => {
        const inv = i.invoice_id ? invoices.find((x) => x.id === i.invoice_id) : undefined;
        return inv ? <Link href={`/invoices/${inv.id}`} onClick={(e) => e.stopPropagation()} className="text-xs text-[#a2a9ff] hover:underline">{inv.invoice_number}</Link> : <Badge dot={false}>Manual</Badge>;
      },
    },
    { key: "method", header: "Method", cell: (i) => <span className="text-xs text-muted">{labelOf(PAYMENT_METHODS, i.method)}</span> },
    { key: "ref", header: "Reference", cell: (i) => <span className="text-xs text-muted">{i.reference ?? "—"}</span> },
    { key: "a", header: "", className: "w-10", cell: (i) => <RowMenu items={[{ label: "Edit", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => onEdit(i) }, { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: () => remove(i) }]} /> },
  ];
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <Select value={cat} onChange={(e) => setCat(e.target.value)} className="w-52"><option value="">All categories</option>{INCOME_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>
        <span className="text-xs text-muted">Total: <span className="font-medium text-revenue">{money(sum(filtered.map((r) => Number(r.amount))))}</span></span>
        <Button size="sm" className="ml-auto" disabled={!filtered.length} onClick={() => downloadCsv("income.csv", filtered.map((i) => ({ Date: i.received_on, Amount: i.amount, Category: labelOf(INCOME_CATEGORIES, i.category), Client: i.business_id ? businesses.get(i.business_id)?.name : "", Invoice: invoices.find((x) => x.id === i.invoice_id)?.invoice_number ?? "", Method: labelOf(PAYMENT_METHODS, i.method), Reference: i.reference })))}><Download className="h-3 w-3" /> CSV</Button>
      </div>
      <DataTable rows={filtered} columns={columns} defaultSort={{ key: "date", dir: "desc" }} onRowClick={onEdit} empty={<EmptyState icon={Wallet} title="No income in this period" />} />
    </Card>
  );
}

function ExpenseTable({ rows, onEdit }: { rows: Expense[]; onEdit: (e: Expense) => void }) {
  const db = useDb();
  const confirm = useConfirm();
  const [cat, setCat] = useState("");
  const filtered = rows.filter((r) => !cat || r.category === cat);
  const remove = async (e: Expense) => {
    if (await confirm({ title: "Delete expense?", message: `${money(e.amount)}${e.vendor ? ` (${e.vendor})` : ""} will be permanently deleted.` })) await withToast(() => db.remove("expenses", e.id), "Expense deleted");
  };
  const columns: Column<Expense>[] = [
    { key: "date", header: "Date", sortValue: (e) => e.spent_on, cell: (e) => <span className="text-muted">{fmtDate(e.spent_on)}</span> },
    { key: "amount", header: "Amount", align: "right", sortValue: (e) => Number(e.amount), cell: (e) => <span className="font-medium text-expense">{money(e.amount)}</span> },
    { key: "category", header: "Category", sortValue: (e) => e.category, cell: (e) => <OptionBadge options={EXPENSE_CATEGORIES} value={e.category} /> },
    { key: "vendor", header: "Vendor", sortValue: (e) => e.vendor, cell: (e) => <span className="text-fg">{e.vendor ?? "—"}</span> },
    { key: "desc", header: "Description", cell: (e) => <span className="text-xs text-muted">{e.description ?? "—"}</span> },
    { key: "rec", header: "", cell: (e) => (e.is_recurring ? <Badge tone="violet" dot={false}>Monthly</Badge> : null) },
    { key: "a", header: "", className: "w-10", cell: (e) => <RowMenu items={[{ label: "Edit", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => onEdit(e) }, { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: () => remove(e) }]} /> },
  ];
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <Select value={cat} onChange={(e) => setCat(e.target.value)} className="w-52"><option value="">All categories</option>{EXPENSE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select>
        <span className="text-xs text-muted">Total: <span className="font-medium text-expense">{money(sum(filtered.map((r) => Number(r.amount))))}</span></span>
        <Button size="sm" className="ml-auto" disabled={!filtered.length} onClick={() => downloadCsv("expenses.csv", filtered.map((e) => ({ Date: e.spent_on, Amount: e.amount, Category: labelOf(EXPENSE_CATEGORIES, e.category), Vendor: e.vendor, Description: e.description, Recurring: e.is_recurring ? "Yes" : "No" })))}><Download className="h-3 w-3" /> CSV</Button>
      </div>
      <DataTable rows={filtered} columns={columns} defaultSort={{ key: "date", dir: "desc" }} onRowClick={onEdit} empty={<EmptyState icon={Wallet} title="No expenses in this period" />} />
    </Card>
  );
}

type Grain = "month" | "quarter" | "year";

function Reports({ income, expenses }: { income: Income[]; expenses: Expense[] }) {
  const [grain, setGrain] = useState<Grain>("month");
  const keyOf = (date: string) => {
    const d = parseISO(date);
    return grain === "month" ? format(d, "yyyy-MM") : grain === "quarter" ? `${format(d, "yyyy")}-Q${Math.floor(d.getMonth() / 3) + 1}` : format(d, "yyyy");
  };
  const labelOfKey = (k: string) => (grain === "month" ? format(parseISO(`${k}-01`), "MMMM yyyy") : grain === "quarter" ? k.replace("-", " ") : k);

  const rows = useMemo(() => {
    const map = new Map<string, { id: string; key: string; revenue: number; expenses: number; byInc: Record<string, number>; byExp: Record<string, number> }>();
    const get = (k: string) => {
      if (!map.has(k)) map.set(k, { id: k, key: k, revenue: 0, expenses: 0, byInc: {}, byExp: {} });
      return map.get(k)!;
    };
    for (const i of income) { const r = get(keyOf(i.received_on)); r.revenue += Number(i.amount); r.byInc[i.category] = (r.byInc[i.category] ?? 0) + Number(i.amount); }
    for (const e of expenses) { const r = get(keyOf(e.spent_on)); r.expenses += Number(e.amount); r.byExp[e.category] = (r.byExp[e.category] ?? 0) + Number(e.amount); }
    return [...map.values()].sort((a, b) => b.key.localeCompare(a.key));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [income, expenses, grain]);

  const exportCsv = () =>
    downloadCsv(`profit-and-loss-${grain}.csv`, rows.map((r) => ({
      Period: labelOfKey(r.key),
      ...Object.fromEntries(INCOME_CATEGORIES.map((c) => [`Income: ${c.label}`, (r.byInc[c.value] ?? 0).toFixed(2)])),
      "Total revenue": r.revenue.toFixed(2),
      ...Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [`Expense: ${c.label}`, (r.byExp[c.value] ?? 0).toFixed(2)])),
      "Total expenses": r.expenses.toFixed(2),
      "Net profit": (r.revenue - r.expenses).toFixed(2),
      "Margin %": r.revenue ? (((r.revenue - r.expenses) / r.revenue) * 100).toFixed(1) : "0",
    })));

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
        <div className="flex rounded-md border border-line-strong bg-surface-2 p-0.5">
          {(["month", "quarter", "year"] as Grain[]).map((g) => (
            <button key={g} type="button" onClick={() => setGrain(g)} className={cn("rounded px-2.5 py-1 text-xs font-medium capitalize", grain === g ? "bg-white/10 text-fg" : "text-muted hover:text-fg")}>{g === "month" ? "Monthly" : g === "quarter" ? "Quarterly" : "Yearly"}</button>
          ))}
        </div>
        <span className="text-xs text-muted">Profit & loss from recorded payments and expenses</span>
        <Button size="sm" className="ml-auto" disabled={!rows.length} onClick={exportCsv}><Download className="h-3 w-3" /> Export CSV</Button>
      </div>
      {!rows.length ? <EmptyState icon={Wallet} title="No transactions yet" /> : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead>
              <tr className="border-b border-line text-[11px] uppercase tracking-wide text-faint">
                <th className="h-9 px-4 text-left font-medium">Period</th>
                {INCOME_CATEGORIES.map((c) => <th key={c.value} className="px-3 text-right font-medium">{c.label.replace(" Subscriptions", "").replace(" Fees", "")}</th>)}
                <th className="px-3 text-right font-medium text-revenue">Revenue</th>
                <th className="px-3 text-right font-medium text-expense">Expenses</th>
                <th className="px-3 text-right font-medium">Net profit</th>
                <th className="px-4 text-right font-medium">Margin</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const profit = r.revenue - r.expenses;
                return (
                  <tr key={r.key} className="border-b border-line/70 last:border-0 hover:bg-white/[0.02]">
                    <td className="h-11 px-4 font-medium">{labelOfKey(r.key)}</td>
                    {INCOME_CATEGORIES.map((c) => <td key={c.value} className="px-3 text-right text-muted tabular">{r.byInc[c.value] ? money(r.byInc[c.value]) : "—"}</td>)}
                    <td className="px-3 text-right text-revenue tabular">{money(r.revenue)}</td>
                    <td className="px-3 text-right text-expense tabular">{money(r.expenses)}</td>
                    <td className={cn("px-3 text-right font-medium tabular", profit >= 0 ? "text-fg" : "text-expense")}>{money(profit)}</td>
                    <td className="px-4 text-right text-muted tabular">{r.revenue ? pct((profit / r.revenue) * 100) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-line-strong font-semibold">
                <td className="h-11 px-4">Total</td>
                {INCOME_CATEGORIES.map((c) => <td key={c.value} className="px-3 text-right tabular">{money(sum(rows.map((r) => r.byInc[c.value] ?? 0)))}</td>)}
                <td className="px-3 text-right text-revenue tabular">{money(sum(rows.map((r) => r.revenue)))}</td>
                <td className="px-3 text-right text-expense tabular">{money(sum(rows.map((r) => r.expenses)))}</td>
                <td className="px-3 text-right tabular">{money(sum(rows.map((r) => r.revenue - r.expenses)))}</td>
                <td className="px-4" />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </Card>
  );
}
