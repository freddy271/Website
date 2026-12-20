"use client";

import { useMemo, type ReactNode } from "react";
import {
  ArrowRightLeft, CircleDollarSign, Gauge, FileText, FolderKanban, Inbox, Mail, Phone, Sparkles, UserCheck,
} from "lucide-react";
import { OptionBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/misc";
import { CALL_OUTCOMES, EMAIL_STATUSES } from "@/lib/constants";
import { fmtDate, fmtDateTime, money } from "@/lib/format";
import type { Activity, Call, Email } from "@/lib/types";
import { cn } from "@/lib/utils";

type Entry = { id: string; at: string; icon: ReactNode; iconClass: string; title: ReactNode; meta?: ReactNode; body?: ReactNode; onClick?: () => void };

const ACTIVITY_ICONS: Record<string, { icon: ReactNode; cls: string }> = {
  stage_changed: { icon: <ArrowRightLeft className="h-3.5 w-3.5" />, cls: "bg-brand/15 text-[#a2a9ff]" },
  lead_created: { icon: <Sparkles className="h-3.5 w-3.5" />, cls: "bg-white/5 text-muted" },
  client_converted: { icon: <UserCheck className="h-3.5 w-3.5" />, cls: "bg-revenue/15 text-revenue" },
  payment: { icon: <CircleDollarSign className="h-3.5 w-3.5" />, cls: "bg-revenue/15 text-revenue" },
  invoice_created: { icon: <FileText className="h-3.5 w-3.5" />, cls: "bg-white/5 text-muted" },
  invoice_status: { icon: <FileText className="h-3.5 w-3.5" />, cls: "bg-white/5 text-muted" },
  project_created: { icon: <FolderKanban className="h-3.5 w-3.5" />, cls: "bg-active/15 text-active" },
  project_status: { icon: <FolderKanban className="h-3.5 w-3.5" />, cls: "bg-active/15 text-active" },
  website_audit: { icon: <Gauge className="h-3.5 w-3.5" />, cls: "bg-warn/15 text-warn" },
};

/** Chronological communication + activity history for one business (newest first). */
export function Timeline({
  calls, emails, activity, onCallClick, onEmailClick,
}: {
  calls: Call[];
  emails: Email[];
  activity: Activity[];
  onCallClick?: (c: Call) => void;
  onEmailClick?: (e: Email) => void;
}) {
  const entries = useMemo(() => {
    const list: Entry[] = [
      ...calls.map((c) => ({
        id: `c-${c.id}`,
        at: c.called_at,
        icon: <Phone className="h-3.5 w-3.5" />,
        iconClass: "bg-active/15 text-active",
        title: <span className="flex flex-wrap items-center gap-2">Call · {c.duration_minutes} min <OptionBadge options={CALL_OUTCOMES} value={c.outcome} /></span>,
        meta: c.follow_up_date ? `Follow up ${fmtDate(c.follow_up_date)}` : undefined,
        body: c.notes,
        onClick: onCallClick ? () => onCallClick(c) : undefined,
      })),
      ...emails.map((e) => ({
        id: `e-${e.id}`,
        at: e.sent_at,
        icon: e.direction === "sent" ? <Mail className="h-3.5 w-3.5" /> : <Inbox className="h-3.5 w-3.5" />,
        iconClass: e.direction === "sent" ? "bg-pink-400/15 text-pink-300" : "bg-cyan-400/15 text-cyan-300",
        title: (
          <span className="flex flex-wrap items-center gap-2">
            {e.direction === "sent" ? "Email sent" : "Email received"}: <span className="text-fg">{e.subject}</span>
            <OptionBadge options={EMAIL_STATUSES} value={e.status} />
          </span>
        ),
        body: e.body ? (e.body.length > 220 ? `${e.body.slice(0, 220)}…` : e.body) : undefined,
        onClick: onEmailClick ? () => onEmailClick(e) : undefined,
      })),
      ...activity
        .filter((a) => a.kind !== "call" && a.kind !== "email")
        .map((a) => ({
          id: `a-${a.id}`,
          at: a.occurred_at,
          icon: ACTIVITY_ICONS[a.kind]?.icon ?? <Sparkles className="h-3.5 w-3.5" />,
          iconClass: ACTIVITY_ICONS[a.kind]?.cls ?? "bg-white/5 text-muted",
          title: (
            <span>
              {a.title}
              {a.amount ? <span className="ml-2 font-medium text-revenue">+{money(a.amount)}</span> : null}
            </span>
          ),
        })),
    ];
    return list.sort((a, b) => b.at.localeCompare(a.at));
  }, [calls, emails, activity, onCallClick, onEmailClick]);

  if (!entries.length) return <EmptyState icon={Sparkles} title="No history yet" description="Calls, emails, stage changes and payments will appear here." />;

  return (
    <ol className="relative space-y-1 py-2">
      <div className="absolute bottom-4 left-[19px] top-4 w-px bg-line" />
      {entries.map((e) => (
        <li key={e.id} className={cn("relative flex gap-3 rounded-lg px-2 py-2", e.onClick && "cursor-pointer hover:bg-white/[0.025]")} onClick={e.onClick}>
          <span className={cn("relative z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-4 ring-surface", e.iconClass)}>{e.icon}</span>
          <div className="min-w-0 flex-1">
            <div className="text-[13px] text-muted">{e.title}</div>
            <div className="mt-0.5 text-[11px] text-faint">
              {fmtDateTime(e.at)}
              {e.meta && <> · {e.meta}</>}
            </div>
            {e.body && <p className="mt-1.5 whitespace-pre-line rounded-md bg-white/[0.03] px-2.5 py-2 text-xs leading-relaxed text-muted">{e.body}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
