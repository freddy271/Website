"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, CheckSquare, ExternalLink, FileText, FolderKanban, Globe, Mail, MapPin, Pencil, Phone, Plus, Trash2, UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge, OptionBadge } from "@/components/ui/badge";
import { Select } from "@/components/ui/input";
import { Avatar, EmptyState, ErrorBlock, KeyValue, LoadingBlock, Progress, Tabs } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { RowMenu } from "@/components/ui/menu";
import { useConfirm } from "@/components/ui/confirm";
import { Timeline } from "@/components/common/timeline";
import { AuditCard } from "@/components/audit/audit-card";
import { BusinessForm } from "./business-form";
import { ConvertDialog } from "./convert-dialog";
import { ServiceForm } from "./service-form";
import { CallForm } from "@/components/calls/call-form";
import { EmailForm } from "@/components/emails/email-form";
import { TaskForm } from "@/components/tasks/task-form";
import { TaskRow } from "@/components/tasks/task-row";
import {
  BILLING_OPTIONS, CALL_OUTCOMES, CLIENT_STATUSES, EMAIL_STATUSES, INCOME_CATEGORIES, INVOICE_STATUSES, PROJECT_STATUSES, STAGES, labelOf,
} from "@/lib/constants";
import { useDb, useTable, withToast } from "@/lib/db";
import { fmtDate, fmtDateTime, money } from "@/lib/format";
import { clientFinancials, projectProgress, serviceIsActive } from "@/lib/metrics";
import type { Call, ClientService, Email, Stage, Task } from "@/lib/types";

type Tab = "timeline" | "calls" | "emails" | "tasks" | "projects" | "invoices" | "services";

