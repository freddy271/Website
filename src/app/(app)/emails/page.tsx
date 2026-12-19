"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { Copy, Inbox, Info, Mail, Pencil, Plus, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { Badge, OptionBadge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/table";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader, Tabs } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { SearchInput, matches } from "@/components/ui/search";
import { RowMenu } from "@/components/ui/menu";
import { useConfirm } from "@/components/ui/confirm";
import { EmailForm } from "@/components/emails/email-form";
import { TemplateForm } from "@/components/emails/template-form";
import { BusinessLink } from "@/components/common/business-link";
import { useBusinessMap } from "@/components/common/business-select";
import { useNewParam } from "@/components/common/use-new-param";
import { EMAIL_STATUSES, TEMPLATE_CATEGORIES, optionOf } from "@/lib/constants";
import { useDb, useTable, withToast } from "@/lib/db";
import { fmtDate, fmtDateTime, pct, todayISO } from "@/lib/format";
import { inRange, monthRange } from "@/lib/metrics";
import type { Email, EmailTemplate } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function EmailsPage() {
  return <Suspense><Emails /></Suspense>;
}

function Emails() {
  const [tab, setTab] = useState<"emails" | "templates">("emails");
  const [editing, setEditing] = useState<Email | null | undefined>(undefined);
  const [useTemplate, setUseTemplate] = useState<string | null>(null);
  const { data: emails = [] } = useTable("emails");
  const { data: templates = [] } = useTable("email_templates");
  useNewParam(() => setEditing(null));

  return (
    <>
      <PageHeader
        title="Emails"
        description="Record emails you send and receive, and reuse your best templates."
        actions={<Button variant="primary" onClick={() => setEditing(null)}><Plus className="h-3.5 w-3.5" /> Record email</Button>}
      />
      <div className="mb-5 flex items-start gap-3 rounded-lg border border-active/20 bg-active/[0.05] px-4 py-3 text-xs text-[#9cc5ff]">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          Emails are recorded manually for now. <strong>Open in email app</strong> drafts the message in your own mail program. Automatic sending and inbox sync need the Gmail integration, which requires Google credentials.{" "}
          <Link href="/settings?tab=integrations" className="underline hover:text-white">See Settings → Integrations</Link>.
        </div>
      </div>
      <Tabs
        tabs={[{ value: "emails", label: "Email log", count: emails.length }, { value: "templates", label: "Templates", count: templates.length }]}
        value={tab}
        onChange={setTab}
        className="mb-5"
      />
      {tab === "emails" ? <EmailLog onEdit={setEditing} /> : <Templates onUse={(id) => setUseTemplate(id)} />}
      <EmailForm open={editing !== undefined} email={editing} onClose={() => setEditing(undefined)} />
      <EmailForm open={!!useTemplate} templateId={useTemplate ?? undefined} onClose={() => setUseTemplate(null)} />
    </>
  );
}

