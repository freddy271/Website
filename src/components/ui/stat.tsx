import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "default" | "revenue" | "expense" | "active" | "brand" | "warn";
const toneText: Record<Tone, string> = {
  default: "text-fg", revenue: "text-revenue", expense: "text-expense", active: "text-active", brand: "text-[#a2a9ff]", warn: "text-warn",
};
const toneIcon: Record<Tone, string> = {
  default: "text-muted bg-white/5", revenue: "text-revenue bg-revenue/10", expense: "text-expense bg-expense/10",
  active: "text-active bg-active/10", brand: "text-[#a2a9ff] bg-brand/10", warn: "text-warn bg-warn/10",
};

export function StatCard({ label, value, sub, icon: Icon, tone = "default", className }: {
  label: string; value: ReactNode; sub?: ReactNode; icon?: LucideIcon; tone?: Tone; className?: string;
}) {
  return (
    <div className={cn("rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-strong", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted">{label}</span>
        {Icon && (
          <span className={cn("flex h-6 w-6 items-center justify-center rounded-md", toneIcon[tone])}>
            <Icon className="h-3.5 w-3.5" />
          </span>
        )}
      </div>
      <div className={cn("mt-2 text-[22px] font-semibold tracking-tight tabular", toneText[tone])}>{value}</div>
      {sub && <div className="mt-1 text-xs text-muted">{sub}</div>}
    </div>
  );
}
