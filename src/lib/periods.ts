import { endOfQuarter, endOfYear, format, startOfQuarter, startOfYear, subDays, subQuarters, subYears } from "date-fns";
import { monthRange, type Range } from "./metrics";

export type PeriodKey = "this_month" | "last_month" | "this_quarter" | "last_quarter" | "this_year" | "last_year" | "all";

export const PERIODS: { value: PeriodKey; label: string }[] = [
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
  { value: "this_quarter", label: "This quarter" },
  { value: "last_quarter", label: "Last quarter" },
  { value: "this_year", label: "This year" },
  { value: "last_year", label: "Last year" },
  { value: "all", label: "All time" },
];

const f = (d: Date) => format(d, "yyyy-MM-dd");

export function daysAgoISO(days: number) {
  return f(subDays(new Date(), days));
}

export function periodRange(key: PeriodKey): Range | undefined {
  const now = new Date();
  switch (key) {
    case "this_month": return monthRange(0);
    case "last_month": return monthRange(1);
    case "this_quarter": return { from: f(startOfQuarter(now)), to: f(endOfQuarter(now)) };
    case "last_quarter": { const q = subQuarters(now, 1); return { from: f(startOfQuarter(q)), to: f(endOfQuarter(q)) }; }
    case "this_year": return { from: f(startOfYear(now)), to: f(endOfYear(now)) };
    case "last_year": { const y = subYears(now, 1); return { from: f(startOfYear(y)), to: f(endOfYear(y)) }; }
    default: return undefined;
  }
}
