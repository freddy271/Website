"use client";

import { z } from "zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { useForm } from "@/hooks/use-form";
import { INCOME_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import { useDb, withToast } from "@/lib/db";
import { money as fmtMoney, todayISO } from "@/lib/format";
import type { IncomeCategory, InvoiceSummary } from "@/lib/types";
import { money, optionalText, requiredDate } from "@/lib/validation";

export function PaymentForm({ open, onClose, invoice, defaultCategory }: { open: boolean; onClose: () => void; invoice: InvoiceSummary; defaultCategory?: IncomeCategory }) {
  return open ? <Inner onClose={onClose} invoice={invoice} defaultCategory={defaultCategory} /> : null;
}

function Inner({ onClose, invoice, defaultCategory }: { onClose: () => void; invoice: InvoiceSummary; defaultCategory?: IncomeCategory }) {
  const db = useDb();
  const balance = Number(invoice.balance);
  const schema = z.object({
    amount: money("Amount", { positive: true }).refine((v) => v <= balance + 0.001, `Amount cannot be more than the balance (${fmtMoney(balance)})`),
    received_on: requiredDate("Payment date"),
    method: z.string(),
    category: z.string(),
    reference: optionalText,
    notes: optionalText,
  });
  const f = useForm(schema, {
    amount: balance.toFixed(2),
    received_on: todayISO(),
    method: "bank_transfer",
    category: defaultCategory ?? "website_development",
    reference: "",
    notes: "",
  });
  const submit = f.handleSubmit(async (v) => {
    const ok = await withToast(async () => {
      await db.insert("income", { ...v, invoice_id: invoice.id, business_id: invoice.business_id });
      if (invoice.status === "draft") await db.update("invoices", invoice.id, { status: "sent", sent_at: new Date().toISOString() });
    }, v.amount >= balance - 0.001 ? "Payment recorded. Invoice is fully paid." : "Partial payment recorded");
    if (ok) onClose();
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={`Record payment for ${invoice.invoice_number}`}
      description={`Balance due: ${fmtMoney(balance)}. The payment is added to your income and the invoice balance updates automatically.`}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="success" onClick={() => submit()} loading={f.submitting}>Record payment</Button></>}
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount received" required error={f.errors.amount}>
          <Input type="number" min="0.01" step="0.01" {...f.field("amount")} autoFocus />
        </Field>
        <Field label="Payment date" required error={f.errors.received_on}><Input type="date" {...f.field("received_on")} /></Field>
        <Field label="Method"><Select {...f.field("method")}>{PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</Select></Field>
        <Field label="Income category"><Select {...f.field("category")}>{INCOME_CATEGORIES.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</Select></Field>
        <Field label="Reference" className="sm:col-span-2" hint="e.g. bank transfer ID or check number"><Input {...f.field("reference")} /></Field>
        <div className="flex gap-2 sm:col-span-2">
          <Button size="sm" onClick={() => f.set("amount", balance.toFixed(2))}>Full balance</Button>
          <Button size="sm" onClick={() => f.set("amount", (balance / 2).toFixed(2))}>50%</Button>
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
