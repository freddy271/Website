import { Badge } from "@/components/ui/badge";
import { VERDICTS, type Verdict } from "@/lib/audit";

export function VerdictBadge({ verdict, score }: { verdict: Verdict | null | undefined; score?: number | null }) {
  const v = VERDICTS.find((x) => x.value === verdict);
  if (!v) return null;
  return (
    <Badge tone={v.tone} dot={false}>
      {v.label}
      {typeof score === "number" && <span className="opacity-70 tabular">{score}</span>}
    </Badge>
  );
}

/** Colour for a 0-100 score, using Google's thresholds (90+ good, 50-89 average, under 50 poor). */
export function scoreTone(score: number | null | undefined) {
  if (score == null) return "text-faint";
  if (score >= 90) return "text-revenue";
  if (score >= 50) return "text-warn";
  return "text-expense";
}
