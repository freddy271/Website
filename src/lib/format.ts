import { format, formatDistanceToNowStrict, isValid, parseISO } from "date-fns";

let currentCurrency = "USD";
export function setCurrency(code: string) {
  currentCurrency = code || "USD";
}
export function getCurrency() {
  return currentCurrency;
}

export function money(value: number | null | undefined, opts: { compact?: boolean; currency?: string } = {}) {
  const v = Number(value ?? 0);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: opts.currency ?? currentCurrency,
      notation: opts.compact ? "compact" : "standard",
      maximumFractionDigits: opts.compact ? 1 : 2,
      minimumFractionDigits: opts.compact ? 0 : 2,
    }).format(v);
  } catch {
    return `${v.toFixed(2)} ${opts.currency ?? currentCurrency}`;
  }
}

export function pct(value: number, digits = 1) {
  if (!Number.isFinite(value)) return "0%";
  return `${value.toFixed(digits)}%`;
}

function toDate(value: string | Date) {
  if (value instanceof Date) return value;
  // Plain dates (YYYY-MM-DD) are parsed as local dates, not UTC.
  return parseISO(value);
}

export function fmtDate(value: string | Date | null | undefined, pattern = "MMM d, yyyy") {
  if (!value) return "—";
  const d = toDate(value);
  return isValid(d) ? format(d, pattern) : "—";
}

export function fmtDateTime(value: string | Date | null | undefined) {
  return fmtDate(value, "MMM d, yyyy · h:mm a");
}

export function fromNow(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = toDate(value);
  return isValid(d) ? `${formatDistanceToNowStrict(d)} ago` : "—";
}

/** Today's date as YYYY-MM-DD in the user's local time zone. */
export function todayISO() {
  return format(new Date(), "yyyy-MM-dd");
}

export function isoDate(d: Date) {
  return format(d, "yyyy-MM-dd");
}

/** Value for <input type="datetime-local"> */
export function toLocalInput(value: string | Date | null | undefined) {
  if (!value) return "";
  const d = toDate(value);
  return isValid(d) ? format(d, "yyyy-MM-dd'T'HH:mm") : "";
}

export function initials(name: string | null | undefined) {
  if (!name) return "?";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
