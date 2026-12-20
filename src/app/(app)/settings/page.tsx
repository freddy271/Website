"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { z } from "zod";
import { CalendarDays, CreditCard, Database, Download, Gauge, KeyRound, Mail, Radar, Sparkles, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { LoadingBlock, PageHeader, Tabs } from "@/components/ui/misc";
import { useConfirm } from "@/components/ui/confirm";
import { useAuth } from "@/components/auth";
import { useForm } from "@/hooks/use-form";
import { useDb, useSettings, withToast } from "@/lib/db";
import { setCurrency } from "@/lib/format";
import { loadSampleData, removeSampleData } from "@/lib/seed";
import { supabase } from "@/lib/supabase";
import type { Settings } from "@/lib/types";
import { integer, optionalEmail, optionalText, optionalUrl, requiredText } from "@/lib/validation";

type Tab = "business" | "invoicing" | "account" | "integrations" | "data";

export default function SettingsPage() {
  return <Suspense><SettingsInner /></Suspense>;
}

function SettingsInner() {
  const params = useSearchParams();
  const urlTab = params.get("tab") as Tab | null;
  const [tab, setTab] = useState<Tab>(urlTab || "business");
  const [lastUrlTab, setLastUrlTab] = useState(urlTab);
  if (urlTab !== lastUrlTab) {
    setLastUrlTab(urlTab);
    if (urlTab) setTab(urlTab);
  }
  const { data: settings, isLoading } = useSettings();

  return (
    <>
      <PageHeader title="Settings" description="Your agency details, invoicing defaults, account and integrations." />
      <Tabs
        value={tab}
        onChange={setTab}
        className="mb-6"
        tabs={[
          { value: "business", label: "Business" },
          { value: "invoicing", label: "Invoicing" },
          { value: "account", label: "Account" },
          { value: "integrations", label: "Integrations" },
          { value: "data", label: "Data" },
        ]}
      />
      {isLoading || !settings ? <LoadingBlock /> : (
        <div className="max-w-3xl">
          {tab === "business" && <BusinessSettings settings={settings} />}
          {tab === "invoicing" && <InvoiceSettings settings={settings} />}
          {tab === "account" && <AccountSettings />}
          {tab === "integrations" && <Integrations />}
          {tab === "data" && <DataSettings />}
        </div>
      )}
    </>
  );
}

const businessSchema = z.object({
  business_name: requiredText("Agency name"),
  owner_name: optionalText,
  email: optionalEmail,
  phone: optionalText,
  address: optionalText,
  website: optionalUrl,
  tax_id: optionalText,
});

function BusinessSettings({ settings }: { settings: Settings }) {
  const db = useDb();
  const f = useForm(businessSchema, {
    business_name: settings.business_name, owner_name: settings.owner_name ?? "", email: settings.email ?? "", phone: settings.phone ?? "",
    address: settings.address ?? "", website: settings.website ?? "", tax_id: settings.tax_id ?? "",
  });
  const submit = f.handleSubmit((v) => withToast(() => db.updateSettings(v), "Business details saved"));
  return (
    <Card>
      <CardHeader title="Agency details" description="Shown on invoices and used to fill email templates." />
      <CardBody>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
          <Field label="Agency name" required error={f.errors.business_name}><Input {...f.field("business_name")} /></Field>
          <Field label="Your name"><Input {...f.field("owner_name")} /></Field>
          <Field label="Business email" error={f.errors.email}><Input type="email" {...f.field("email")} /></Field>
          <Field label="Phone"><Input {...f.field("phone")} /></Field>
          <Field label="Website" error={f.errors.website}><Input {...f.field("website")} /></Field>
          <Field label="Tax / VAT / org. number"><Input {...f.field("tax_id")} /></Field>
          <Field label="Business address" className="sm:col-span-2"><Textarea {...f.field("address")} rows={2} /></Field>
          <div className="sm:col-span-2"><Button type="submit" variant="primary" loading={f.submitting}>Save</Button></div>
        </form>
      </CardBody>
    </Card>
  );
}

const CURRENCIES = ["USD", "EUR", "GBP", "NOK", "SEK", "DKK", "CAD", "AUD", "CHF"];

function InvoiceSettings({ settings }: { settings: Settings }) {
  const db = useDb();
  const schema = z.object({
    currency: z.string(),
    tax_rate: z.union([z.string(), z.number()]).transform(Number).refine((v) => v >= 0 && v <= 100, "Between 0 and 100"),
    invoice_prefix: z.string().trim().max(12, "Max 12 characters"),
    next_invoice_number: integer("Next number", { min: 1 }),
    payment_terms_days: integer("Payment terms", { min: 0 }),
    invoice_footer: optionalText,
    payment_instructions: optionalText,
  });
  const f = useForm(schema, {
    currency: settings.currency, tax_rate: String(settings.tax_rate), invoice_prefix: settings.invoice_prefix,
    next_invoice_number: String(settings.next_invoice_number), payment_terms_days: String(settings.payment_terms_days),
    invoice_footer: settings.invoice_footer ?? "", payment_instructions: settings.payment_instructions ?? "",
  });
  const submit = f.handleSubmit(async (v) => {
    const ok = await withToast(() => db.updateSettings(v), "Invoicing settings saved");
    if (ok) setCurrency(v.currency);
  });
  return (
    <Card>
      <CardHeader title="Invoicing defaults" description="Used for new invoices. Existing invoices keep their own tax rate." />
      <CardBody>
        <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
          <Field label="Currency"><Select {...f.field("currency")}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Field label="Default tax rate (%)" error={f.errors.tax_rate}><Input type="number" min="0" max="100" step="0.01" {...f.field("tax_rate")} /></Field>
          <Field label="Payment terms (days)" error={f.errors.payment_terms_days}><Input type="number" min="0" {...f.field("payment_terms_days")} /></Field>
          <Field label="Invoice number prefix" error={f.errors.invoice_prefix}><Input {...f.field("invoice_prefix")} /></Field>
          <Field label="Next invoice number" error={f.errors.next_invoice_number}><Input type="number" min="1" {...f.field("next_invoice_number")} /></Field>
          <div />
          <Field label="Payment instructions" className="sm:col-span-3" hint="Bank account, PayPal address or other ways to pay. Printed on every invoice."><Textarea {...f.field("payment_instructions")} rows={3} /></Field>
          <Field label="Invoice footer" className="sm:col-span-3"><Input {...f.field("invoice_footer")} /></Field>
          <div className="sm:col-span-3"><Button type="submit" variant="primary" loading={f.submitting}>Save</Button></div>
        </form>
      </CardBody>
    </Card>
  );
}

function AccountSettings() {
  const { session, signOut } = useAuth();
  const [password, setPassword] = useState("");
  const [confirmPw, setConfirmPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const change = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("Use at least 8 characters.");
    if (password !== confirmPw) return setError("Passwords don't match.");
    setBusy(true);
    const ok = await withToast(async () => {
      const { error } = await supabase().auth.updateUser({ password });
      if (error) throw error;
    }, "Password changed");
    setBusy(false);
    if (ok) { setPassword(""); setConfirmPw(""); }
  };
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Signed in as" />
        <CardBody className="flex items-center justify-between gap-4">
          <span className="text-[13px]">{session?.user.email}</span>
          <Button onClick={signOut}>Sign out</Button>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Change password" />
        <CardBody>
          <form onSubmit={change} className="grid gap-4 sm:grid-cols-2">
            <Field label="New password"><Input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
            <Field label="Confirm new password"><Input type="password" autoComplete="new-password" value={confirmPw} onChange={(e) => setConfirmPw(e.target.value)} /></Field>
            {error && <p className="text-xs text-expense sm:col-span-2">{error}</p>}
            <div className="sm:col-span-2"><Button type="submit" variant="primary" loading={busy}><KeyRound className="h-3.5 w-3.5" /> Update password</Button></div>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}

const INTEGRATIONS = [
  {
    icon: Mail, name: "Gmail", what: "Send emails straight from AgencyOS and sync replies into each business's history.",
    needs: "A Google Cloud project with the Gmail API enabled, an OAuth client ID and secret, and a small server function to hold the tokens.",
    ready: "Email records already have provider, message ID and thread ID fields, so synced emails will slot into the existing log and timelines.",
  },
  {
    icon: CalendarDays, name: "Google Calendar", what: "Put follow-ups and project deadlines on your calendar automatically.",
    needs: "The same Google Cloud project with the Calendar API enabled and OAuth consent for calendar access.",
    ready: "Tasks and projects already store due dates and deadlines that map directly to calendar events.",
  },
  {
    icon: CreditCard, name: "Stripe payments", what: "Let clients pay invoices online by card, and record the payment automatically.",
    needs: "A Stripe account, its secret key and a webhook signing secret, stored as Supabase Edge Function secrets (never in the browser).",
    ready: "Payments are already a 'stripe' method on income records, so webhook payments will update invoice balances and finances like manual ones.",
  },
];

function AutofillStatus() {
  const [provider, setProvider] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    fetch("/api/autofill").then((r) => r.json()).then((d) => setProvider(d.provider ?? null)).catch(() => setProvider(null));
  }, []);
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2"><Sparkles className="h-4 w-4 text-muted" /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-fg">AI lead auto-fill</span>
            {provider === undefined ? null : provider ? (
              <Badge tone="green">Connected ({provider === "gemini" ? "Google Gemini" : "Claude"})</Badge>
            ) : (
              <Badge tone="amber">Needs API key</Badge>
            )}
          </div>
          <p className="mt-1 text-[13px] text-muted">Paste a business&apos;s website or listing link, or a screenshot, in the Add lead form and the details are filled in for you to review.</p>
          <dl className="mt-3 grid gap-2 text-xs">
            <div><dt className="inline font-medium text-fg">Requires: </dt><dd className="inline text-muted">A free Google Gemini API key saved as GEMINI_API_KEY in .env.local (or an Anthropic key as ANTHROPIC_API_KEY). See README, &quot;Auto-fill leads&quot;.</dd></div>
          </dl>
        </div>
      </div>
    </Card>
  );
}

