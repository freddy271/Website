"use client";

import { z } from "zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { useForm } from "@/hooks/use-form";
import { BUSINESS_CATEGORIES, CLIENT_STATUSES, LEAD_SOURCES, STAGES } from "@/lib/constants";
import { useDb, withToast } from "@/lib/db";
import type { Business, Stage } from "@/lib/types";
import { AutofillPanel } from "./autofill-panel";
import type { AutofillResult } from "@/lib/autofill";
import { toast } from "sonner";
import { money, optionalEmail, optionalPhone, optionalText, optionalUrl, requiredText } from "@/lib/validation";

const schema = z.object({
  name: requiredText("Business name"),
  category: optionalText,
  contact_name: optionalText,
  phone: optionalPhone,
  email: optionalEmail,
  address: optionalText,
  city: optionalText,
  website: optionalUrl,
  facebook: optionalUrl,
  instagram: optionalUrl,
  linkedin: optionalUrl,
  other_social: optionalUrl,
  notes: optionalText,
  estimated_value: money("Estimated value"),
  lead_source: optionalText,
  stage: z.string(),
  client_status: optionalText,
});

export function BusinessForm({
  open, onClose, business, defaultStage = "new_lead", onSaved,
}: {
  open: boolean;
  onClose: () => void;
  business?: Business | null;
  defaultStage?: Stage;
  onSaved?: (b: Business) => void;
}) {
  return open ? <Inner onClose={onClose} business={business} defaultStage={defaultStage} onSaved={onSaved} /> : null;
}

function Inner({ onClose, business, defaultStage, onSaved }: { onClose: () => void; business?: Business | null; defaultStage: Stage; onSaved?: (b: Business) => void }) {
  const db = useDb();
  const f = useForm(schema, {
    name: business?.name ?? "",
    category: business?.category ?? "",
    contact_name: business?.contact_name ?? "",
    phone: business?.phone ?? "",
    email: business?.email ?? "",
    address: business?.address ?? "",
    city: business?.city ?? "",
    website: business?.website ?? "",
    facebook: business?.facebook ?? "",
    instagram: business?.instagram ?? "",
    linkedin: business?.linkedin ?? "",
    other_social: business?.other_social ?? "",
    notes: business?.notes ?? "",
    estimated_value: business ? String(business.estimated_value) : "",
    lead_source: business?.lead_source ?? "",
    stage: business?.stage ?? defaultStage,
    client_status: business?.client_status ?? "",
  });
  const isClient = !!business?.client_status;

  /** Puts AI-extracted details into empty fields only, so nothing you typed is overwritten. */
  const applyAutofill = (r: AutofillResult) => {
    const merge = (prev: Record<string, unknown>) => {
      const next = { ...prev };
      let filled = 0;
      for (const [key, value] of Object.entries(r) as [keyof AutofillResult, string][]) {
        const v = value.trim();
        if (!v) continue;
        const current = String(next[key] ?? "").trim();
        if (key === "notes") {
          if (current.includes(v)) continue;
          next.notes = current ? `${current}\n\n${v}` : v;
          filled++;
        } else if (!current) {
          next[key] = v;
          filled++;
        }
      }
      return { next, filled };
    };
    const { filled } = merge(f.values);
    f.setValues((prev) => merge(prev).next);
    if (filled) toast.success(`Filled ${filled} field${filled === 1 ? "" : "s"}. Check them before saving.`);
    else toast.info("Nothing new found to fill in.");
  };

  const submit = f.handleSubmit(async (data) => {
    const values: Record<string, unknown> = { ...data };
    if (!isClient) delete values.client_status;
    let saved: Business | undefined;
    const ok = await withToast(async () => {
      saved = business ? await db.update<Business>("businesses", business.id, values) : await db.insert<Business>("businesses", values);
    }, business ? "Changes saved" : "Lead added");
    if (ok && saved) {
      onSaved?.(saved);
      onClose();
    }
  });

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={business ? `Edit ${business.name}` : "Add lead"}
      description={business ? undefined : "Add a business you want to sell a website to."}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => submit()} loading={f.submitting}>
            {business ? "Save changes" : "Add lead"}
          </Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        {!business && <AutofillPanel onResult={applyAutofill} />}
        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Business name" required error={f.errors.name} className="sm:col-span-2">
            <Input {...f.field("name")} autoFocus placeholder="e.g. Sunrise Bakery" />
          </Field>
          <Field label="Category" error={f.errors.category}>
            <Select {...f.field("category")}>
              <option value="">Select…</option>
              {BUSINESS_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Owner / contact name" error={f.errors.contact_name}>
            <Input {...f.field("contact_name")} />
          </Field>
          <Field label="Phone" error={f.errors.phone}>
            <Input {...f.field("phone")} type="tel" placeholder="(555) 123-4567" />
          </Field>
          <Field label="Email" error={f.errors.email}>
            <Input {...f.field("email")} type="email" />
          </Field>
          <Field label="Street address" error={f.errors.address}>
            <Input {...f.field("address")} />
          </Field>
          <Field label="City" error={f.errors.city}>
            <Input {...f.field("city")} />
          </Field>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Existing website" error={f.errors.website} hint="Leave empty if they have none">
            <Input {...f.field("website")} placeholder="example.com" />
          </Field>
          <Field label="Facebook" error={f.errors.facebook}>
            <Input {...f.field("facebook")} placeholder="facebook.com/…" />
          </Field>
          <Field label="Instagram" error={f.errors.instagram}>
            <Input {...f.field("instagram")} placeholder="instagram.com/…" />
          </Field>
          <Field label="LinkedIn" error={f.errors.linkedin}>
            <Input {...f.field("linkedin")} />
          </Field>
          <Field label="Other social / listing (Google, Yelp…)" error={f.errors.other_social} className="sm:col-span-2">
            <Input {...f.field("other_social")} />
          </Field>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          <Field label="Estimated deal value" error={f.errors.estimated_value}>
            <Input {...f.field("estimated_value")} type="number" min="0" step="50" placeholder="0" />
          </Field>
          <Field label="Lead source" error={f.errors.lead_source}>
            <Select {...f.field("lead_source")}>
              <option value="">Select…</option>
              {LEAD_SOURCES.map((s) => <option key={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Pipeline stage">
            <Select {...f.field("stage")}>
              {STAGES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          </Field>
          {isClient && (
            <Field label="Client status">
              <Select {...f.field("client_status")}>
                {CLIENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
              </Select>
            </Field>
          )}
          <Field label="Notes" className="sm:col-span-3">
            <Textarea {...f.field("notes")} rows={4} placeholder="What did you notice about their online presence? What do they need?" />
          </Field>
        </section>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
