import { differenceInCalendarDays, endOfMonth, format, parseISO, startOfMonth, subMonths } from "date-fns";
import type { Business, Call, ClientService, Email, Expense, Income, InvoiceSummary, Project } from "./types";
import { ACTIVE_PROJECT_STATUSES } from "./constants";
import { todayISO } from "./format";
import { sum } from "./utils";

// All money figures come from recorded income (payments actually received) and recorded expenses.
// Invoice totals are only used for "outstanding" (money still owed).

export interface Range {
  from: string; // inclusive YYYY-MM-DD
  to: string; // inclusive YYYY-MM-DD
}

export const inRange = (date: string | null | undefined, r?: Range) =>
  !!date && (!r || (date.slice(0, 10) >= r.from && date.slice(0, 10) <= r.to));

/** Invoices that still count as money owed (sent, viewed, partially paid or overdue). */
export function isReceivable(i: InvoiceSummary) {
  return i.effective_status !== "draft" && i.effective_status !== "cancelled" && Number(i.balance) > 0;
}

export function outstanding(invoices: InvoiceSummary[]) {
  return sum(invoices.filter(isReceivable).map((i) => Number(i.balance)));
}

export function serviceIsActive(s: ClientService, today = todayISO()) {
  return s.active && s.start_date <= today && (!s.end_date || s.end_date >= today);
}

/** Monthly recurring revenue from active monthly (full price) and yearly (price / 12) services. */
export function mrr(services: ClientService[]) {
  const today = todayISO();
  return sum(
    services
      .filter((s) => serviceIsActive(s, today))
      .map((s) => (s.billing === "monthly" ? Number(s.price) : s.billing === "yearly" ? Number(s.price) / 12 : 0)),
  );
}

export function financeSummary(income: Income[], expenses: Expense[], invoices: InvoiceSummary[], services: ClientService[], range?: Range) {
  const inc = income.filter((i) => inRange(i.received_on, range));
  const exp = expenses.filter((e) => inRange(e.spent_on, range));
  const revenue = sum(inc.map((i) => Number(i.amount)));
  const totalExpenses = sum(exp.map((e) => Number(e.amount)));
  const profit = revenue - totalExpenses;
  const projectInvoices = invoices.filter((i) => i.project_id && i.effective_status !== "cancelled");
  return {
    revenue,
    expenses: totalExpenses,
    profit,
    margin: revenue > 0 ? (profit / revenue) * 100 : 0,
    outstanding: outstanding(invoices),
    mrr: mrr(services),
    paymentsCount: inc.length,
    avgProjectInvoice: projectInvoices.length ? sum(projectInvoices.map((i) => Number(i.total))) / projectInvoices.length : 0,
  };
}

export function byCategory<T extends { category: string; amount: number }>(rows: T[]) {
  const out: Record<string, number> = {};
  for (const r of rows) out[r.category] = (out[r.category] ?? 0) + Number(r.amount);
  return out;
}

export interface MonthPoint {
  key: string; // yyyy-MM
  label: string; // "Jan"
  revenue: number;
  expenses: number;
  profit: number;
}

/** Revenue, expenses and profit for each of the last `months` calendar months (oldest first). */
export function monthlySeries(income: Income[], expenses: Expense[], months = 12): MonthPoint[] {
  const now = new Date();
  const points: MonthPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const m = subMonths(now, i);
    const key = format(m, "yyyy-MM");
    const revenue = sum(income.filter((x) => x.received_on.startsWith(key)).map((x) => Number(x.amount)));
    const exp = sum(expenses.filter((x) => x.spent_on.startsWith(key)).map((x) => Number(x.amount)));
    points.push({ key, label: format(m, months > 12 ? "MMM yy" : "MMM"), revenue, expenses: exp, profit: revenue - exp });
  }
  return points;
}

export function monthRange(offset = 0): Range {
  const m = subMonths(new Date(), offset);
  return { from: format(startOfMonth(m), "yyyy-MM-dd"), to: format(endOfMonth(m), "yyyy-MM-dd") };
}

export function clientFinancials(businessId: string, invoices: InvoiceSummary[], income: Income[], services: ClientService[]) {
  const inv = invoices.filter((i) => i.business_id === businessId);
  return {
    totalPaid: sum(income.filter((i) => i.business_id === businessId).map((i) => Number(i.amount))),
    outstanding: outstanding(inv),
    mrr: mrr(services.filter((s) => s.business_id === businessId)),
    invoiceCount: inv.length,
  };
}

/** Sales funnel statistics. Pass a range to limit to leads created / activity within it. */
export function salesStats(businesses: Business[], calls: Call[], emails: Email[], range?: Range) {
  const leads = businesses.filter((b) => inRange(b.created_at, range));
  const won = businesses.filter((b) => b.stage === "won" && inRange(b.won_at, range));
  const lost = businesses.filter((b) => b.stage === "lost" && inRange(b.lost_at, range));
  const contactedIds = new Set([
    ...calls.filter((c) => inRange(c.called_at, range)).map((c) => c.business_id),
    ...emails.filter((e) => e.direction === "sent" && e.status !== "draft" && e.business_id && inRange(e.sent_at, range)).map((e) => e.business_id!),
  ]);
  const closeDays = won
    .filter((b) => b.won_at)
    .map((b) => Math.max(0, differenceInCalendarDays(parseISO(b.won_at!), parseISO(b.created_at))));
  const decided = won.length + lost.length;
  return {
    leads: leads.length,
    contacted: contactedIds.size,
    calls: calls.filter((c) => inRange(c.called_at, range)).length,
    emailsSent: emails.filter((e) => e.direction === "sent" && e.status !== "draft" && inRange(e.sent_at, range)).length,
    won: won.length,
    lost: lost.length,
    /** Won ÷ (won + lost): how many decided deals you win. */
    winRate: decided ? (won.length / decided) * 100 : 0,
    /** Won ÷ all leads created in the period. */
    conversionRate: leads.length ? (businesses.filter((b) => b.stage === "won" && inRange(b.created_at, range)).length / leads.length) * 100 : 0,
    avgDaysToClose: closeDays.length ? sum(closeDays) / closeDays.length : 0,
    avgDealValue: won.length ? sum(won.map((b) => Number(b.estimated_value))) / won.length : 0,
  };
}

export function projectProgress(p: Project, checklist: { project_id: string; done: boolean }[]) {
  const items = checklist.filter((c) => c.project_id === p.id);
  if (p.status === "completed" || p.status === "delivered") return 100;
  if (!items.length) {
    const fallback: Record<string, number> = { not_started: 0, planning: 10, design: 25, development: 50, client_review: 75, revisions: 85 };
    return fallback[p.status] ?? 0;
  }
  return Math.round((items.filter((c) => c.done).length / items.length) * 100);
}

export const isActiveProject = (p: Project) => ACTIVE_PROJECT_STATUSES.includes(p.status);
