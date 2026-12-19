"use client";

import { z } from "zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { BusinessSelect } from "@/components/common/business-select";
import { useForm } from "@/hooks/use-form";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS } from "@/lib/constants";
import { useDb, useTable, withToast } from "@/lib/db";
import { todayISO } from "@/lib/format";
import type { Expense, Income } from "@/lib/types";
import { money, optionalText, requiredDate } from "@/lib/validation";

const expenseSchema = z.object({
  amount: money("Amount", { positive: true }),
  spent_on: requiredDate("Date"),
  category: z.string(),
  vendor: optionalText,
  description: optionalText,
  is_recurring: z.boolean(),
  project_id: optionalText,
});

export function ExpenseForm({ open, onClose, expense }: { open: boolean; onClose: () => void; expense?: Expense | null }) {
  return open ? <ExpenseInner onClose={onClose} expense={expense} /> : null;
}

function ExpenseInner({ onClose, expense }: { onClose: () => void; expense?: Expense | null }) {
  const db = useDb();
  const { data: projects = [] } = useTable("projects");
  const f = useForm(expenseSchema, {
    amount: expense ? String(expense.amount) : "",
    spent_on: expense?.spent_on ?? todayISO(),
    category: expense?.category ?? "ai_subscriptions",
    vendor: expense?.vendor ?? "",
    description: expense?.description ?? "",
    is_recurring: expense?.is_recurring ?? false,
    project_id: expense?.project_id ?? "",
  });
  const submit = f.handleSubmit(async (v) => {
    const ok = await withToast(() => (expense ? db.update("expenses", expense.id, v) : db.insert("expenses", v)), expense ? "Expense updated" : "Expense added");
    if (ok) onClose();
  });
  return (
    <Modal open onClose={onClose} title={expense ? "Edit expense" : "Add expense"} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => submit()} loading={f.submitting}>Save</Button></>}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" required error={f.errors.amount}><Input type="number" min="0.01" step="0.01" {...f.field("amount")} autoFocus /></Field>
        <Field label="Date" required error={f.errors.spent_on}><Input type="date" {...f.field("spent_on")} /></Field>
        <Field label="Category"><Select {...f.field("category")}>{EXPENSE_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
        <Field label="Vendor"><Input {...f.field("vendor")} placeholder="e.g. Vercel, Namecheap" /></Field>
        <Field label="Description" className="sm:col-span-2"><Textarea {...f.field("description")} rows={2} /></Field>
        <Field label="Linked project (optional)">
          <Select {...f.field("project_id")}><option value="">— None —</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-[13px] text-muted">
          <input type="checkbox" className="accent-[#6e79ff]" {...f.checkbox("is_recurring")} /> Monthly recurring cost
        </label>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}

const incomeSchema = z.object({
  amount: money("Amount", { positive: true }),
  received_on: requiredDate("Date"),
  category: z.string(),
  method: z.string(),
  business_id: optionalText,
  reference: optionalText,
  notes: optionalText,
});

/** Manual income that is not tied to an invoice (e.g. auto-pay subscriptions, cash jobs). Invoice payments are recorded from the invoice. */
export function IncomeForm({ open, onClose, income }: { open: boolean; onClose: () => void; income?: Income | null }) {
  return open ? <IncomeInner onClose={onClose} income={income} /> : null;
}

function IncomeInner({ onClose, income }: { onClose: () => void; income?: Income | null }) {
  const db = useDb();
  const fromInvoice = !!income?.invoice_id;
  const f = useForm(incomeSchema, {
    amount: income ? String(income.amount) : "",
    received_on: income?.received_on ?? todayISO(),
    category: income?.category ?? "maintenance",
    method: income?.method ?? "bank_transfer",
    business_id: income?.business_id ?? "",
    reference: income?.reference ?? "",
    notes: income?.notes ?? "",
  });
  const submit = f.handleSubmit(async (v) => {
    const values = fromInvoice ? { ...v, business_id: income!.business_id } : v;
    const ok = await withToast(() => (income ? db.update("income", income.id, values) : db.insert("income", values)), income ? "Income updated" : "Income added");
    if (ok) onClose();
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={income ? "Edit income" : "Add income"}
      description={fromInvoice ? "This is an invoice payment. Changing the amount updates the invoice balance." : "For money received outside an invoice. To record an invoice payment, open the invoice."}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => submit()} loading={f.submitting}>Save</Button></>}
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Amount" required error={f.errors.amount}><Input type="number" min="0.01" step="0.01" {...f.field("amount")} autoFocus /></Field>
        <Field label="Date received" required error={f.errors.received_on}><Input type="date" {...f.field("received_on")} /></Field>
        <Field label="Category"><Select {...f.field("category")}>{INCOME_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
        <Field label="Method"><Select {...f.field("method")}>{PAYMENT_METHODS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</Select></Field>
        <Field label="Client (optional)"><BusinessSelect value={f.values.business_id as string} onChange={(v) => f.set("business_id", v)} allowEmpty disabled={fromInvoice} /></Field>
        <Field label="Reference"><Input {...f.field("reference")} /></Field>
        <Field label="Notes" className="sm:col-span-2"><Textarea {...f.field("notes")} rows={2} /></Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
