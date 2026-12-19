"use client";

import { z } from "zod";
import { useRouter } from "next/navigation";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/input";
import { useForm } from "@/hooks/use-form";
import { BILLING_OPTIONS, INCOME_CATEGORIES } from "@/lib/constants";
import { useDb, withToast } from "@/lib/db";
import { todayISO } from "@/lib/format";
import type { Business } from "@/lib/types";
import { money, optionalDate, requiredDate } from "@/lib/validation";

const schema = z.object({
  client_since: requiredDate("Client since"),
  create_project: z.boolean(),
  project_name: z.string().trim(),
  project_price: money("Project price"),
  project_deadline: optionalDate,
  add_service: z.boolean(),
  service_name: z.string().trim(),
  service_category: z.string(),
  service_billing: z.string(),
  service_price: money("Service price"),
}).superRefine((v, ctx) => {
  if (v.create_project && !v.project_name) ctx.addIssue({ code: "custom", path: ["project_name"], message: "Project name is required" });
  if (v.add_service && !v.service_name) ctx.addIssue({ code: "custom", path: ["service_name"], message: "Service name is required" });
});

/** Converts a lead into a client. The business record stays the same, so every call, email and task is kept. */
export function ConvertDialog({ business, open, onClose }: { business: Business; open: boolean; onClose: () => void }) {
  return open ? <Inner business={business} onClose={onClose} /> : null;
}

function Inner({ business, onClose }: { business: Business; onClose: () => void }) {
  const db = useDb();
  const router = useRouter();
  const f = useForm(schema, {
    client_since: todayISO(),
    create_project: true,
    project_name: `${business.name} website`,
    project_price: String(business.estimated_value || ""),
    project_deadline: "",
    add_service: true,
    service_name: "Website design & development",
    service_category: "website_development",
    service_billing: "one_time",
    service_price: String(business.estimated_value || ""),
  });

  const submit = f.handleSubmit(async (v) => {
    const ok = await withToast(async () => {
      await db.update("businesses", business.id, { client_status: "active", client_since: v.client_since, stage: "won" });
      if (v.create_project) {
        await db.insert("projects", {
          business_id: business.id, name: v.project_name, price: v.project_price, start_date: v.client_since,
          deadline: v.project_deadline, status: "not_started",
        });
      }
      if (v.add_service) {
        await db.insert("client_services", {
          business_id: business.id, name: v.service_name, category: v.service_category, billing: v.service_billing,
          price: v.service_price, start_date: v.client_since,
        });
      }
    }, `${business.name} is now a client`);
    if (ok) {
      onClose();
      router.push(`/clients/${business.id}`);
    }
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={`Convert ${business.name} to a client`}
      description="The lead is marked Won. All calls, emails, notes and tasks stay on the profile."
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="success" onClick={() => submit()} loading={f.submitting}>Convert to client</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        <Field label="Client since" required error={f.errors.client_since}>
          <Input type="date" {...f.field("client_since")} />
        </Field>

        <div className="rounded-lg border border-line p-3">
          <label className="flex items-center gap-2 text-[13px] font-medium">
            <input type="checkbox" className="accent-[#6e79ff]" {...f.checkbox("create_project")} /> Create a website project
          </label>
          {Boolean(f.values.create_project) && (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label="Project name" error={f.errors.project_name} className="sm:col-span-3">
                <Input {...f.field("project_name")} />
              </Field>
              <Field label="Price" error={f.errors.project_price}>
                <Input type="number" min="0" {...f.field("project_price")} />
              </Field>
              <Field label="Deadline">
                <Input type="date" {...f.field("project_deadline")} />
              </Field>
            </div>
          )}
        </div>

        <div className="rounded-lg border border-line p-3">
          <label className="flex items-center gap-2 text-[13px] font-medium">
            <input type="checkbox" className="accent-[#6e79ff]" {...f.checkbox("add_service")} /> Record a purchased service
          </label>
          {Boolean(f.values.add_service) && (
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <Field label="Service" error={f.errors.service_name} className="sm:col-span-3">
                <Input {...f.field("service_name")} />
              </Field>
              <Field label="Category">
                <Select {...f.field("service_category")}>
                  {INCOME_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </Select>
              </Field>
              <Field label="Billing">
                <Select {...f.field("service_billing")}>
                  {BILLING_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                </Select>
              </Field>
              <Field label="Price" error={f.errors.service_price}>
                <Input type="number" min="0" {...f.field("service_price")} />
              </Field>
            </div>
          )}
        </div>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
