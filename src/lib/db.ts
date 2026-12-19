"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "./supabase";
import type {
  Activity, Business, Call, ChecklistItem, ClientService, Email, EmailTemplate, Expense, Income,
  InvoiceItem, InvoiceSummary, Project, Settings, StageHistory, Task,
} from "./types";

/** Tables the app reads and writes. Each maps to a row type. */
export interface Tables {
  businesses: Business;
  stage_history: StageHistory;
  calls: Call;
  emails: Email;
  email_templates: EmailTemplate;
  client_services: ClientService;
  projects: Project;
  project_checklist_items: ChecklistItem;
  tasks: Task;
  invoices: InvoiceSummary;
  invoice_items: InvoiceItem;
  income: Income;
  expenses: Expense;
  activity_log: Activity;
}
export type TableName = keyof Tables;

const ORDER: Record<TableName, { column: string; ascending: boolean }> = {
  businesses: { column: "created_at", ascending: false },
  stage_history: { column: "changed_at", ascending: true },
  calls: { column: "called_at", ascending: false },
  emails: { column: "sent_at", ascending: false },
  email_templates: { column: "category", ascending: true },
  client_services: { column: "start_date", ascending: false },
  projects: { column: "created_at", ascending: false },
  project_checklist_items: { column: "position", ascending: true },
  tasks: { column: "due_date", ascending: true },
  invoices: { column: "issue_date", ascending: false },
  invoice_items: { column: "position", ascending: true },
  income: { column: "received_on", ascending: false },
  expenses: { column: "spent_on", ascending: false },
  activity_log: { column: "occurred_at", ascending: false },
};

/** Invoices are read from the invoice_summaries view (adds totals, balance and status). */
function readSource(table: TableName) {
  return table === "invoices" ? "invoice_summaries" : table;
}

export class DbError extends Error {}

async function fetchAll<T extends TableName>(table: T): Promise<Tables[T][]> {
  const order = ORDER[table];
  const pageSize = 1000;
  const rows: Tables[T][] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase()
      .from(readSource(table))
      .select("*")
      .order(order.column, { ascending: order.ascending, nullsFirst: false })
      .range(from, from + pageSize - 1);
    if (error) throw new DbError(error.message);
    rows.push(...((data ?? []) as Tables[T][]));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

/** Loads all rows of a table for the signed-in user. Shared and cached across every page. */
export function useTable<T extends TableName>(table: T) {
  return useQuery({ queryKey: [table], queryFn: () => fetchAll(table) });
}

export function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async (): Promise<Settings> => {
      const sb = supabase();
      const { data, error } = await sb.from("settings").select("*").maybeSingle();
      if (error) throw new DbError(error.message);
      if (data) return data as Settings;
      const { data: created, error: insertError } = await sb.from("settings").insert({}).select("*").single();
      if (insertError) throw new DbError(insertError.message);
      return created as Settings;
    },
  });
}

type Row = Record<string, unknown>;

/** Writes go straight to Supabase. After any write every query refreshes, because
 * database triggers update related data (activity log, invoice totals, stage history). */
export function useDb() {
  const qc = useQueryClient();
  const refresh = () => qc.invalidateQueries();

  const run = async <R,>(p: PromiseLike<{ data: R | null; error: { message: string } | null }>) => {
    const { data, error } = await p;
    if (error) throw new DbError(friendlyError(error.message));
    return data as R;
  };

  const insert = useMutation({
    mutationFn: ({ table, values }: { table: string; values: Row | Row[] }) =>
      run(supabase().from(table).insert(values).select("*")),
    onSuccess: refresh,
  });
  const update = useMutation({
    mutationFn: ({ table, id, values, idColumn = "id" }: { table: string; id: string; values: Row; idColumn?: string }) =>
      run(supabase().from(table).update(values).eq(idColumn, id).select("*")),
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: ({ table, id }: { table: string; id: string | string[] }) =>
      run(
        Array.isArray(id)
          ? supabase().from(table).delete().in("id", id).select("id")
          : supabase().from(table).delete().eq("id", id).select("id"),
      ),
    onSuccess: refresh,
  });

  return {
    insert: async <T = Row,>(table: string, values: Row): Promise<T> =>
      ((await insert.mutateAsync({ table, values })) as T[])[0]!,
    insertMany: async <T = Row,>(table: string, values: Row[]): Promise<T[]> =>
      (await insert.mutateAsync({ table, values })) as T[],
    update: async <T = Row,>(table: string, id: string, values: Row): Promise<T> =>
      ((await update.mutateAsync({ table, id, values })) as T[])[0]!,
    updateSettings: async (values: Partial<Settings>) => {
      const { data: auth } = await supabase().auth.getUser();
      return update.mutateAsync({ table: "settings", id: auth.user!.id, values, idColumn: "owner_id" });
    },
    remove: (table: string, id: string | string[]) => remove.mutateAsync({ table, id }),
    refresh,
    busy: insert.isPending || update.isPending || remove.isPending,
  };
}

function friendlyError(message: string) {
  if (message.includes("violates check constraint")) return "Some values are not allowed. Please check the form.";
  if (message.includes("duplicate key") && message.includes("invoice_number"))
    return "That invoice number is already used. Pick another one.";
  if (message.includes("JWT") || message.includes("not authenticated")) return "Your session expired. Please sign in again.";
  return message;
}

/** Wraps an async action with a success toast and an error toast. Returns true on success. */
export async function withToast(action: () => Promise<unknown>, success?: string) {
  try {
    await action();
    if (success) toast.success(success);
    return true;
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Something went wrong");
    return false;
  }
}
