"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Ban, BellRing, CircleDollarSign, Download, Eye, FileText, Pencil, Printer, Send, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { OptionBadge } from "@/components/ui/badge";
import { EmptyState, ErrorBlock, KeyValue, LoadingBlock } from "@/components/ui/misc";
import { RowMenu } from "@/components/ui/menu";
import { useConfirm } from "@/components/ui/confirm";
import { InvoiceDocument } from "@/components/invoices/invoice-document";
import { PaymentForm } from "@/components/invoices/payment-form";
import { EmailForm } from "@/components/emails/email-form";
import { BusinessLink } from "@/components/common/business-link";
import { useBusinessMap } from "@/components/common/business-select";
import { INVOICE_STATUSES, PAYMENT_METHODS, labelOf } from "@/lib/constants";
import { useDb, useSettings, useTable, withToast } from "@/lib/db";
import { fmtDate, fmtDateTime, money } from "@/lib/format";

export default function InvoicePage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const db = useDb();
  const confirm = useConfirm();
  const invoices = useTable("invoices");
  const { data: allItems = [] } = useTable("invoice_items");
  const { data: income = [] } = useTable("income");
  const { data: activity = [] } = useTable("activity_log");
  const { data: templates = [] } = useTable("email_templates");
  const { data: settings } = useSettings();
  const businesses = useBusinessMap();
  const [payOpen, setPayOpen] = useState(false);
  const [reminderOpen, setReminderOpen] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);

  const inv = invoices.data?.find((i) => i.id === id);
  if (invoices.isLoading) return <LoadingBlock />;
  if (invoices.error) return <ErrorBlock error={invoices.error} />;
  if (!inv) return <EmptyState icon={FileText} title="Invoice not found" action={<Button onClick={() => router.push("/invoices")}>Back to invoices</Button>} />;

  const items = allItems.filter((i) => i.invoice_id === id);
  const payments = income.filter((p) => p.invoice_id === id).sort((a, b) => a.received_on.localeCompare(b.received_on));
  const business = businesses.get(inv.business_id);
  const history = activity.filter((a) => a.invoice_id === id);
  const reminderTpl = templates.find((t) => t.category === "payment_reminder");
  const docProps = { invoice: inv, items, business, settings, payments };
  const canPay = Number(inv.balance) > 0 && inv.status !== "cancelled";

  const setStatus = (values: Record<string, unknown>, msg: string) => withToast(() => db.update("invoices", inv.id, values), msg);

  const downloadPdf = async () => {
    setPdfBusy(true);
    await withToast(async () => {
      const { downloadInvoicePdf } = await import("@/components/invoices/invoice-pdf");
      await downloadInvoicePdf(docProps);
    });
    setPdfBusy(false);
  };

  const removePayment = async (pid: string, amount: number) => {
    if (await confirm({ title: "Delete payment?", message: `The ${money(amount)} payment is removed from your income and the invoice balance goes back up.` }))
      await withToast(() => db.remove("income", pid), "Payment deleted");
  };

  const remove = async () => {
    const msg = payments.length
      ? `This invoice has ${payments.length} recorded payment(s) totaling ${money(inv.amount_paid)}. Deleting it also deletes those payments from your income. Consider cancelling instead.`
      : "The invoice and its line items are permanently deleted.";
    if (await confirm({ title: `Delete ${inv.invoice_number}?`, message: msg })) {
      const ok = await withToast(() => db.remove("invoices", inv.id), "Invoice deleted");
      if (ok) router.push("/invoices");
    }
  };

  return (
    <>
      <div className="no-print">
        <Link href="/invoices" className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted hover:text-fg"><ArrowLeft className="h-3.5 w-3.5" /> Invoices</Link>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-semibold tracking-tight">{inv.invoice_number}</h1>
              <OptionBadge options={INVOICE_STATUSES} value={inv.effective_status} />
            </div>
            <div className="mt-1 text-xs text-muted">
              <BusinessLink business={business} /> · {money(inv.total)} · Due {fmtDate(inv.due_date)}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canPay && <Button variant="success" onClick={() => setPayOpen(true)}><CircleDollarSign className="h-3.5 w-3.5" /> Record payment</Button>}
            {inv.status === "draft" && <Button variant="primary" onClick={() => setStatus({ status: "sent", sent_at: new Date().toISOString() }, "Marked as sent")}><Send className="h-3.5 w-3.5" /> Mark as sent</Button>}
            <Button onClick={downloadPdf} loading={pdfBusy}><Download className="h-3.5 w-3.5" /> PDF</Button>
            <Button onClick={() => window.print()}><Printer className="h-3.5 w-3.5" /> Print</Button>
            <RowMenu
              items={[
                { label: "Edit invoice", icon: <Pencil className="h-3.5 w-3.5" />, onClick: () => router.push(`/invoices/${inv.id}/edit`) },
                canPay && inv.status !== "draft" && { label: "Send payment reminder", icon: <BellRing className="h-3.5 w-3.5" />, onClick: () => setReminderOpen(true) },
                inv.status === "sent" && { label: "Mark as viewed", icon: <Eye className="h-3.5 w-3.5" />, onClick: () => setStatus({ status: "viewed", viewed_at: new Date().toISOString() }, "Marked as viewed") },
                inv.status !== "draft" && inv.status !== "cancelled" && !payments.length && { label: "Back to draft", icon: <Undo2 className="h-3.5 w-3.5" />, onClick: () => setStatus({ status: "draft", sent_at: null, viewed_at: null }, "Moved back to draft") },
                inv.status !== "cancelled" ? { label: "Cancel invoice", icon: <Ban className="h-3.5 w-3.5" />, onClick: async () => { if (await confirm({ title: "Cancel invoice?", message: "The invoice stays on record but no longer counts as money owed.", confirmLabel: "Cancel invoice" })) setStatus({ status: "cancelled" }, "Invoice cancelled"); } }
                  : { label: "Restore invoice", icon: <Undo2 className="h-3.5 w-3.5" />, onClick: () => setStatus({ status: "sent" }, "Invoice restored") },
                { label: "Delete", icon: <Trash2 className="h-3.5 w-3.5" />, danger: true, onClick: remove },
              ]}
            />
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <div className="overflow-x-auto rounded-xl bg-[#1a1a1e] p-4 print:bg-white print:p-0 sm:p-8">
          <InvoiceDocument {...docProps} />
        </div>
        <div className="no-print space-y-6">
          <Card>
            <CardHeader title="Balance" />
            <CardBody className="divide-y divide-line/60">
              <KeyValue label="Total">{money(inv.total)}</KeyValue>
              <KeyValue label="Paid"><span className="text-revenue">{money(inv.amount_paid)}</span></KeyValue>
              <KeyValue label="Balance"><span className={Number(inv.balance) > 0 && inv.status !== "cancelled" ? "font-semibold text-expense" : "text-fg"}>{money(inv.status === "cancelled" ? 0 : inv.balance)}</span></KeyValue>
              {inv.sent_at && <KeyValue label="Sent">{fmtDate(inv.sent_at)}</KeyValue>}
              {inv.viewed_at && <KeyValue label="Viewed">{fmtDate(inv.viewed_at)}</KeyValue>}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Payments" action={canPay && <Button size="sm" variant="ghost" onClick={() => setPayOpen(true)}>+ Add</Button>} />
            <CardBody className="space-y-1">
              {payments.length ? payments.map((p) => (
                <div key={p.id} className="group flex items-center justify-between rounded-md px-2 py-1.5 text-[13px] hover:bg-white/[0.03]">
                  <div>
                    <div className="font-medium text-revenue">{money(p.amount)}</div>
                    <div className="text-[11px] text-muted">{fmtDate(p.received_on)} · {labelOf(PAYMENT_METHODS, p.method)}</div>
                  </div>
                  <button type="button" onClick={() => removePayment(p.id, Number(p.amount))} className="text-faint opacity-0 hover:text-expense group-hover:opacity-100" aria-label="Delete payment"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              )) : <p className="text-xs text-faint">No payments recorded yet.</p>}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Invoice history" />
            <CardBody>
              {!history.length && <p className="text-xs text-faint">No history yet.</p>}
              <ol className="space-y-3">
                {history
                  .map((h) => (
                    <li key={h.id} className="flex gap-2.5 text-xs">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                      <div><div className="text-muted">{h.title}</div><div className="text-faint">{fmtDateTime(h.occurred_at)}</div></div>
                    </li>
                  ))}
              </ol>
            </CardBody>
          </Card>
        </div>
      </div>

      <PaymentForm open={payOpen} invoice={inv} defaultCategory={items[0]?.category} onClose={() => setPayOpen(false)} />
      <EmailForm
        open={reminderOpen}
        businessId={inv.business_id}
        templateId={reminderTpl?.id}
        extraVars={{ invoice_number: inv.invoice_number, amount_due: money(inv.balance), due_date: fmtDate(inv.due_date) }}
        onClose={() => setReminderOpen(false)}
      />
    </>
  );
}
