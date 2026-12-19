import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-fg">{title}</h1>
        {description && <p className="mt-1 text-[13px] text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }: { icon: LucideIcon; title: string; description?: string; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface-2">
        <Icon className="h-5 w-5 text-muted" />
      </div>
      <p className="text-[13px] font-medium text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Progress({ value, tone = "blue", className }: { value: number; tone?: "blue" | "green" | "red" | "brand"; className?: string }) {
  const color = { blue: "bg-active", green: "bg-revenue", red: "bg-expense", brand: "bg-brand" }[tone];
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]", className)}>
      <div className={cn("h-full rounded-full transition-all duration-500", color)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Avatar({ name, className }: { name: string | null | undefined; className?: string }) {
  const palette = ["bg-brand/20 text-[#a2a9ff]", "bg-revenue/15 text-revenue", "bg-active/15 text-[#7db4ff]", "bg-warn/15 text-warn", "bg-pink-400/15 text-pink-300", "bg-cyan-400/15 text-cyan-300"];
  const idx = (name ?? "").split("").reduce((a, c) => a + c.charCodeAt(0), 0) % palette.length;
  return (
    <div className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold", palette[idx], className)}>
      {initials(name)}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <div className={cn("h-4 w-4 animate-spin rounded-full border-2 border-white/15 border-t-brand", className)} />;
}

export function LoadingBlock({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-xs text-muted">
      <Spinner /> {label}
    </div>
  );
}

export function ErrorBlock({ error }: { error: unknown }) {
  return (
    <div className="rounded-lg border border-expense/30 bg-expense/5 p-4 text-xs text-[#ff9a9d]">
      Could not load data: {error instanceof Error ? error.message : String(error)}
    </div>
  );
}

export function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-[13px]">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 text-right text-fg break-words">{children ?? "—"}</span>
    </div>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div className={cn("flex items-center gap-1 border-b border-line", className)}>
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={cn(
            "relative -mb-px flex items-center gap-2 border-b-2 px-3 py-2 text-[13px] font-medium transition-colors",
            value === t.value ? "border-brand text-fg" : "border-transparent text-muted hover:text-fg",
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className={cn("rounded-full px-1.5 text-[10px] tabular", value === t.value ? "bg-brand/20 text-[#a2a9ff]" : "bg-white/5 text-muted")}>{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}
