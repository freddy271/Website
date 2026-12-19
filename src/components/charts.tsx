"use client";

import type { ReactNode } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, ReferenceLine,
} from "recharts";
import { CHART, OTHER, SERIES } from "@/lib/chart-colors";
import { money } from "@/lib/format";

const axisProps = { stroke: CHART.axis, tick: { fill: CHART.text, fontSize: 11 }, tickLine: false, axisLine: false } as const;
const moneyTick = (v: number) => money(v, { compact: true });

interface TipEntry { dataKey?: unknown; name?: unknown; value?: unknown; color?: string; payload?: unknown }
function TooltipBox({ active, payload, label, format = (v: number) => money(v) }: { active?: boolean; payload?: readonly TipEntry[]; label?: unknown; format?: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-line-strong bg-surface-2/95 px-3 py-2 text-xs shadow-xl backdrop-blur">
      {label !== undefined && <div className="mb-1 font-medium text-fg">{String(label)}</div>}
      {payload.map((p) => (
        <div key={String(p.dataKey ?? p.name)} className="flex items-center gap-2 text-muted">
          <span className="h-2 w-2 rounded-sm" style={{ background: p.color ?? (p.payload as { fill?: string })?.fill }} />
          <span>{String(p.name)}</span>
          <span className="ml-auto pl-4 font-medium text-fg tabular">{format(Number(p.value))}</span>
        </div>
      ))}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          {i.dashed ? <span className="h-0 w-3 border-t-2 border-dashed" style={{ borderColor: i.color }} /> : <span className="h-2 w-2 rounded-sm" style={{ background: i.color }} />}
          {i.label}
        </span>
      ))}
    </div>
  );
}

/** Grouped bars: revenue vs expenses per month (one y-axis, money). */
export function RevenueExpenseChart({ data, height = 260 }: { data: { label: string; revenue: number; expenses: number }[]; height?: number }) {
  return (
    <div>
      <Legend items={[{ label: "Revenue (payments received)", color: CHART.revenue }, { label: "Expenses", color: CHART.expense }]} />
      <div style={{ height }} className="mt-3">
        <ResponsiveContainer>
          <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis {...axisProps} tickFormatter={moneyTick} width={56} />
            <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={(p) => <TooltipBox {...p} />} />
            <Bar dataKey="revenue" name="Revenue" fill={CHART.revenue} radius={[4, 4, 0, 0]} maxBarSize={22} />
            <Bar dataKey="expenses" name="Expenses" fill={CHART.expense} radius={[4, 4, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Monthly profit as a line with a zero baseline. */
export function ProfitChart({ data, height = 220 }: { data: { label: string; profit: number }[]; height?: number }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis dataKey="label" {...axisProps} />
          <YAxis {...axisProps} tickFormatter={moneyTick} width={56} />
          <ReferenceLine y={0} stroke="rgba(255,255,255,0.18)" />
          <Tooltip cursor={{ stroke: "rgba(255,255,255,0.15)" }} content={(p) => <TooltipBox {...p} />} />
          <Line type="linear" isAnimationActive={false} dataKey="profit" name="Net profit" stroke={CHART.profit} strokeWidth={2} dot={{ r: 3, fill: CHART.profit, stroke: "#111113", strokeWidth: 2 }} activeDot={{ r: 5 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Donut for part-to-whole with ≤ 6 slices; extra slices fold into "Other". Legend lists values. */
export function DonutChart({ data, height = 200, center }: { data: { label: string; value: number }[]; height?: number; center?: ReactNode }) {
  const sorted = [...data].filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  let slices = sorted;
  if (sorted.length > 6) {
    // Fold the smallest slices (and any existing "Other") into one "Other" slice
    const top = sorted.filter((d) => d.label !== "Other").slice(0, 5);
    const rest = sorted.filter((d) => !top.includes(d)).reduce((s, d) => s + d.value, 0);
    slices = [...top, { label: "Other", value: rest }];
  }
  const total = slices.reduce((s, d) => s + d.value, 0);
  const color = (i: number, label: string) => (label === "Other" ? OTHER : SERIES[i]!);
  if (!total) return <p className="py-10 text-center text-xs text-faint">No data for this period.</p>;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer>
          <PieChart>
            <Pie data={slices} dataKey="value" nameKey="label" innerRadius="66%" outerRadius="100%" paddingAngle={2} stroke="#111113" strokeWidth={2} isAnimationActive={false}>
              {slices.map((s, i) => <Cell key={s.label} fill={color(i, s.label)} />)}
            </Pie>
            <Tooltip content={(p) => <TooltipBox {...p} />} />
          </PieChart>
        </ResponsiveContainer>
        {center && <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{center}</div>}
      </div>
      <ul className="w-full space-y-1.5 text-xs">
        {slices.map((s, i) => (
          <li key={s.label} className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: color(i, s.label) }} />
            <span className="truncate text-muted">{s.label}</span>
            <span className="ml-auto font-medium text-fg tabular">{money(s.value)}</span>
            <span className="w-10 text-right text-faint tabular">{Math.round((s.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal bars ranked by value, single colour, direct value labels. */
export function RankedBars({ data, color = CHART.revenue, format = (v: number) => money(v), empty = "No data yet." }: { data: { id?: string; label: string; value: number }[]; color?: string; format?: (v: number) => string; empty?: string }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  if (!data.length || !max) return <p className="py-10 text-center text-xs text-faint">{empty}</p>;
  return (
    <ul className="space-y-2.5">
      {data.map((d) => (
        <li key={d.id ?? d.label} className="group" title={`${d.label}: ${format(d.value)}`}>
          <div className="mb-1 flex justify-between gap-3 text-xs">
            <span className="truncate text-muted group-hover:text-fg">{d.label}</span>
            <span className="font-medium text-fg tabular">{format(d.value)}</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/[0.05]">
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${(d.value / max) * 100}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Simple count bars per month (e.g. leads, calls). */
export function CountBars({ data, series, height = 220 }: { data: Record<string, string | number>[]; series: { key: string; label: string; color: string }[]; height?: number }) {
  return (
    <div>
      {series.length > 1 && <Legend items={series.map((s) => ({ label: s.label, color: s.color }))} />}
      <div style={{ height }} className="mt-3">
        <ResponsiveContainer>
          <BarChart data={data} barGap={2} barCategoryGap="28%" margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis dataKey="label" {...axisProps} />
            <YAxis {...axisProps} allowDecimals={false} width={40} />
            <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} content={(p) => <TooltipBox {...p} format={(v) => String(v)} />} />
            {series.map((s) => <Bar key={s.key} dataKey={s.key} name={s.label} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={18} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
