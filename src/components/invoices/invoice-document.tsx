import { INCOME_CATEGORIES, INVOICE_STATUSES, PAYMENT_METHODS, labelOf } from "@/lib/constants";
import { fmtDate, money } from "@/lib/format";
import type { Business, Income, InvoiceItem, InvoiceSummary, Settings } from "@/lib/types";

/** The printable invoice as it appears on screen and on paper (white page, real-invoice layout). */
export function InvoiceDocument({
  invoice, items, business, settings, payments,
}: { invoice: InvoiceSummary; items: InvoiceItem[]; business?: Business; settings?: Settings; payments: Income[] }) {
  const status = INVOICE_STATUSES.find((s) => s.value === invoice.effective_status);
  const stamp: Record<string, string> = { paid: "border-emerald-600 text-emerald-600", overdue: "border-red-600 text-red-600", cancelled: "border-gray-400 text-gray-400", partially_paid: "border-amber-600 text-amber-600" };
  return (
    <div className="invoice-page mx-auto w-full max-w-[820px] bg-white p-10 text-[13px] leading-relaxed text-gray-800 shadow-2xl shadow-black/40 print:max-w-none print:p-0 print:shadow-none sm:p-14">
      <div className="flex flex-wrap items-start justify-between gap-6">
        <div>
          <div className="text-2xl font-bold tracking-tight text-gray-900">{settings?.business_name ?? "Your Agency"}</div>
          <div className="mt-2 space-y-0.5 text-xs text-gray-500">
            {settings?.owner_name && <div>{settings.owner_name}</div>}
            {settings?.address && <div className="whitespace-pre-line">{settings.address}</div>}
            {settings?.email && <div>{settings.email}</div>}
            {settings?.phone && <div>{settings.phone}</div>}
            {settings?.website && <div>{settings.website}</div>}
            {settings?.tax_id && <div>Tax ID: {settings.tax_id}</div>}
          </div>
        </div>
        <div className="text-right">
          <div className="text-3xl font-light uppercase tracking-[0.2em] text-gray-400">Invoice</div>
          <div className="mt-2 text-sm font-semibold text-gray-900">{invoice.invoice_number}</div>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-6 border-y border-gray-200 py-6 sm:grid-cols-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Bill to</div>
          <div className="mt-1.5 font-semibold text-gray-900">{business?.name ?? "—"}</div>
          <div className="text-xs text-gray-500">
            {business?.contact_name && <div>{business.contact_name}</div>}
            {business?.address && <div>{business.address}</div>}
            {business?.city && <div>{business.city}</div>}
            {business?.email && <div>{business.email}</div>}
            {business?.phone && <div>{business.phone}</div>}
          </div>
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Invoice date</div>
          <div className="mt-1.5 text-gray-900">{fmtDate(invoice.issue_date)}</div>
          <div className="mt-3 text-[10px] font-semibold uppercase tracking-wider text-gray-400">Due date</div>
          <div className="mt-1.5 text-gray-900">{fmtDate(invoice.due_date)}</div>
        </div>
        <div className="col-span-2 sm:col-span-1 sm:text-right">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Amount due</div>
          <div className="mt-1.5 text-2xl font-bold text-gray-900 tabular">{money(invoice.effective_status === "cancelled" ? 0 : invoice.balance)}</div>
        </div>
      </div>

      <table className="mt-8 w-full text-left">
        <thead>
          <tr className="border-b-2 border-gray-900 text-[10px] uppercase tracking-wider text-gray-500">
            <th className="pb-2 font-semibold">Description</th>
            <th className="w-16 pb-2 text-right font-semibold">Qty</th>
            <th className="w-28 pb-2 text-right font-semibold">Unit price</th>
            <th className="w-28 pb-2 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.id} className="border-b border-gray-100">
              <td className="py-3 pr-4">
                <div className="text-gray-900">{it.description}</div>
                <div className="text-[11px] text-gray-400">{labelOf(INCOME_CATEGORIES, it.category)}</div>
              </td>
              <td className="py-3 text-right tabular">{Number(it.quantity)}</td>
              <td className="py-3 text-right tabular">{money(it.unit_price)}</td>
              <td className="py-3 text-right font-medium text-gray-900 tabular">{money(Number(it.quantity) * Number(it.unit_price))}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-6">
        <div className="pl-4">
          {stamp[invoice.effective_status] && (
            <div className={`rotate-[-8deg] rounded-md border-[3px] px-3 py-1 text-xl font-bold uppercase tracking-widest opacity-80 ${stamp[invoice.effective_status]}`}>
              {status?.label}
            </div>
          )}
        </div>
        <div className="w-full max-w-xs space-y-1.5 text-sm">
          <Row label="Subtotal" value={money(invoice.subtotal)} />
          <Row label={`Tax (${Number(invoice.tax_rate)}%)`} value={money(invoice.tax_amount)} />
          <div className="flex justify-between border-t border-gray-900 pt-2 text-base font-bold text-gray-900"><span>Total</span><span className="tabular">{money(invoice.total)}</span></div>
          {Number(invoice.amount_paid) > 0 && <Row label="Paid" value={`− ${money(invoice.amount_paid)}`} className="text-emerald-700" />}
          <div className="flex justify-between rounded bg-gray-100 px-2 py-1.5 font-semibold text-gray-900"><span>Balance due</span><span className="tabular">{money(invoice.effective_status === "cancelled" ? 0 : invoice.balance)}</span></div>
        </div>
      </div>

      {payments.length > 0 && (
        <div className="mt-8">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Payments received</div>
          <table className="mt-2 w-full text-xs">
            <tbody>
              {payments.map((p) => (
                <tr key={p.id} className="border-b border-gray-100">
                  <td className="py-1.5">{fmtDate(p.received_on)}</td>
                  <td className="py-1.5 text-gray-500">{labelOf(PAYMENT_METHODS, p.method)}{p.reference ? ` · ${p.reference}` : ""}</td>
                  <td className="py-1.5 text-right tabular">{money(p.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(settings?.payment_instructions || invoice.notes) && (
        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          {settings?.payment_instructions && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Payment details</div>
              <p className="mt-1.5 whitespace-pre-line text-xs text-gray-600">{settings.payment_instructions}</p>
            </div>
          )}
          {invoice.notes && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">Notes</div>
              <p className="mt-1.5 whitespace-pre-line text-xs text-gray-600">{invoice.notes}</p>
            </div>
          )}
        </div>
      )}

      {settings?.invoice_footer && <div className="mt-12 border-t border-gray-200 pt-4 text-center text-xs text-gray-400">{settings.invoice_footer}</div>}
    </div>
  );
}

function Row({ label, value, className }: { label: string; value: string; className?: string }) {
  return <div className={`flex justify-between text-gray-600 ${className ?? ""}`}><span>{label}</span><span className="tabular">{value}</span></div>;
}
