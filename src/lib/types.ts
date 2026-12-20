// Row types that mirror supabase/migrations. Keep in sync when the schema changes.

import type { Verdict, WebsiteAudit } from "./audit";

export type Stage =
  | "new_lead" | "researching" | "ready_to_contact" | "contacted" | "follow_up_needed"
  | "interested" | "negotiating" | "proposal_sent" | "won" | "lost";
export type ClientStatus = "active" | "inactive" | "former";
export type CallOutcome =
  | "no_answer" | "voicemail" | "spoke_with_owner" | "interested" | "not_interested" | "call_back_later" | "deal_closed";
export type EmailStatus = "draft" | "sent" | "opened" | "replied" | "no_response" | "bounced" | "received";
export type EmailDirection = "sent" | "received";
export type TemplateCategory =
  | "initial_offer" | "follow_up" | "interested" | "pricing" | "completion" | "payment_reminder" | "other";
export type ProjectStatus =
  | "not_started" | "planning" | "design" | "development" | "client_review" | "revisions" | "completed" | "delivered";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "todo" | "in_progress" | "done";
export type TaskKind = "task" | "follow_up";
export type InvoiceStatus = "draft" | "sent" | "viewed" | "cancelled";
export type EffectiveInvoiceStatus = "draft" | "sent" | "viewed" | "partially_paid" | "paid" | "overdue" | "cancelled";
export type IncomeCategory = "website_development" | "maintenance" | "hosting" | "other";
export type ExpenseCategory = "ai_subscriptions" | "hosting" | "domains" | "software" | "advertising" | "other";
export type PaymentMethod = "bank_transfer" | "card" | "cash" | "paypal" | "stripe" | "check" | "other";
export type Billing = "one_time" | "monthly" | "yearly";

interface Owned {
  id: string;
  owner_id: string;
  created_at: string;
}

export interface Settings {
  owner_id: string;
  business_name: string;
  owner_name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  website: string | null;
  tax_id: string | null;
  currency: string;
  tax_rate: number;
  invoice_prefix: string;
  next_invoice_number: number;
  payment_terms_days: number;
  invoice_footer: string | null;
  payment_instructions: string | null;
  sample_data_loaded: boolean;
  places_monthly_limit: number;
}

export interface Business extends Owned {
  name: string;
  category: string | null;
  contact_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  website: string | null;
  facebook: string | null;
  instagram: string | null;
  linkedin: string | null;
  other_social: string | null;
  notes: string | null;
  estimated_value: number;
  lead_source: string | null;
  stage: Stage;
  stage_position: number;
  stage_changed_at: string;
  won_at: string | null;
  lost_at: string | null;
  lost_reason: string | null;
  client_status: ClientStatus | null;
  client_since: string | null;
  google_place_id: string | null;
  google_maps_url: string | null;
  google_rating: number | null;
  google_review_count: number | null;
  website_audit: WebsiteAudit | null;
  website_audited_at: string | null;
  website_verdict: Verdict | null;
  is_sample: boolean;
  updated_at: string;
}

export interface StageHistory extends Omit<Owned, "created_at"> {
  business_id: string;
  from_stage: Stage | null;
  to_stage: Stage;
  changed_at: string;
}

export interface Call extends Owned {
  business_id: string;
  called_at: string;
  duration_minutes: number;
  phone: string | null;
  outcome: CallOutcome;
  notes: string | null;
  follow_up_date: string | null;
  is_sample: boolean;
}

export interface EmailTemplate extends Owned {
  name: string;
  category: TemplateCategory;
  subject: string;
  body: string;
}

export interface Email extends Owned {
  business_id: string | null;
  direction: EmailDirection;
  counterpart_email: string | null;
  subject: string;
  body: string | null;
  sent_at: string;
  status: EmailStatus;
  follow_up_date: string | null;
  template_id: string | null;
  provider: "manual" | "gmail";
  external_id: string | null;
  external_thread_id: string | null;
  is_sample: boolean;
}

export interface ClientService extends Owned {
  business_id: string;
  name: string;
  category: IncomeCategory;
  billing: Billing;
  price: number;
  start_date: string;
  end_date: string | null;
  active: boolean;
  is_sample: boolean;
}

export interface Project extends Owned {
  business_id: string;
  name: string;
  price: number;
  start_date: string | null;
  deadline: string | null;
  status: ProjectStatus;
  description: string | null;
  dev_notes: string | null;
  completed_at: string | null;
  is_sample: boolean;
}

export interface ChecklistItem extends Owned {
  project_id: string;
  title: string;
  done: boolean;
  position: number;
}

export interface Task extends Owned {
  title: string;
  description: string | null;
  business_id: string | null;
  project_id: string | null;
  kind: TaskKind;
  priority: TaskPriority;
  due_date: string | null;
  status: TaskStatus;
  completed_at: string | null;
  is_sample: boolean;
}

export interface Invoice extends Owned {
  business_id: string;
  project_id: string | null;
  invoice_number: string;
  issue_date: string;
  due_date: string;
  status: InvoiceStatus;
  tax_rate: number;
  notes: string | null;
  sent_at: string | null;
  viewed_at: string | null;
  is_sample: boolean;
}

/** Row of the invoice_summaries view: invoice + computed money fields. */
export interface InvoiceSummary extends Invoice {
  subtotal: number;
  tax_amount: number;
  total: number;
  amount_paid: number;
  balance: number;
  last_payment_on: string | null;
  effective_status: EffectiveInvoiceStatus;
}

export interface InvoiceItem {
  id: string;
  owner_id: string;
  invoice_id: string;
  description: string;
  quantity: number;
  unit_price: number;
  category: IncomeCategory;
  position: number;
}

export interface Income extends Owned {
  business_id: string | null;
  invoice_id: string | null;
  amount: number;
  received_on: string;
  category: IncomeCategory;
  method: PaymentMethod;
  reference: string | null;
  notes: string | null;
  is_sample: boolean;
}

export interface Expense extends Owned {
  amount: number;
  spent_on: string;
  category: ExpenseCategory;
  vendor: string | null;
  description: string | null;
  is_recurring: boolean;
  project_id: string | null;
  is_sample: boolean;
}

export interface Activity {
  id: string;
  owner_id: string;
  kind: string;
  title: string;
  business_id: string | null;
  project_id: string | null;
  invoice_id: string | null;
  amount: number | null;
  occurred_at: string;
}
