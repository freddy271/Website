"use client";

import { auditColumns, VERDICTS, type WebsiteAudit } from "@/lib/audit";
import { supabase } from "@/lib/supabase";

/** Calls a signed-in API route with the user's session token. */
export async function postApi<T>(path: string, payload: unknown): Promise<T> {
  const { data } = await supabase().auth.getSession();
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token ?? ""}` },
    body: JSON.stringify(payload),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body as T;
}

/** Runs a website audit on the server. Does not save anything. */
export async function fetchAudit(url: string, context: { category?: string | null; city?: string | null } = {}) {
  const { audit } = await postApi<{ audit: WebsiteAudit }>("/api/audit", { url, ...context });
  return audit;
}

/** Saves an audit on a business and adds it to the business's history. */
export async function saveAudit(businessId: string, audit: WebsiteAudit) {
  const sb = supabase();
  const { error } = await sb.from("businesses").update(auditColumns(audit)).eq("id", businessId);
  if (error) {
    if (/website_audit|website_verdict/.test(error.message)) throw new Error("The database is missing the website audit update. Run the newest file in supabase/migrations (see README).");
    throw new Error(error.message);
  }
  const label = VERDICTS.find((v) => v.value === audit.verdict)?.label ?? audit.verdict;
  await sb.from("activity_log").insert({
    kind: "website_audit",
    title: `Website audited: ${audit.overall ?? "–"}/100 (${label})`,
    business_id: businessId,
  });
}

/** Audits a business's site and saves the result. */
export async function auditBusiness(b: { id: string; website: string | null; category: string | null; city: string | null }) {
  if (!b.website) throw new Error("This lead has no website to audit.");
  const audit = await fetchAudit(b.website, { category: b.category, city: b.city });
  await saveAudit(b.id, audit);
  return audit;
}
