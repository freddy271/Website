"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { addDays, format, parseISO } from "date-fns";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { BusinessSelect, useBusinessMap } from "@/components/common/business-select";
import { INCOME_CATEGORIES } from "@/lib/constants";
import { useDb, useSettings, useTable, withToast } from "@/lib/db";
import { money, todayISO } from "@/lib/format";
import { supabase } from "@/lib/supabase";
import type { IncomeCategory, InvoiceItem, InvoiceSummary } from "@/lib/types";

interface Line { key: string; description: string; quantity: string; unit_price: string; category: IncomeCategory }
const newLine = (category: IncomeCategory = "website_development"): Line => ({ key: crypto.randomUUID(), description: "", quantity: "1", unit_price: "", category });

export function InvoiceEditor({ invoice, items, defaultBusiness, defaultProject }: { invoice?: InvoiceSummary; items?: InvoiceItem[]; defaultBusiness?: string; defaultProject?: string }) {
  const router = useRouter();
  const db = useDb();
  const { data: settings } = useSettings();
  const { data: projects = [] } = useTable("projects");
  const businesses = useBusinessMap();

  const terms = settings?.payment_terms_days ?? 14;
  const [businessId, setBusinessId] = useState(invoice?.business_id ?? defaultBusiness ?? "");
  const [projectId, setProjectId] = useState(invoice?.project_id ?? defaultProject ?? "");
  const [number, setNumber] = useState(invoice?.invoice_number ?? "");
  const [issueDate, setIssueDate] = useState(invoice?.issue_date ?? todayISO());
  const [dueDate, setDueDate] = useState(invoice?.due_date ?? format(addDays(new Date(), terms), "yyyy-MM-dd"));
  const [taxRate, setTaxRate] = useState(invoice ? String(invoice.tax_rate) : settings ? String(settings.tax_rate) : "0");
  const [notes, setNotes] = useState(invoice?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(() => {
    if (items?.length) return items.map((i) => ({ key: i.id, description: i.description, quantity: String(i.quantity), unit_price: String(i.unit_price), category: i.category }));
    const p = projects.find((x) => x.id === defaultProject);
    return [p ? { ...newLine(), description: `${p.name}: website design & development`, unit_price: String(p.price) } : newLine()];
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const businessProjects = projects.filter((p) => p.business_id === businessId);
  const subtotal = useMemo(() => lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unit_price) || 0), 0), [lines]);
  const tax = Math.round(subtotal * (Number(taxRate) || 0)) / 100;
  const nextNumber = settings ? `${settings.invoice_prefix}${settings.next_invoice_number}` : "";

  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const validate = () => {
    const e: Record<string, string> = {};
    if (!businessId) e.business = "Choose a client";
    if (!issueDate) e.issue = "Invoice date is required";
    if (!dueDate) e.due = "Due date is required";
    if (issueDate && dueDate && dueDate < issueDate) e.due = "Due date must be on or after the invoice date";
    const tr = Number(taxRate);
    if (!Number.isFinite(tr) || tr < 0 || tr > 100) e.tax = "Tax must be between 0 and 100";
    if (!lines.length) e.lines = "Add at least one line item";
    lines.forEach((l, i) => {
      if (!l.description.trim()) e[`d${i}`] = "Required";
      if (!(Number(l.quantity) > 0)) e[`q${i}`] = "> 0";
      if (l.unit_price === "" || !(Number(l.unit_price) >= 0)) e[`p${i}`] = "Required";
    });
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async (markSent: boolean) => {
    if (!validate()) return;
    setSaving(true);
    let id = invoice?.id;
    const ok = await withToast(async () => {
      const values: Record<string, unknown> = {
        business_id: businessId, project_id: projectId || null, issue_date: issueDate, due_date: dueDate, tax_rate: Number(taxRate), notes: notes.trim() || null,
      };
      if (markSent && (!invoice || invoice.status === "draft")) Object.assign(values, { status: "sent", sent_at: new Date().toISOString() });
      if (invoice) {
        if (number.trim()) values.invoice_number = number.trim();
        await db.update("invoices", invoice.id, values);
        const { error } = await supabase().from("invoice_items").delete().eq("invoice_id", invoice.id);
        if (error) throw new Error(error.message);
      } else {
        let invoiceNumber = number.trim();
        if (!invoiceNumber) {
          const { data, error } = await supabase().rpc("next_invoice_number");
          if (error) throw new Error(error.message);
          invoiceNumber = data as string;
        }
        const created = await db.insert<{ id: string }>("invoices", { ...values, invoice_number: invoiceNumber });
        id = created.id;
      }
      await db.insertMany(
        "invoice_items",
        lines.map((l, position) => ({ invoice_id: id, description: l.description.trim(), quantity: Number(l.quantity), unit_price: Number(l.unit_price), category: l.category, position })),
      );
    }, invoice ? "Invoice saved" : markSent ? "Invoice created and marked as sent" : "Draft invoice created");
    setSaving(false);
    if (ok && id) router.push(`/invoices/${id}`);
  };

  return (
    <>
      <Link href={invoice ? `/invoices/${invoice.id}` : "/invoices"} className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg"><ArrowLeft className="h-3.5 w-3.5" /> {invoice ? invoice.invoice_number : "Invoices"}</Link>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-xl font-semibold tracking-tight">{invoice ? `Edit ${invoice.invoice_number}` : "New invoice"}</h1>
        <div className="flex gap-2">
          <Button onClick={() => router.back()}>Cancel</Button>
          <Button onClick={() => save(false)} loading={saving}>{invoice ? "Save" : "Save as draft"}</Button>
          {(!invoice || invoice.status === "draft") && <Button variant="primary" onClick={() => save(true)} loading={saving}>Save & mark as sent</Button>}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Client & dates" />
            <CardBody className="grid gap-4 sm:grid-cols-2">
              <Field label="Client" required error={errors.business}>
                <BusinessSelect value={businessId} onChange={(v) => { setBusinessId(v); setProjectId(""); }} invalid={!!errors.business} />
              </Field>
              <Field label="Project (optional)">
                <Select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                  <option value="">— None —</option>
                  {businessProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </Field>
              <Field label="Invoice number" hint={invoice ? undefined : `Leave empty to use the next number automatically (${nextNumber})`}>
                <Input value={number} onChange={(e) => setNumber(e.target.value)} placeholder={invoice ? undefined : nextNumber} />
              </Field>
              <Field label="Tax rate (%)" error={errors.tax}><Input type="number" min="0" max="100" step="0.01" value={taxRate} onChange={(e) => setTaxRate(e.target.value)} /></Field>
              <Field label="Invoice date" required error={errors.issue}>
                <Input type="date" value={issueDate} onChange={(e) => { setIssueDate(e.target.value); if (e.target.value && !invoice) setDueDate(format(addDays(parseISO(e.target.value), terms), "yyyy-MM-dd")); }} />
              </Field>
              <Field label="Due date" required error={errors.due}><Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></Field>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Line items" description="Category decides how payments show up in your financial reports." />
            <CardBody>
              <div className="hidden grid-cols-[1fr_150px_70px_110px_100px_32px] gap-2 px-1 pb-2 text-[11px] font-medium uppercase tracking-wide text-faint md:grid">
                <span>Description</span><span>Category</span><span className="text-right">Qty</span><span className="text-right">Unit price</span><span className="text-right">Amount</span><span />
              </div>
              <div className="space-y-2">
                {lines.map((l, i) => (
                  <div key={l.key} className="grid grid-cols-2 gap-2 rounded-lg border border-line p-2 md:grid-cols-[1fr_150px_70px_110px_100px_32px] md:border-0 md:p-0">
                    <Input className="col-span-2 md:col-span-1" value={l.description} onChange={(e) => update(l.key, { description: e.target.value })} placeholder="e.g. 5-page website design & development" invalid={!!errors[`d${i}`]} />
                    <Select className="col-span-2 md:col-span-1" value={l.category} onChange={(e) => update(l.key, { category: e.target.value as IncomeCategory })}>
                      {INCOME_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </Select>
                    <Input type="number" min="0" step="0.5" className="text-right" value={l.quantity} onChange={(e) => update(l.key, { quantity: e.target.value })} invalid={!!errors[`q${i}`]} />
                    <Input type="number" min="0" step="1" className="text-right" value={l.unit_price} onChange={(e) => update(l.key, { unit_price: e.target.value })} placeholder="0.00" invalid={!!errors[`p${i}`]} />
                    <div className="flex items-center justify-end text-[13px] font-medium tabular">{money((Number(l.quantity) || 0) * (Number(l.unit_price) || 0))}</div>
                    <button type="button" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} disabled={lines.length === 1} className="flex items-center justify-center text-faint hover:text-expense disabled:opacity-30" aria-label="Remove line">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              {errors.lines && <p className="mt-2 text-xs text-expense">{errors.lines}</p>}
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" onClick={() => setLines((ls) => [...ls, newLine()])}><Plus className="h-3 w-3" /> Add line</Button>
                <Button size="sm" variant="ghost" onClick={() => setLines((ls) => [...ls, { ...newLine("maintenance"), description: "Website maintenance (monthly)", unit_price: "79" }])}>+ Maintenance</Button>
                <Button size="sm" variant="ghost" onClick={() => setLines((ls) => [...ls, { ...newLine("hosting"), description: "Managed hosting (monthly)", unit_price: "25" }])}>+ Hosting</Button>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Notes" description="Shown on the invoice (e.g. payment terms or a thank-you)." />
            <CardBody><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder={`Payment due within ${terms} days. Thank you for your business!`} /></CardBody>
          </Card>
        </div>

        <Card className="h-fit lg:sticky lg:top-20">
          <CardHeader title="Summary" />
          <CardBody className="space-y-2 text-[13px]">
            <div className="text-xs text-muted">{businessId ? businesses.get(businessId)?.name : "No client selected"}</div>
            <div className="flex justify-between text-muted"><span>Subtotal</span><span className="tabular">{money(subtotal)}</span></div>
            <div className="flex justify-between text-muted"><span>Tax ({Number(taxRate) || 0}%)</span><span className="tabular">{money(tax)}</span></div>
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold"><span>Total</span><span className="tabular">{money(subtotal + tax)}</span></div>
            {invoice && Number(invoice.amount_paid) > 0 && (
              <p className="rounded-md bg-warn/10 px-2 py-1.5 text-xs text-warn">{money(invoice.amount_paid)} has already been paid on this invoice.</p>
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
