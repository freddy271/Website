"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Download, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { OptionBadge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/ui/table";
import { Avatar, EmptyState, ErrorBlock, LoadingBlock, PageHeader } from "@/components/ui/misc";
import { StatCard } from "@/components/ui/stat";
import { SearchInput, matches } from "@/components/ui/search";
import { CLIENT_STATUSES, labelOf } from "@/lib/constants";
import { useTable } from "@/lib/db";
import { fmtDate, money } from "@/lib/format";
import { clientFinancials, isActiveProject, mrr } from "@/lib/metrics";
import { downloadCsv } from "@/lib/csv";
import type { Business } from "@/lib/types";

type Row = Business & { paid: number; owed: number; monthly: number; activeProjects: number; projectCount: number };

export default function ClientsPage() {
  const router = useRouter();
  const { data: businesses = [], isLoading, error } = useTable("businesses");
  const { data: invoices = [] } = useTable("invoices");
  const { data: income = [] } = useTable("income");
  const { data: services = [] } = useTable("client_services");
  const { data: projects = [] } = useTable("projects");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");

  const clients: Row[] = useMemo(
    () =>
      businesses
        .filter((b) => b.client_status)
        .map((b) => {
          const f = clientFinancials(b.id, invoices, income, services);
          const p = projects.filter((x) => x.business_id === b.id);
          return { ...b, paid: f.totalPaid, owed: f.outstanding, monthly: f.mrr, activeProjects: p.filter(isActiveProject).length, projectCount: p.length };
        }),
    [businesses, invoices, income, services, projects],
  );
  const rows = clients.filter((c) => (!status || c.client_status === status) && matches(query, c.name, c.contact_name, c.email, c.city));

  const columns: Column<Row>[] = [
    {
      key: "name", header: "Client", sortValue: (c) => c.name.toLowerCase(),
      cell: (c) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={c.name} />
          <div><div className="font-medium text-fg">{c.name}</div><div className="text-xs text-muted">{c.contact_name ?? "—"}</div></div>
        </div>
      ),
    },
    { key: "status", header: "Status", sortValue: (c) => c.client_status, cell: (c) => <OptionBadge options={CLIENT_STATUSES} value={c.client_status} /> },
    { key: "since", header: "Client since", sortValue: (c) => c.client_since, cell: (c) => <span className="text-muted">{fmtDate(c.client_since)}</span> },
    { key: "projects", header: "Projects", align: "right", sortValue: (c) => c.projectCount, cell: (c) => <span className="text-muted">{c.projectCount}{c.activeProjects ? <span className="text-active"> · {c.activeProjects} active</span> : ""}</span> },
    { key: "mrr", header: "Monthly", align: "right", sortValue: (c) => c.monthly, cell: (c) => <span className="text-muted">{c.monthly ? money(c.monthly) : "—"}</span> },
    { key: "paid", header: "Total paid", align: "right", sortValue: (c) => c.paid, cell: (c) => <span className="text-revenue">{money(c.paid)}</span> },
    { key: "owed", header: "Outstanding", align: "right", sortValue: (c) => c.owed, cell: (c) => <span className={c.owed > 0 ? "text-expense" : "text-faint"}>{money(c.owed)}</span> },
  ];

  const active = clients.filter((c) => c.client_status === "active");

  return (
    <>
      <PageHeader
        title="Clients"
        description="Businesses that have bought from you. Convert a lead from its profile page."
        actions={
          <>
            <Button disabled={!rows.length} onClick={() => downloadCsv("clients.csv", rows.map((c) => ({ Client: c.name, Contact: c.contact_name, Email: c.email, Phone: c.phone, Status: labelOf(CLIENT_STATUSES, c.client_status), "Client since": c.client_since, "Total paid": c.paid.toFixed(2), Outstanding: c.owed.toFixed(2), "Monthly recurring": c.monthly.toFixed(2) })))}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Link href="/leads"><Button variant="primary">Go to leads</Button></Link>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Active clients" value={active.length} icon={Users} tone="active" />
        <StatCard label="Lifetime revenue" value={money(clients.reduce((s, c) => s + c.paid, 0))} tone="revenue" />
        <StatCard label="Outstanding" value={money(clients.reduce((s, c) => s + c.owed, 0))} tone="expense" />
        <StatCard label="Recurring / month" value={money(mrr(services))} tone="brand" />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <SearchInput value={query} onChange={setQuery} placeholder="Search clients…" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-40">
            <option value="">All statuses</option>
            {CLIENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </div>
        {isLoading ? <LoadingBlock /> : error ? <div className="p-4"><ErrorBlock error={error} /></div> : (
          <DataTable
            rows={rows}
            columns={columns}
            defaultSort={{ key: "paid", dir: "desc" }}
            onRowClick={(c) => router.push(`/clients/${c.id}`)}
            empty={<EmptyState icon={Users} title={clients.length ? "No clients match" : "No clients yet"} description="Open a lead and click “Convert to client” when they buy." />}
          />
        )}
      </Card>
    </>
  );
}