export function BusinessProfile({ id }: { id: string }) {
  const router = useRouter();
  const db = useDb();
  const confirm = useConfirm();
  const businesses = useTable("businesses");
  const { data: calls = [] } = useTable("calls");
  const { data: emails = [] } = useTable("emails");
  const { data: tasks = [] } = useTable("tasks");
  const { data: activity = [] } = useTable("activity_log");
  const { data: projects = [] } = useTable("projects");
  const { data: checklist = [] } = useTable("project_checklist_items");
  const { data: invoices = [] } = useTable("invoices");
  const { data: income = [] } = useTable("income");
  const { data: services = [] } = useTable("client_services");

  const b = businesses.data?.find((x) => x.id === id);
  const isClient = !!b?.client_status;
  const [tab, setTab] = useState<Tab>("timeline");
  const [editOpen, setEditOpen] = useState(false);
  const [convertOpen, setConvertOpen] = useState(false);
  const [call, setCall] = useState<Call | null | undefined>(undefined);
  const [email, setEmail] = useState<Email | null | undefined>(undefined);
  const [task, setTask] = useState<Task | null | undefined>(undefined);
  const [service, setService] = useState<ClientService | null | undefined>(undefined);

  const mine = useMemo(
    () => ({
      calls: calls.filter((c) => c.business_id === id),
      emails: emails.filter((e) => e.business_id === id),
      tasks: tasks.filter((t) => t.business_id === id).sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.due_date ?? "9").localeCompare(b.due_date ?? "9")),
      activity: activity.filter((a) => a.business_id === id),
      projects: projects.filter((p) => p.business_id === id),
      invoices: invoices.filter((i) => i.business_id === id),
      services: services.filter((s) => s.business_id === id),
      payments: income.filter((i) => i.business_id === id),
    }),
    [id, calls, emails, tasks, activity, projects, invoices, services, income],
  );

  if (businesses.isLoading) return <LoadingBlock />;
  if (businesses.error) return <ErrorBlock error={businesses.error} />;
  if (!b) {
    return (
      <EmptyState
        icon={UserCheck}
        title="Business not found"
        description="It may have been deleted."
        action={<Button onClick={() => router.push("/leads")}>Back to leads</Button>}
      />
    );
  }

  const fin = clientFinancials(id, invoices, income, services);
  const openTasks = mine.tasks.filter((t) => t.status !== "done").length;

  const remove = async () => {
    const counts = `${mine.calls.length} calls, ${mine.emails.length} emails, ${mine.projects.length} projects, ${mine.invoices.length} invoices and ${mine.payments.length} payments`;
    if (await confirm({ title: `Delete ${b.name}?`, message: `This permanently deletes the business and its ${counts}. This cannot be undone.` })) {
      const ok = await withToast(() => db.remove("businesses", b.id), "Deleted");
      if (ok) router.push(isClient ? "/clients" : "/leads");
    }
  };

  const tabs: { value: Tab; label: string; count?: number }[] = [
    { value: "timeline", label: "History" },
    { value: "calls", label: "Calls", count: mine.calls.length },
    { value: "emails", label: "Emails", count: mine.emails.length },
    { value: "tasks", label: "Tasks", count: openTasks },
    ...(isClient || mine.projects.length ? [{ value: "projects" as Tab, label: "Projects", count: mine.projects.length }] : []),
    ...(isClient || mine.invoices.length ? [{ value: "invoices" as Tab, label: "Invoices", count: mine.invoices.length }] : []),
    ...(isClient ? [{ value: "services" as Tab, label: "Services", count: mine.services.length }] : []),
  ];

  return (
    <>
      <Link href={isClient ? "/clients" : "/leads"} className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg">
        <ArrowLeft className="h-3.5 w-3.5" /> {isClient ? "Clients" : "Leads"}
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar name={b.name} className="h-11 w-11 rounded-xl text-sm" />
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{b.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
              {isClient ? <OptionBadge options={CLIENT_STATUSES} value={b.client_status} /> : <OptionBadge options={STAGES} value={b.stage} />}
              {b.category && <span>{b.category}</span>}
              {b.city && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{b.city}</span>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setCall(null)}><Phone className="h-3.5 w-3.5" /> Log call</Button>
          <Button onClick={() => setEmail(null)}><Mail className="h-3.5 w-3.5" /> Record email</Button>
          <Button onClick={() => setTask(null)}><CheckSquare className="h-3.5 w-3.5" /> Add task</Button>
          {isClient ? (
            <Link href={`/invoices/new?business=${b.id}`}><Button variant="primary"><FileText className="h-3.5 w-3.5" /> New invoice</Button></Link>
          ) : (
            <Button variant="success" onClick={() => setConvertOpen(true)}><UserCheck className="h-3.5 w-3.5" /> Convert to client</Button>
          )}
          <RowMenu
            items={[
              { label: "Edit details", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => setEditOpen(true) },
              { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: remove },
            ]}
          />
        </div>
      </div>

      {isClient && (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <StatCard label="Total paid" value={money(fin.totalPaid)} tone="revenue" />
          <StatCard label="Outstanding balance" value={money(fin.outstanding)} tone={fin.outstanding > 0 ? "expense" : "default"} />
          <StatCard label="Recurring / month" value={money(fin.mrr)} tone="brand" />
          <StatCard label="Projects" value={mine.projects.length} sub={`${mine.projects.filter((p) => !["completed", "delivered"].includes(p.status)).length} active`} tone="active" />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Details" action={<Button size="sm" variant="ghost" onClick={() => setEditOpen(true)}><Pencil className="h-3 w-3" /> Edit</Button>} />
            <CardBody className="divide-y divide-line/60">
              <KeyValue label="Contact">{b.contact_name}</KeyValue>
              <KeyValue label="Phone">{b.phone ? <a className="hover:text-[#a2a9ff]" href={`tel:${b.phone}`}>{b.phone}</a> : null}</KeyValue>
              <KeyValue label="Email">{b.email ? <a className="hover:text-[#a2a9ff]" href={`mailto:${b.email}`}>{b.email}</a> : null}</KeyValue>
              <KeyValue label="Address">{[b.address, b.city].filter(Boolean).join(", ") || null}</KeyValue>
              <KeyValue label="Website">
                {b.website ? (
                  <a className="inline-flex items-center gap-1 hover:text-[#a2a9ff]" href={b.website} target="_blank" rel="noreferrer">
                    {b.website.replace(/^https?:\/\//, "")} <ExternalLink className="h-3 w-3" />
                  </a>
                ) : <Badge tone="amber" dot={false}>No website</Badge>}
              </KeyValue>
              {[["Facebook", b.facebook], ["Instagram", b.instagram], ["LinkedIn", b.linkedin], ["Other", b.other_social]].filter(([, v]) => v).map(([label, v]) => (
                <KeyValue key={label} label={label!}>
                  <a className="inline-flex items-center gap-1 hover:text-[#a2a9ff]" href={v!} target="_blank" rel="noreferrer"><Globe className="h-3 w-3" /> Open</a>
                </KeyValue>
              ))}
              {b.google_maps_url && (
                <KeyValue label="Google">
                  <a className="inline-flex items-center gap-1 hover:text-[#a2a9ff]" href={b.google_maps_url} target="_blank" rel="noreferrer">
                    {b.google_rating != null ? `★ ${b.google_rating} (${b.google_review_count ?? 0})` : "Maps listing"} <ExternalLink className="h-3 w-3" />
                  </a>
                </KeyValue>
              )}
              <KeyValue label="Lead source">{b.lead_source}</KeyValue>
              <KeyValue label="Estimated value">{money(b.estimated_value)}</KeyValue>
              <KeyValue label="Date added">{fmtDate(b.created_at)}</KeyValue>
              {isClient && <KeyValue label="Client since">{fmtDate(b.client_since)}</KeyValue>}
              {b.lost_reason && <KeyValue label="Lost reason">{b.lost_reason}</KeyValue>}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={isClient ? "Status" : "Pipeline stage"} />
            <CardBody className="space-y-3">
              <Select value={b.stage} onChange={(e) => withToast(() => db.update("businesses", b.id, { stage: e.target.value as Stage }), "Stage updated")}>
                {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
              {isClient && (
                <Select value={b.client_status ?? ""} onChange={(e) => withToast(() => db.update("businesses", b.id, { client_status: e.target.value }), "Client status updated")}>
                  {CLIENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                </Select>
              )}
              <p className="text-xs text-faint">In this stage since {fmtDate(b.stage_changed_at)}</p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Notes" />
            <CardBody>
              <p className="whitespace-pre-line text-[13px] leading-relaxed text-muted">{b.notes || "No notes yet."}</p>
            </CardBody>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
        {!isClient && <AuditCard business={b} />}
        <Card className="min-w-0">
          <Tabs tabs={tabs} value={tab} onChange={setTab} className="px-2" />
          <div className="p-3">
            {tab === "timeline" && <Timeline calls={mine.calls} emails={mine.emails} activity={mine.activity} onCallClick={setCall} onEmailClick={setEmail} />}

            {tab === "calls" && (
              <ListOrEmpty empty={!mine.calls.length} icon={Phone} title="No calls logged" action={<Button size="sm" onClick={() => setCall(null)}><Plus className="h-3 w-3" /> Log call</Button>}>
                {mine.calls.map((c) => (
                  <Row key={c.id} onClick={() => setCall(c)}>
                    <div className="flex flex-wrap items-center gap-2">
                      <OptionBadge options={CALL_OUTCOMES} value={c.outcome} />
                      <span className="text-xs text-muted">{fmtDateTime(c.called_at)} · {c.duration_minutes} min</span>
                      {c.follow_up_date && <span className="text-xs text-warn">Follow up {fmtDate(c.follow_up_date)}</span>}
                    </div>
                    {c.notes && <p className="mt-1 text-xs text-muted">{c.notes}</p>}
                  </Row>
                ))}
              </ListOrEmpty>
            )}

            {tab === "emails" && (
              <ListOrEmpty empty={!mine.emails.length} icon={Mail} title="No emails recorded" action={<Button size="sm" onClick={() => setEmail(null)}><Plus className="h-3 w-3" /> Record email</Button>}>
                {mine.emails.map((e) => (
                  <Row key={e.id} onClick={() => setEmail(e)}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-fg">{e.subject}</span>
                      <OptionBadge options={EMAIL_STATUSES} value={e.status} />
                    </div>
                    <div className="mt-0.5 text-xs text-muted">{e.direction === "sent" ? "To" : "From"} {e.counterpart_email ?? "—"} · {fmtDateTime(e.sent_at)}</div>
                  </Row>
                ))}
              </ListOrEmpty>
            )}

            {tab === "tasks" && (
              <ListOrEmpty empty={!mine.tasks.length} icon={CheckSquare} title="No tasks" action={<Button size="sm" onClick={() => setTask(null)}><Plus className="h-3 w-3" /> Add task</Button>}>
                {mine.tasks.map((t) => <TaskRow key={t.id} task={t} onEdit={setTask} showBusiness={false} />)}
              </ListOrEmpty>
            )}

            {tab === "projects" && (
              <ListOrEmpty empty={!mine.projects.length} icon={FolderKanban} title="No projects" action={<Link href={`/projects?new=${b.id}`}><Button size="sm"><Plus className="h-3 w-3" /> New project</Button></Link>}>
                {mine.projects.map((p) => {
                  const progress = projectProgress(p, checklist);
                  return (
                    <Row key={p.id} onClick={() => router.push(`/projects/${p.id}`)}>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium text-fg">{p.name}</span>
                        <OptionBadge options={PROJECT_STATUSES} value={p.status} />
                      </div>
                      <div className="mt-2 flex items-center gap-3">
                        <Progress value={progress} tone={progress === 100 ? "green" : "blue"} />
                        <span className="w-10 text-right text-xs text-muted tabular">{progress}%</span>
                      </div>
                      <div className="mt-1 text-xs text-muted">{money(p.price)} · Deadline {fmtDate(p.deadline)}</div>
                    </Row>
                  );
                })}
              </ListOrEmpty>
            )}

            {tab === "invoices" && (
              <ListOrEmpty empty={!mine.invoices.length} icon={FileText} title="No invoices" action={<Link href={`/invoices/new?business=${b.id}`}><Button size="sm"><Plus className="h-3 w-3" /> New invoice</Button></Link>}>
                {mine.invoices.map((i) => (
                  <Row key={i.id} onClick={() => router.push(`/invoices/${i.id}`)}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-fg">{i.invoice_number}</span>
                      <OptionBadge options={INVOICE_STATUSES} value={i.effective_status} />
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-muted">
                      <span>Issued {fmtDate(i.issue_date)}</span>
                      <span>Due {fmtDate(i.due_date)}</span>
                      <span>Total {money(i.total)}</span>
                      <span className={Number(i.balance) > 0 ? "text-expense" : "text-revenue"}>Balance {money(i.balance)}</span>
                    </div>
                  </Row>
                ))}
              </ListOrEmpty>
            )}

            {tab === "services" && (
              <ListOrEmpty empty={!mine.services.length} icon={FolderKanban} title="No services recorded" action={<Button size="sm" onClick={() => setService(null)}><Plus className="h-3 w-3" /> Add service</Button>}>
                <div className="mb-2 flex justify-end"><Button size="sm" onClick={() => setService(null)}><Plus className="h-3 w-3" /> Add service</Button></div>
                {mine.services.map((s) => (
                  <Row key={s.id} onClick={() => setService(s)}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-fg">{s.name}</span>
                      <span className="font-medium tabular">{money(s.price)}{s.billing === "monthly" ? "/mo" : s.billing === "yearly" ? "/yr" : ""}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span>{labelOf(INCOME_CATEGORIES, s.category)}</span>·<span>{labelOf(BILLING_OPTIONS, s.billing)}</span>·<span>Since {fmtDate(s.start_date)}</span>
                      {serviceIsActive(s) ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Ended</Badge>}
                    </div>
                  </Row>
                ))}
              </ListOrEmpty>
            )}
          </div>
        </Card>
        </div>
      </div>

      <BusinessForm open={editOpen} business={b} onClose={() => setEditOpen(false)} />
      <ConvertDialog open={convertOpen} business={b} onClose={() => setConvertOpen(false)} />
      <CallForm open={call !== undefined} call={call} businessId={b.id} onClose={() => setCall(undefined)} />
      <EmailForm open={email !== undefined} email={email} businessId={b.id} onClose={() => setEmail(undefined)} />
      <TaskForm open={task !== undefined} task={task} businessId={b.id} defaultKind="follow_up" onClose={() => setTask(undefined)} />
      <ServiceForm open={service !== undefined} service={service} businessId={b.id} onClose={() => setService(undefined)} />
    </>
  );
}

function Row({ children, onClick }: { children: React.ReactNode; onClick?: () => void }) {
  return (
    <div onClick={onClick} className="cursor-pointer rounded-lg border border-transparent px-3 py-2.5 transition-colors hover:border-line hover:bg-white/[0.02]">
      {children}
    </div>
  );
}

function ListOrEmpty({ empty, icon, title, action, children }: { empty: boolean; icon: typeof Phone; title: string; action?: React.ReactNode; children: React.ReactNode }) {
  if (empty) return <EmptyState icon={icon} title={title} action={action} />;
  return <div className="space-y-1">{children}</div>;
}