function LeadFinderStatus() {
  const db = useDb();
  const { data: settings } = useSettings();
  const [configured, setConfigured] = useState<boolean | undefined>(undefined);
  const [limit, setLimit] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/lead-finder").then((r) => r.json()).then((d) => setConfigured(!!d.configured)).catch(() => setConfigured(false));
  }, []);
  const current = limit ?? String(settings?.places_monthly_limit ?? 1000);
  const save = () => {
    const n = Number(current);
    if (!Number.isInteger(n) || n < 0) return toast.error("Enter a whole number, 0 or more.");
    withToast(() => db.updateSettings({ places_monthly_limit: n }), "Monthly search limit saved");
  };
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2"><Radar className="h-4 w-4 text-muted" /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-fg">Lead finder (Google Places)</span>
            {configured === undefined ? null : configured ? <Badge tone="green">Connected</Badge> : <Badge tone="amber">Needs credentials</Badge>}
          </div>
          <p className="mt-1 text-[13px] text-muted">Search Google Maps by business type and city, see which businesses have no website, and add them as leads.</p>
          <dl className="mt-3 grid gap-2 text-xs">
            <div><dt className="inline font-medium text-fg">Requires: </dt><dd className="inline text-muted">A Google Cloud API key with &quot;Places API (New)&quot; enabled, saved as GOOGLE_API_KEY in .env.local. Google requires a billing account but includes a free monthly allowance. See README, &quot;Lead finder and website audits&quot;.</dd></div>
          </dl>
          <div className="mt-3">
            <div className="mb-1.5 text-xs font-medium text-muted">Max searches per month</div>
            <div className="flex items-center gap-2">
              <Input type="number" min={0} step={1} value={current} onChange={(e) => setLimit(e.target.value)} className="w-32" aria-label="Max searches per month" />
              <Button onClick={save}>Save</Button>
            </div>
            <p className="mt-1.5 text-xs text-faint">The app stops searching at this number. Google&apos;s free allowance was 1,000 a month when this was built; check your Google Cloud billing page.</p>
          </div>
        </div>
      </div>
    </Card>
  );
}

