"use client";

import { z } from "zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { useForm } from "@/hooks/use-form";
import { BILLING_OPTIONS, INCOME_CATEGORIES } from "@/lib/constants";
import { useDb, withToast } from "@/lib/db";
import { todayISO } from "@/lib/format";
import type { ClientService } from "@/lib/types";
import { money, optionalDate, requiredDate, requiredText } from "@/lib/validation";

const schema = z.object({
  name: requiredText("Service name"),
  category: z.string(),
  billing: z.string(),
  price: money("Price"),
  start_date: requiredDate("Start date"),
  end_date: optionalDate,
  active: z.boolean(),
});

export function ServiceForm({ open, onClose, businessId, service }: { open: boolean; onClose: () => void; businessId: string; service?: ClientService | null }) {
  return open ? <Inner onClose={onClose} businessId={businessId} service={service} /> : null;
}

function Inner({ onClose, businessId, service }: { onClose: () => void; businessId: string; service?: ClientService | null }) {
  const db = useDb();
  const f = useForm(schema, {
    name: service?.name ?? "",
    category: service?.category ?? "website_development",
    billing: service?.billing ?? "one_time",
    price: service ? String(service.price) : "",
    start_date: service?.start_date ?? todayISO(),
    end_date: service?.end_date ?? "",
    active: service?.active ?? true,
  });
  const submit = f.handleSubmit(async (v) => {
    const ok = await withToast(
      () => (service ? db.update("client_services", service.id, v) : db.insert("client_services", { ...v, business_id: businessId })),
      service ? "Service updated" : "Service added",
    );
    if (ok) onClose();
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={service ? "Edit service" : "Add purchased service"}
      description="Monthly and yearly services count toward recurring revenue while active."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => submit()} loading={f.submitting}>Save</Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Service" required error={f.errors.name} className="sm:col-span-2">
          <Input {...f.field("name")} placeholder="e.g. Website maintenance" autoFocus />
        </Field>
        <Field label="Category">
          <Select {...f.field("category")}>
            {INCOME_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
        </Field>
        <Field label="Billing">
          <Select {...f.field("billing")}>
            {BILLING_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </Select>
        </Field>
        <Field label="Price" required error={f.errors.price}>
          <Input type="number" min="0" step="1" {...f.field("price")} />
        </Field>
        <Field label="Start date" required error={f.errors.start_date}>
          <Input type="date" {...f.field("start_date")} />
        </Field>
        <Field label="End date">
          <Input type="date" {...f.field("end_date")} />
        </Field>
        <label className="flex items-center gap-2 self-end pb-2 text-[13px]">
          <input type="checkbox" className="accent-[#6e79ff]" {...f.checkbox("active")} /> Active
        </label>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