function EmailLog({ onEdit }: { onEdit: (e: Email) => void }) {
  const { data = [], isLoading, error } = useTable("emails");
  const businesses = useBusinessMap();
  const db = useDb();
  const confirm = useConfirm();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [direction, setDirection] = useState("");
  const today = todayISO();

  const rows = useMemo(
    () => data.filter((e) => {
      if (status && e.status !== status) return false;
      if (direction && e.direction !== direction) return false;
      const b = e.business_id ? businesses.get(e.business_id) : undefined;
      return matches(query, e.subject, e.body, e.counterpart_email, b?.name);
    }),
    [data, status, direction, query, businesses],
  );

  const month = data.filter((e) => e.direction === "sent" && e.status !== "draft" && inRange(e.sent_at, monthRange(0)));
  const sentAll = data.filter((e) => e.direction === "sent" && e.status !== "draft");
  const replied = sentAll.filter((e) => e.status === "replied").length;
  const due = data.filter((e) => e.follow_up_date && e.follow_up_date <= today && e.status !== "replied").length;

  const remove = async (e: Email) => {
    if (await confirm({ title: "Delete email record?", message: `"${e.subject}" will be permanently deleted.` })) await withToast(() => db.remove("emails", e.id), "Email deleted");
  };

  const columns: Column<Email>[] = [
    {
      key: "dir", header: "", className: "w-8",
      cell: (e) => e.direction === "sent" ? <Send className="h-3.5 w-3.5 text-pink-300" /> : <Inbox className="h-3.5 w-3.5 text-cyan-300" />,
    },
    { key: "subject", header: "Subject", sortValue: (e) => e.subject.toLowerCase(), cell: (e) => <div className="min-w-0"><div className="font-medium text-fg">{e.subject}</div><div className="truncate text-xs text-muted">{e.direction === "sent" ? "To" : "From"} {e.counterpart_email ?? "—"}</div></div> },
    { key: "business", header: "Business", sortValue: (e) => (e.business_id ? businesses.get(e.business_id)?.name : ""), cell: (e) => <BusinessLink business={e.business_id ? businesses.get(e.business_id) : undefined} /> },
    { key: "status", header: "Status", sortValue: (e) => e.status, cell: (e) => <OptionBadge options={EMAIL_STATUSES} value={e.status} /> },
    { key: "date", header: "Date", sortValue: (e) => e.sent_at, cell: (e) => <span className="whitespace-nowrap text-muted">{fmtDateTime(e.sent_at)}</span> },
    {
      key: "follow", header: "Follow-up", sortValue: (e) => e.follow_up_date,
      cell: (e) => e.follow_up_date ? <span className={cn("text-xs", e.follow_up_date < today && e.status !== "replied" ? "text-expense" : "text-muted")}>{fmtDate(e.follow_up_date)}</span> : <span className="text-faint">—</span>,
    },
    { key: "actions", header: "", className: "w-10", cell: (e) => <RowMenu items={[{ label: "Edit", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => onEdit(e) }, { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: () => remove(e) }]} /> },
  ];

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sent this month" value={month.length} icon={Send} />
        <StatCard label="Reply rate" value={pct(sentAll.length ? (replied / sentAll.length) * 100 : 0)} sub="All time" tone="revenue" />
        <StatCard label="Received" value={data.filter((e) => e.direction === "received").length} icon={Inbox} tone="active" />
        <StatCard label="Follow-ups due" value={due} tone={due ? "expense" : "default"} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <SearchInput value={query} onChange={setQuery} placeholder="Search subject, content, business…" />
          <Select value={direction} onChange={(e) => setDirection(e.target.value)} className="w-36">
            <option value="">Sent & received</option><option value="sent">Sent</option><option value="received">Received</option>
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40">
            <option value="">All statuses</option>
            {EMAIL_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </div>
        {isLoading ? <LoadingBlock /> : error ? <div className="p-4"><ErrorBlock error={error} /></div> : (
          <DataTable rows={rows} columns={columns} defaultSort={{ key: "date", dir: "desc" }} onRowClick={onEdit} empty={<EmptyState icon={Mail} title={data.length ? "No emails match" : "No emails recorded yet"} />} />
        )}
      </Card>
    </>
  );
}

function Templates({ onUse }: { onUse: (id: string) => void }) {
  const { data = [], isLoading } = useTable("email_templates");
  const db = useDb();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<EmailTemplate | null | undefined>(undefined);

  const remove = async (t: EmailTemplate) => {
    if (await confirm({ title: "Delete template?", message: `"${t.name}" will be permanently deleted. Emails already recorded are not affected.` })) await withToast(() => db.remove("email_templates", t.id), "Template deleted");
  };
  const duplicate = (t: EmailTemplate) => withToast(() => db.insert("email_templates", { name: `${t.name} (copy)`, category: t.category, subject: t.subject, body: t.body }), "Template duplicated");

  if (isLoading) return <LoadingBlock />;
  return (
    <>
      <div className="mb-4 flex justify-end"><Button onClick={() => setEditing(null)}><Plus className="h-3.5 w-3.5" /> New template</Button></div>
      {!data.length ? (
        <Card><EmptyState icon={Mail} title="No templates" action={<Button variant="primary" onClick={() => setEditing(null)}>Create template</Button>} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {data.map((t) => {
            const cat = optionOf(TEMPLATE_CATEGORIES, t.category);
            return (
              <Card key={t.id} className="flex flex-col p-4 transition-colors hover:border-line-strong">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-fg">{t.name}</div>
                    {cat && <Badge tone={cat.tone} className="mt-1.5">{cat.label}</Badge>}
                  </div>
                  <RowMenu items={[
                    { label: "Edit", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => setEditing(t) },
                    { label: "Duplicate", icon: <Copy className="h-3.5 w-3.5" />, onClick: () => duplicate(t) },
                    { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: () => remove(t) },
                  ]} />
                </div>
                <div className="mt-3 text-xs font-medium text-muted">{t.subject}</div>
                <p className="mt-2 line-clamp-5 flex-1 whitespace-pre-line text-xs leading-relaxed text-faint">{t.body}</p>
                <div className="mt-4 flex gap-2">
                  <Button size="sm" variant="primary" onClick={() => onUse(t.id)}><Send className="h-3 w-3" /> Use template</Button>
                  <Button size="sm" onClick={() => setEditing(t)}>Edit</Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
      <TemplateForm open={editing !== undefined} template={editing} onClose={() => setEditing(undefined)} />
    </>
  );
}
