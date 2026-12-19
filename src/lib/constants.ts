import type {
  Billing, CallOutcome, ClientStatus, EffectiveInvoiceStatus, EmailStatus, ExpenseCategory, IncomeCategory,
  PaymentMethod, ProjectStatus, Stage, TaskPriority, TaskStatus, TemplateCategory,
} from "./types";

/** Tone names map to badge colours in components/ui/badge.tsx */
export type Tone = "gray" | "blue" | "green" | "red" | "amber" | "violet" | "cyan" | "pink";

type Option<T extends string> = { value: T; label: string; tone: Tone };

export const STAGES: Option<Stage>[] = [
  { value: "new_lead", label: "New Lead", tone: "gray" },
  { value: "researching", label: "Researching", tone: "cyan" },
  { value: "ready_to_contact", label: "Ready to Contact", tone: "violet" },
  { value: "contacted", label: "Contacted", tone: "blue" },
  { value: "follow_up_needed", label: "Follow-Up Needed", tone: "amber" },
  { value: "interested", label: "Interested", tone: "pink" },
  { value: "negotiating", label: "Negotiating", tone: "violet" },
  { value: "proposal_sent", label: "Proposal Sent", tone: "cyan" },
  { value: "won", label: "Won", tone: "green" },
  { value: "lost", label: "Lost", tone: "red" },
];
export const OPEN_STAGES: Stage[] = STAGES.map((s) => s.value).filter((s) => s !== "won" && s !== "lost");

export const CALL_OUTCOMES: Option<CallOutcome>[] = [
  { value: "no_answer", label: "No Answer", tone: "gray" },
  { value: "voicemail", label: "Voicemail", tone: "cyan" },
  { value: "spoke_with_owner", label: "Spoke With Owner", tone: "blue" },
  { value: "interested", label: "Interested", tone: "pink" },
  { value: "not_interested", label: "Not Interested", tone: "red" },
  { value: "call_back_later", label: "Call Back Later", tone: "amber" },
  { value: "deal_closed", label: "Deal Closed", tone: "green" },
];

export const EMAIL_STATUSES: Option<EmailStatus>[] = [
  { value: "draft", label: "Draft", tone: "gray" },
  { value: "sent", label: "Sent", tone: "blue" },
  { value: "opened", label: "Opened", tone: "cyan" },
  { value: "replied", label: "Replied", tone: "green" },
  { value: "no_response", label: "No Response", tone: "amber" },
  { value: "bounced", label: "Bounced", tone: "red" },
  { value: "received", label: "Received", tone: "violet" },
];

export const TEMPLATE_CATEGORIES: Option<TemplateCategory>[] = [
  { value: "initial_offer", label: "Initial Website Offer", tone: "blue" },
  { value: "follow_up", label: "Follow-Up (No Response)", tone: "amber" },
  { value: "interested", label: "Interested Business", tone: "pink" },
  { value: "pricing", label: "Pricing Proposal", tone: "violet" },
  { value: "completion", label: "Project Completion", tone: "green" },
  { value: "payment_reminder", label: "Payment Reminder", tone: "red" },
  { value: "other", label: "Other", tone: "gray" },
];

export const CLIENT_STATUSES: Option<ClientStatus>[] = [
  { value: "active", label: "Active", tone: "green" },
  { value: "inactive", label: "Inactive", tone: "amber" },
  { value: "former", label: "Former Client", tone: "gray" },
];

export const PROJECT_STATUSES: (Option<ProjectStatus> & { progress: number })[] = [
  { value: "not_started", label: "Not Started", tone: "gray", progress: 0 },
  { value: "planning", label: "Planning", tone: "cyan", progress: 10 },
  { value: "design", label: "Design", tone: "violet", progress: 25 },
  { value: "development", label: "Development", tone: "blue", progress: 50 },
  { value: "client_review", label: "Client Review", tone: "pink", progress: 75 },
  { value: "revisions", label: "Revisions", tone: "amber", progress: 85 },
  { value: "completed", label: "Completed", tone: "green", progress: 100 },
  { value: "delivered", label: "Delivered", tone: "green", progress: 100 },
];
export const ACTIVE_PROJECT_STATUSES: ProjectStatus[] = [
  "planning", "design", "development", "client_review", "revisions",
];

