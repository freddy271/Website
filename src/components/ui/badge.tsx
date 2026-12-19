import type { ReactNode } from "react";
import type { Tone } from "@/lib/constants";
import { cn } from "@/lib/utils";

const tones: Record<Tone, string> = {
  gray: "bg-white/[0.06] text-[#b4b6c0] ring-white/10",
  blue: "bg-active/10 text-[#7db4ff] ring-active/25",
  green: "bg-revenue/10 text-revenue ring-revenue/25",
  red: "bg-expense/10 text-[#ff7b7f] ring-expense/25",
  amber: "bg-warn/10 text-warn ring-warn/25",
  violet: "bg-brand/10 text-[#a2a9ff] ring-brand/25",
  cyan: "bg-cyan-400/10 text-cyan-300 ring-cyan-400/20",
  pink: "bg-pink-400/10 text-pink-300 ring-pink-400/20",
};
const dots: Record<Tone, string> = {
  gray: "bg-[#8b8d98]", blue: "bg-active", green: "bg-revenue", red: "bg-expense", amber: "bg-warn",
  violet: "bg-brand", cyan: "bg-cyan-400", pink: "bg-pink-400",
};

export function Badge({ tone = "gray", children, dot = true, className }: { tone?: Tone; children: ReactNode; dot?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset whitespace-nowrap", tones[tone], className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", dots[tone])} />}
      {children}
    </span>
  );
}

export function OptionBadge<T extends string>({
  options, value,
}: { options: { value: T; label: string; tone: Tone }[]; value: T | null | undefined }) {
  const o = options.find((x) => x.value === value);
  if (!o) return <span className="text-faint">—</span>;
  return <Badge tone={o.tone}>{o.label}</Badge>;
}
