"use client";

import { z } from "zod";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { BusinessSelect, useBusinessMap } from "@/components/common/business-select";
import { useForm } from "@/hooks/use-form";
import { CALL_OUTCOMES } from "@/lib/constants";
import { useDb, withToast } from "@/lib/db";
import { toLocalInput } from "@/lib/format";
import type { Call, Stage } from "@/lib/types";
import { integer, optionalDate, optionalPhone, optionalText } from "@/lib/validation";

const schema = z.object({
  business_id: z.string().min(1, "Choose the business you called"),
  called_at: z.string().min(1, "Date and time are required"),
  duration_minutes: integer("Duration"),
  phone: optionalPhone,
  outcome: z.string().min(1, "Choose an outcome"),
  notes: optionalText,
  follow_up_date: optionalDate,
  create_task: z.boolean().optional(),
});

/** Moves a lead forward in the pipeline based on the call outcome (never backwards, never out of won/lost). */
function stageAfterCall(current: Stage, outcome: string): Stage | null {
  if (current === "won" || current === "lost") return null;
  const order: Stage[] = ["new_lead", "researching", "ready_to_contact", "contacted", "follow_up_needed", "interested", "negotiating", "proposal_sent"];
  const target: Stage | null =
    outcome === "deal_closed" ? "won"
    : outcome === "not_interested" ? "lost"
    : outcome === "interested" ? "interested"
    : outcome === "call_back_later" ? "follow_up_needed"
    : "contacted";
  if (target === "won" || target === "lost") return target;
  return order.indexOf(target) > order.indexOf(current) ? target : null;
}

export function CallForm({ open, onClose, call, businessId }: { open: boolean; onClose: () => void; call?: Call | null; businessId?: string }) {
  return open ? <Inner onClose={onClose} call={call} businessId={businessId} /> : null;
}

function Inner({ onClose, call, businessId }: { onClose: () => void; call?: Call | null; businessId?: string }) {
  const db = useDb();
  const businesses = useBusinessMap();
  const f = useForm(schema, {
    business_id: call?.business_id ?? businessId ?? "",
    called_at: toLocalInput(call?.called_at ?? new Date()),
    duration_minutes: call ? String(call.duration_minutes) : "",
    phone: call?.phone ?? (businessId ? businesses.get(businessId)?.phone ?? "" : ""),
    outcome: call?.outcome ?? "",
    notes: call?.notes ?? "",
    follow_up_date: call?.follow_up_date ?? "",
    create_task: !call,
    update_stage: !call,
  });

  const submit = f.handleSubmit(async ({ create_task, ...data }) => {
    const values = { ...data, called_at: new Date(data.called_at).toISOString() };
    const ok = await withToast(async () => {
      if (call) {
        await db.update("calls", call.id, values);
        return;
      }
      await db.insert("calls", values);
      const b = businesses.get(data.business_id);
      if (f.values.update_stage && b) {
        const next = stageAfterCall(b.stage, data.outcome);
        if (next) await db.update("businesses", b.id, { stage: next });
      }
      if (create_task && data.follow_up_date) {
        await db.insert("tasks", {
          title: `Follow up with ${b?.contact_name ?? b?.name ?? "lead"}`,
          description: data.notes,
          business_id: data.business_id,
          kind: "follow_up",
          priority: data.outcome === "interested" ? "high" : "medium",
          due_date: data.follow_up_date,
        });
      }
    }, call ? "Call updated" : "Call logged");
    if (ok) onClose();
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={call ? "Edit call" : "Log a call"}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => submit()} loading={f.submitting}>{call ? "Save" : "Log call"}</Button>
        </>
      }
    >
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <Field label="Business" required error={f.errors.business_id} className="sm:col-span-2">
          <BusinessSelect
            value={f.values.business_id as string}
            invalid={!!f.errors.business_id}
            onChange={(id) => {
              f.set("business_id", id);
              if (!f.values.phone) f.set("phone", businesses.get(id)?.phone ?? "");
            }}
          />
        </Field>
        <Field label="Date & time" required error={f.errors.called_at}>
          <Input type="datetime-local" {...f.field("called_at")} />
        </Field>
        <Field label="Duration (minutes)" error={f.errors.duration_minutes}>
          <Input type="number" min="0" step="1" {...f.field("duration_minutes")} placeholder="0" />
        </Field>
        <Field label="Phone number" error={f.errors.phone}>
          <Input type="tel" {...f.field("phone")} />
        </Field>
        <Field label="Outcome" required error={f.errors.outcome}>
          <Select {...f.field("outcome")}>
            <option value="">Select…</option>
            {CALL_OUTCOMES.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </Field>
        <Field label="Conversation notes" className="sm:col-span-2">
          <Textarea {...f.field("notes")} rows={4} placeholder="What was discussed? Objections? Next steps?" />
        </Field>
        <Field label="Next follow-up date" error={f.errors.follow_up_date}>
          <Input type="date" {...f.field("follow_up_date")} />
        </Field>
        {!call && (
          <div className="flex flex-col justify-end gap-2 pb-1 text-xs text-muted">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-[#6e79ff]" {...f.checkbox("create_task")} />
              Create a follow-up task on that date
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" className="accent-[#6e79ff]" {...f.checkbox("update_stage")} />
              Move lead forward in pipeline based on outcome
            </label>
          </div>
        )}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
