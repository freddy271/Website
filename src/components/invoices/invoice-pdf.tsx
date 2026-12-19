"use client";

import { Document, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import { INCOME_CATEGORIES, PAYMENT_METHODS, labelOf } from "@/lib/constants";
import { fmtDate, money } from "@/lib/format";
import type { Business, Income, InvoiceItem, InvoiceSummary, Settings } from "@/lib/types";

const s = StyleSheet.create({
  page: { padding: 48, fontSize: 10, fontFamily: "Helvetica", color: "#1f2937" },
  row: { flexDirection: "row", justifyContent: "space-between" },
  agency: { fontSize: 18, fontFamily: "Helvetica-Bold", color: "#111827" },
  muted: { color: "#6b7280", fontSize: 9, marginTop: 2 },
  title: { fontSize: 22, color: "#9ca3af", letterSpacing: 4, textAlign: "right" },
  number: { fontSize: 11, fontFamily: "Helvetica-Bold", textAlign: "right", marginTop: 4 },
  meta: { flexDirection: "row", marginTop: 28, paddingVertical: 14, borderTopWidth: 1, borderBottomWidth: 1, borderColor: "#e5e7eb" },
  label: { fontSize: 7.5, color: "#9ca3af", fontFamily: "Helvetica-Bold", letterSpacing: 1, marginBottom: 4 },
  th: { flexDirection: "row", borderBottomWidth: 1.5, borderColor: "#111827", paddingBottom: 5, marginTop: 24, fontSize: 7.5, color: "#6b7280", fontFamily: "Helvetica-Bold", letterSpacing: 1 },
  tr: { flexDirection: "row", borderBottomWidth: 0.5, borderColor: "#f3f4f6", paddingVertical: 7 },
  cDesc: { flex: 1, paddingRight: 8 },
  cQty: { width: 40, textAlign: "right" },
  cPrice: { width: 80, textAlign: "right" },
  cAmt: { width: 80, textAlign: "right" },
  totals: { width: 220 },
  tRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 2, color: "#4b5563" },
  total: { flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderColor: "#111827", paddingTop: 5, marginTop: 4, fontFamily: "Helvetica-Bold", fontSize: 12, color: "#111827" },
  balance: { flexDirection: "row", justifyContent: "space-between", backgroundColor: "#f3f4f6", padding: 5, marginTop: 4, fontFamily: "Helvetica-Bold" },
  footer: { position: "absolute", bottom: 32, left: 48, right: 48, textAlign: "center", fontSize: 8, color: "#9ca3af", borderTopWidth: 0.5, borderColor: "#e5e7eb", paddingTop: 8 },
  stamp: { marginLeft: 12, borderWidth: 2.5, paddingHorizontal: 10, paddingVertical: 4, fontSize: 16, fontFamily: "Helvetica-Bold", letterSpacing: 3, transform: "rotate(-12deg)" },
});

interface Props { invoice: InvoiceSummary; items: InvoiceItem[]; business?: Business; settings?: Settings; payments: Income[] }

