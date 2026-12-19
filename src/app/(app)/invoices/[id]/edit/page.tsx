"use client";

import { useParams } from "next/navigation";
import { FileText } from "lucide-react";
import { InvoiceEditor } from "@/components/invoices/invoice-editor";
import { EmptyState, LoadingBlock } from "@/components/ui/misc";
import { useSettings, useTable } from "@/lib/db";

export default function EditInvoicePage() {
  const { id } = useParams<{ id: string }>();
  const invoices = useTable("invoices");
  const items = useTable("invoice_items");
  const settings = useSettings();
  if (invoices.isLoading || items.isLoading || settings.isLoading) return <LoadingBlock />;
  const invoice = invoices.data?.find((i) => i.id === id);
  if (!invoice) return <EmptyState icon={FileText} title="Invoice not found" />;
  return <InvoiceEditor invoice={invoice} items={(items.data ?? []).filter((i) => i.invoice_id === id)} />;
}
