"use client";

import { useMemo } from "react";
import { Select } from "@/components/ui/input";
import { useTable } from "@/lib/db";
import type { Business } from "@/lib/types";

/** Dropdown of businesses; clients are grouped first when clientsFirst is set. */
export function BusinessSelect({
  value, onChange, invalid, allowEmpty = false, emptyLabel = "— None —", onlyClients = false, disabled,
}: {
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
  allowEmpty?: boolean;
  emptyLabel?: string;
  onlyClients?: boolean;
  disabled?: boolean;
}) {
  const { data = [] } = useTable("businesses");
  const { clients, leads } = useMemo(() => {
    const sorted = [...data].sort((a, b) => a.name.localeCompare(b.name));
    return { clients: sorted.filter((b) => b.client_status), leads: sorted.filter((b) => !b.client_status) };
  }, [data]);

  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} invalid={invalid} disabled={disabled}>
      <option value="">{allowEmpty ? emptyLabel : "Select a business…"}</option>
      {clients.length > 0 && (
        <optgroup label="Clients">
          {clients.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </optgroup>
      )}
      {!onlyClients && leads.length > 0 && (
        <optgroup label="Leads">
          {leads.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </optgroup>
      )}
    </Select>
  );
}

export function useBusinessMap() {
  const { data = [] } = useTable("businesses");
  return useMemo(() => new Map<string, Business>(data.map((b) => [b.id, b])), [data]);
}