function InvoicePdf({ invoice, items, business, settings, payments }: Props) {
  const balance = invoice.effective_status === "cancelled" ? 0 : Number(invoice.balance);
  const stampColor = { paid: "#059669", overdue: "#dc2626", cancelled: "#9ca3af", partially_paid: "#d97706" }[invoice.effective_status as string];
  const stampText = { paid: "PAID", overdue: "OVERDUE", cancelled: "CANCELLED", partially_paid: "PARTIALLY PAID" }[invoice.effective_status as string];
  return (
    <Document title={`Invoice ${invoice.invoice_number}`} author={settings?.business_name}>
      <Page size="A4" style={s.page}>
        <View style={s.row}>
          <View>
            <Text style={s.agency}>{settings?.business_name ?? "Your Agency"}</Text>
            {[settings?.owner_name, settings?.address, settings?.email, settings?.phone, settings?.website, settings?.tax_id ? `Tax ID: ${settings.tax_id}` : null]
              .filter(Boolean)
              .map((l, i) => <Text key={i} style={s.muted}>{l}</Text>)}
          </View>
          <View>
            <Text style={s.title}>INVOICE</Text>
            <Text style={s.number}>{invoice.invoice_number}</Text>
          </View>
        </View>

        <View style={s.meta}>
          <View style={{ flex: 1.3 }}>
            <Text style={s.label}>BILL TO</Text>
            <Text style={{ fontFamily: "Helvetica-Bold", color: "#111827" }}>{business?.name ?? "—"}</Text>
            {[business?.contact_name, business?.address, business?.city, business?.email, business?.phone].filter(Boolean).map((l, i) => <Text key={i} style={s.muted}>{l}</Text>)}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>INVOICE DATE</Text>
            <Text>{fmtDate(invoice.issue_date)}</Text>
            <Text style={[s.label, { marginTop: 10 }]}>DUE DATE</Text>
            <Text>{fmtDate(invoice.due_date)}</Text>
          </View>
          <View style={{ flex: 1, alignItems: "flex-end" }}>
            <Text style={s.label}>AMOUNT DUE</Text>
            <Text style={{ fontSize: 18, fontFamily: "Helvetica-Bold", color: "#111827" }}>{money(balance)}</Text>
          </View>
        </View>

        <View style={s.th}>
          <Text style={s.cDesc}>DESCRIPTION</Text>
          <Text style={s.cQty}>QTY</Text>
          <Text style={s.cPrice}>UNIT PRICE</Text>
          <Text style={s.cAmt}>AMOUNT</Text>
        </View>
        {items.map((it) => (
          <View key={it.id} style={s.tr} wrap={false}>
            <View style={s.cDesc}>
              <Text style={{ color: "#111827" }}>{it.description}</Text>
              <Text style={{ fontSize: 8, color: "#9ca3af", marginTop: 1 }}>{labelOf(INCOME_CATEGORIES, it.category)}</Text>
            </View>
            <Text style={s.cQty}>{Number(it.quantity)}</Text>
            <Text style={s.cPrice}>{money(it.unit_price)}</Text>
            <Text style={[s.cAmt, { fontFamily: "Helvetica-Bold", color: "#111827" }]}>{money(Number(it.quantity) * Number(it.unit_price))}</Text>
          </View>
        ))}

        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 14 }}>
        <View>{stampColor ? <Text style={[s.stamp, { color: stampColor, borderColor: stampColor }]}>{stampText}</Text> : null}</View>
        <View style={s.totals}>
          <View style={s.tRow}><Text>Subtotal</Text><Text>{money(invoice.subtotal)}</Text></View>
          <View style={s.tRow}><Text>Tax ({Number(invoice.tax_rate)}%)</Text><Text>{money(invoice.tax_amount)}</Text></View>
          <View style={s.total}><Text>Total</Text><Text>{money(invoice.total)}</Text></View>
          {Number(invoice.amount_paid) > 0 && <View style={[s.tRow, { color: "#047857" }]}><Text>Paid</Text><Text>- {money(invoice.amount_paid)}</Text></View>}
          <View style={s.balance}><Text>Balance due</Text><Text>{money(balance)}</Text></View>
        </View>
        </View>

        {payments.length > 0 && (
          <View style={{ marginTop: 22 }}>
            <Text style={s.label}>PAYMENTS RECEIVED</Text>
            {payments.map((p) => (
              <View key={p.id} style={[s.row, { paddingVertical: 2, fontSize: 9 }]}>
                <Text>{fmtDate(p.received_on)} · {labelOf(PAYMENT_METHODS, p.method)}</Text>
                <Text>{money(p.amount)}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={{ flexDirection: "row", marginTop: 26, gap: 24 }}>
          {settings?.payment_instructions ? (
            <View style={{ flex: 1 }}><Text style={s.label}>PAYMENT DETAILS</Text><Text style={{ fontSize: 9, color: "#4b5563" }}>{settings.payment_instructions}</Text></View>
          ) : null}
          {invoice.notes ? (
            <View style={{ flex: 1 }}><Text style={s.label}>NOTES</Text><Text style={{ fontSize: 9, color: "#4b5563" }}>{invoice.notes}</Text></View>
          ) : null}
        </View>

        {settings?.invoice_footer ? <Text style={s.footer} fixed>{settings.invoice_footer}</Text> : null}
      </Page>
    </Document>
  );
}

/** Builds the PDF in the browser and downloads it. */
export async function downloadInvoicePdf(props: Props) {
  const blob = await pdf(<InvoicePdf {...props} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${props.invoice.invoice_number}${props.business ? ` - ${props.business.name}` : ""}.pdf`.replace(/[\\/:*?"<>|]/g, "");
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