function AuditStatus() {
  const [hasKey, setHasKey] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    fetch("/api/audit").then((r) => r.json()).then((d) => setHasKey(!!d.pagespeedKey)).catch(() => setHasKey(false));
  }, []);
  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2"><Gauge className="h-4 w-4 text-muted" /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-fg">Website audits (Google PageSpeed)</span>
            {hasKey === undefined ? null : hasKey ? <Badge tone="green">Connected (your key)</Badge> : <Badge tone="amber">Works without key, limited</Badge>}
          </div>
          <p className="mt-1 text-[13px] text-muted">Scores a lead&apos;s website for mobile speed, SEO, accessibility and basics, flags outdated sites and writes talking points for your call.</p>
          <dl className="mt-3 grid gap-2 text-xs">
            <div><dt className="inline font-medium text-fg">Requires: </dt><dd className="inline text-muted">Nothing for the basic checks. Speed and SEO scores come from Google PageSpeed Insights, whose shared keyless allowance is often used up. Enable &quot;PageSpeed Insights API&quot; on the same GOOGLE_API_KEY (free, about 25,000 audits a day).</dd></div>
          </dl>
        </div>
      </div>
    </Card>
  );
}

function Integrations() {
  return (
    <div className="space-y-4">
      <AutofillStatus />
      <LeadFinderStatus />
      <AuditStatus />
      <p className="text-[13px] text-muted">
        The integrations below are <strong className="text-fg">not connected</strong>. Each needs credentials from an outside service, so nothing here pretends to work.
        The data model is already prepared for each one.
      </p>
      {INTEGRATIONS.map((i) => (
        <Card key={i.name} className="p-4">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2"><i.icon className="h-4 w-4 text-muted" /></div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-fg">{i.name}</span>
                <Badge tone="amber">Needs credentials</Badge>
              </div>
              <p className="mt-1 text-[13px] text-muted">{i.what}</p>
              <dl className="mt-3 grid gap-2 text-xs">
                <div><dt className="inline font-medium text-fg">Requires: </dt><dd className="inline text-muted">{i.needs}</dd></div>
                <div><dt className="inline font-medium text-fg">Already prepared: </dt><dd className="inline text-muted">{i.ready}</dd></div>
              </dl>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

const EXPORT_TABLES = ["businesses", "calls", "emails", "email_templates", "client_services", "projects", "project_checklist_items", "tasks", "invoices", "invoice_items", "income", "expenses", "settings"];

function DataSettings() {
  const db = useDb();
  const confirm = useConfirm();
  const [busy, setBusy] = useState<string | null>(null);

  const exportAll = async () => {
    setBusy("export");
    await withToast(async () => {
      const out: Record<string, unknown> = { exported_at: new Date().toISOString(), app: "AgencyOS" };
      for (const t of EXPORT_TABLES) {
        const { data, error } = await supabase().from(t).select("*");
        if (error) throw new Error(`${t}: ${error.message}`);
        out[t] = data;
      }
      const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `agencyos-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    }, "Backup downloaded");
    setBusy(null);
  };

  const removeSample = async () => {
    if (!(await confirm({ title: "Remove sample data?", message: "All sample businesses, calls, emails, projects, invoices, payments, expenses and tasks are deleted. Your own businesses, expenses and templates are kept (anything you added to a sample business is removed with it).", confirmLabel: "Remove sample data" }))) return;
    setBusy("remove");
    await withToast(removeSampleData, "Sample data removed");
    db.refresh();
    setBusy(null);
  };

  const addSample = async () => {
    if (!(await confirm({ title: "Load sample data?", message: "About 24 example businesses with calls, emails, projects, invoices and expenses are added next to your own data. You can remove them again here.", confirmLabel: "Load sample data", danger: false }))) return;
    setBusy("load");
    await withToast(loadSampleData, "Sample data loaded");
    db.refresh();
    setBusy(null);
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Backup" description="Download everything as a JSON file. Do this before big clean-ups." />
        <CardBody><Button onClick={exportAll} loading={busy === "export"}><Download className="h-3.5 w-3.5" /> Download full backup</Button></CardBody>
      </Card>
      <Card>
        <CardHeader title="Sample data" description="Example records marked as sample, so they can be removed without touching your real data." />
        <CardBody className="flex flex-wrap gap-2">
          <Button variant="danger" onClick={removeSample} loading={busy === "remove"}><Trash2 className="h-3.5 w-3.5" /> Remove sample data</Button>
          <Button onClick={addSample} loading={busy === "load"}><Upload className="h-3.5 w-3.5" /> Load sample data</Button>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Where your data lives" />
        <CardBody className="flex items-start gap-3 text-[13px] text-muted">
          <Database className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Your data is stored in your own Supabase (PostgreSQL) database. Every row belongs to your account and is protected by row-level security, so other accounts cannot read it. Supabase also keeps daily backups on paid plans.</p>
        </CardBody>
      </Card>
    </div>
  );
}
