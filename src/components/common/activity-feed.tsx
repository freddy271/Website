"use client";

import Link from "next/link";
import { ArrowRightLeft, CircleDollarSign, FileText, FolderKanban, Gauge, Mail, Phone, Sparkles, UserCheck } from "lucide-react";
import { fromNow, money } from "@/lib/format";
import type { Activity } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICON: Record<string, { icon: typeof Phone; cls: string }> = {
  call: { icon: Phone, cls: "bg-active/15 text-active" },
  email: { icon: Mail, cls: "bg-pink-400/15 text-pink-300" },
  payment: { icon: CircleDollarSign, cls: "bg-revenue/15 text-revenue" },
  lead_created: { icon: Sparkles, cls: "bg-brand/15 text-[#a2a9ff]" },
  stage_changed: { icon: ArrowRightLeft, cls: "bg-white/5 text-muted" },
  client_converted: { icon: UserCheck, cls: "bg-revenue/15 text-revenue" },
  project_created: { icon: FolderKanban, cls: "bg-active/15 text-active" },
  project_status: { icon: FolderKanban, cls: "bg-active/15 text-active" },
  invoice_created: { icon: FileText, cls: "bg-white/5 text-muted" },
  invoice_status: { icon: FileText, cls: "bg-white/5 text-muted" },
  website_audit: { icon: Gauge, cls: "bg-warn/15 text-warn" },
};

function hrefFor(a: Activity) {
  if (a.invoice_id && (a.kind.startsWith("invoice") || a.kind === "payment")) return `/invoices/${a.invoice_id}`;
  if (a.project_id) return `/projects/${a.project_id}`;
  if (a.business_id) return `/leads/${a.business_id}`;
  return null;
}

export function ActivityFeed({ items }: { items: Activity[] }) {
  if (!items.length) return <p className="py-8 text-center text-xs text-faint">No activity yet.</p>;
  return (
    <ul className="space-y-0.5">
      {items.map((a) => {
        const meta = ICON[a.kind] ?? { icon: Sparkles, cls: "bg-white/5 text-muted" };
        const href = hrefFor(a);
        const body = (
          <div className="flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-white/[0.03]">
            <span className={cn("mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md", meta.cls)}><meta.icon className="h-3.5 w-3.5" /></span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] text-fg">{a.title}</div>
              <div className="text-[11px] text-faint">{fromNow(a.occurred_at)}</div>
            </div>
            {a.amount ? <span className="text-[13px] font-medium text-revenue tabular">+{money(a.amount)}</span> : null}
          </div>
        );
        return <li key={a.id}>{href ? <Link href={href}>{body}</Link> : body}</li>;
      })}
    </ul>
  );
}
