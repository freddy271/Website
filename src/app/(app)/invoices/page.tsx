"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, Download, FileText, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { OptionBadge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/table";
import { EmptyState, ErrorBlock, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { SearchInput, matches } from "@/components/ui/search";
import { BusinessLink } from "@/components/common/business-link";
import { useBusinessMap } from "@/components/common/business-select";
import { INVOICE_STATUSES, labelOf } from "@/lib/constants";
import { useTable } from "@/lib/db";
import { fmtDate, money } from "@/lib/format";
import { isReceivable, outstanding } from "@/lib/metrics";
import { downloadCsv } from "@/lib/csv";
import type { InvoiceSummary } from "@/lib/types";
import { cn } from "@/lib/utils";

export default function InvoicesPage() {
  const router = useRouter();
  const { data = [], isLoading, error } = useTable("invoices");
  const businesses = useBusinessMap();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");

  const rows = useMemo(
    () => data.filter((i) => (!status || (status === "unpaid" ? isReceivable(i) : i.effective_status === status)) && matches(query, i.invoice_number, businesses.get(i.business_id)?.name, i.notes)),
    [data, status, query, businesses],
  );

  const overdue = data.filter((i) => i.effective_status === "overdue");
  const paid = data.filter((i) => i.effective_status === "paid");
  const drafts = data.filter((i) => i.effective_status === "draft");

  const columns: Column<InvoiceSummary>[] = [
    { key: "number", header: "Invoice", sortValue: (i) => i.invoice_number, cell: (i) => <span className="font-medium text-fg">{i.invoice_number}</span> },
    { key: "client", header: "Client", sortValue: (i) => businesses.get(i.business_id)?.name, cell: (i) => <BusinessLink business={businesses.get(i.business_id)} /> },
    { key: "status", header: "Status", sortValue: (i) => i.effective_status, cell: (i) => <OptionBadge options={INVOICE_STATUSES} value={i.effective_status} /> },
    { key: "issued", header: "Issued", sortValue: (i) => i.issue_date, cell: (i) => <span className="text-muted">{fmtDate(i.issue_date)}</span> },
    { key: "due", header: "Due", sortValue: (i) => i.due_date, cell: (i) => <span className={cn(i.effective_status === "overdue" ? "text-expense" : "text-muted")}>{fmtDate(i.due_date)}</span> },
    { key: "total", header: "Total", align: "right", sortValue: (i) => Number(i.total), cell: (i) => money(i.total) },
    { key: "paid", header: "Paid", align: "right", sortValue: (i) => Number(i.amount_paid), cell: (i) => <span className={Number(i.amount_paid) ? "text-revenue" : "text-faint"}>{money(i.amount_paid)}</span> },
    { key: "balance", header: "Balance", align: "right", sortValue: (i) => (i.status === "cancelled" ? 0 : Number(i.balance)), cell: (i) => <span className={isReceivable(i) ? (i.effective_status === "overdue" ? "font-medium text-expense" : "text-fg") : "text-faint"}>{money(i.status === "cancelled" ? 0 : i.balance)}</span> },
  ];

  return (
    <>
      <PageHeader
        title="Invoices"
        description="Create invoices, record payments and track what you're owed."
        actions={
          <>
            <Button disabled={!rows.length} onClick={() => downloadCsv("invoices.csv", rows.map((i) => ({ Invoice: i.invoice_number, Client: businesses.get(i.business_id)?.name, Status: labelOf(INVOICE_STATUSES, i.effective_status), Issued: i.issue_date, Due: i.due_date, Subtotal: i.subtotal, Tax: i.tax_amount, Total: i.total, Paid: i.amount_paid, Balance: i.balance })))}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Link href="/invoices/new"><Button variant="primary"><Plus className="h-3.5 w-3.5" /> New invoice</Button></Link>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Outstanding" value={money(outstanding(data))} sub={`${data.filter(isReceivable).length} unpaid invoices`} icon={Clock} tone="warn" />
        <StatCard label="Overdue" value={money(overdue.reduce((s, i) => s + Number(i.balance), 0))} sub={`${overdue.length} invoices`} icon={AlertTriangle} tone="expense" />
        <StatCard label="Collected" value={money(data.reduce((s, i) => s + Number(i.amount_paid), 0))} sub={`${paid.length} fully paid`} icon={CheckCircle2} tone="revenue" />
        <StatCard label="Drafts" value={drafts.length} sub={money(drafts.reduce((s, i) => s + Number(i.total), 0))} icon={FileText} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <SearchInput value={query} onChange={setQuery} placeholder="Search number or client…" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
            <option value="">All statuses</option>
            <option value="unpaid">Unpaid (any)</option>
            {INVOICE_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </div>
        {isLoading ? <LoadingBlock /> : error ? <div className="p-4"><ErrorBlock error={error} /></div> : (
          <DataTable
            rows={rows}
            columns={columns}
            defaultSort={{ key: "issued", dir: "desc" }}
            onRowClick={(i) => router.push(`/invoices/${i.id}`)}
            rowClassName={(i) => (i.effective_status === "overdue" ? "bg-expense/[0.03]" : undefined)}
            empty={<EmptyState icon={FileText} title={data.length ? "No invoices match" : "No invoices yet"} action={!data.length && <Link href="/invoices/new"><Button variant="primary">Create your first invoice</Button></Link>} />}
          />
        )}
      </Card>
    </>
  );
}