export const TASK_PRIORITIES: Option<TaskPriority>[] = [
  { value: "low", label: "Low", tone: "gray" },
  { value: "medium", label: "Medium", tone: "blue" },
  { value: "high", label: "High", tone: "amber" },
  { value: "urgent", label: "Urgent", tone: "red" },
];
export const TASK_STATUSES: Option<TaskStatus>[] = [
  { value: "todo", label: "To Do", tone: "gray" },
  { value: "in_progress", label: "In Progress", tone: "blue" },
  { value: "done", label: "Done", tone: "green" },
];

export const INVOICE_STATUSES: Option<EffectiveInvoiceStatus>[] = [
  { value: "draft", label: "Draft", tone: "gray" },
  { value: "sent", label: "Sent", tone: "blue" },
  { value: "viewed", label: "Viewed", tone: "cyan" },
  { value: "partially_paid", label: "Partially Paid", tone: "amber" },
  { value: "paid", label: "Paid", tone: "green" },
  { value: "overdue", label: "Overdue", tone: "red" },
  { value: "cancelled", label: "Cancelled", tone: "gray" },
];

export const INCOME_CATEGORIES: Option<IncomeCategory>[] = [
  { value: "website_development", label: "Website Development", tone: "green" },
  { value: "maintenance", label: "Maintenance Subscriptions", tone: "blue" },
  { value: "hosting", label: "Hosting Fees", tone: "cyan" },
  { value: "other", label: "Other Services", tone: "violet" },
];

export const EXPENSE_CATEGORIES: Option<ExpenseCategory>[] = [
  { value: "ai_subscriptions", label: "AI Subscriptions", tone: "violet" },
  { value: "hosting", label: "Hosting", tone: "cyan" },
  { value: "domains", label: "Domains", tone: "blue" },
  { value: "software", label: "Software", tone: "pink" },
  { value: "advertising", label: "Advertising", tone: "amber" },
  { value: "other", label: "Other", tone: "gray" },
];

export const PAYMENT_METHODS: Option<PaymentMethod>[] = [
  { value: "bank_transfer", label: "Bank Transfer", tone: "gray" },
  { value: "card", label: "Card", tone: "gray" },
  { value: "cash", label: "Cash", tone: "gray" },
  { value: "paypal", label: "PayPal", tone: "gray" },
  { value: "stripe", label: "Stripe", tone: "gray" },
  { value: "check", label: "Check", tone: "gray" },
  { value: "other", label: "Other", tone: "gray" },
];

export const BILLING_OPTIONS: Option<Billing>[] = [
  { value: "one_time", label: "One-time", tone: "gray" },
  { value: "monthly", label: "Monthly", tone: "blue" },
  { value: "yearly", label: "Yearly", tone: "violet" },
];

export const LEAD_SOURCES = [
  "Google Maps", "Walk-in / Local", "Referral", "Facebook", "Instagram", "Yelp", "Cold Call List", "Website Form", "Networking Event", "Other",
];

export const BUSINESS_CATEGORIES = [
  "Restaurant", "Café", "Bakery", "Salon & Barber", "Beauty & Spa", "Plumbing", "Electrician", "Construction",
  "Landscaping", "Cleaning", "Auto Repair", "Dental", "Medical", "Fitness", "Retail", "Real Estate",
  "Legal", "Accounting", "Photography", "Pet Services", "Other",
];

export function optionOf<T extends string>(options: Option<T>[], value: T | null | undefined) {
  return options.find((o) => o.value === value);
}
export function labelOf<T extends string>(options: Option<T>[], value: T | null | undefined) {
  return optionOf(options, value)?.label ?? (value ? String(value) : "—");
}
