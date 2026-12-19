"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { InvoiceEditor } from "@/components/invoices/invoice-editor";
import { LoadingBlock } from "@/components/ui/misc";
import { useSettings, useTable } from "@/lib/db";

export default function NewInvoicePage() {
  return <Suspense><NewInvoice /></Suspense>;
}

function NewInvoice() {
  const params = useSearchParams();
  const settings = useSettings();
  const projects = useTable("projects");
  if (settings.isLoading || projects.isLoading) return <LoadingBlock />;
  return <InvoiceEditor defaultBusiness={params.get("business") ?? undefined} defaultProject={params.get("project") ?? undefined} />;
}
