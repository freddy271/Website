import { analyseHtml, buildAudit, parsePageSpeed, type AuditContext, type HtmlFacts, type PageSpeedResult, type WebsiteAudit } from "@/lib/audit";
import { pageSpeedKey } from "./google";
import { fetchPage, normaliseUrl, PageReadError } from "./page-reader";

const PSI = "https://www.googleapis.com/pagespeedonline/v5/runPagespeed";

/** Runs Google PageSpeed Insights (mobile). Returns a friendly note instead of throwing. */
async function runPageSpeed(url: string): Promise<{ result: PageSpeedResult | null; note: string | null }> {
  const params = new URLSearchParams({ url, strategy: "mobile" });
  for (const c of ["PERFORMANCE", "ACCESSIBILITY", "BEST_PRACTICES", "SEO"]) params.append("category", c);
  const key = pageSpeedKey();
  if (key) params.set("key", key);
  try {
    const res = await fetch(`${PSI}?${params}`, { signal: AbortSignal.timeout(75_000) });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return { result: parsePageSpeed(body), note: null };
    const msg: string = body?.error?.message ?? "";
    if (res.status === 429) {
      return {
        result: null,
        note: key
          ? "Google PageSpeed's daily limit for your key is used up. Speed and SEO scores will work again tomorrow."
          : "Google PageSpeed's shared free allowance is used up. Add a free Google API key (see README) for reliable speed and SEO scores.",
      };
    }
    if (res.status === 400 || res.status === 500) {
      return { result: null, note: `Google PageSpeed couldn't load the site${msg ? `: ${msg.replace(/^Lighthouse returned error:\s*/i, "").slice(0, 160)}` : "."}` };
    }
    if (res.status === 403) return { result: null, note: "Your Google API key isn't allowed to use PageSpeed Insights. Enable \"PageSpeed Insights API\" for it (see README)." };
    return { result: null, note: `Google PageSpeed failed (error ${res.status}).` };
  } catch {
    return { result: null, note: "Google PageSpeed took too long to answer. Try again in a minute." };
  }
}

/** Downloads the home page and runs PageSpeed at the same time, then scores both. */
export async function auditWebsite(rawUrl: string, context: AuditContext = {}): Promise<WebsiteAudit> {
  const url = normaliseUrl(rawUrl).toString();
  const [page, ps] = await Promise.all([
    fetchPage(url).then(
      (p) => ({ facts: analyseHtml(p.html, p.url, p.ms) as HtmlFacts | null, finalUrl: p.url, note: null as string | null }),
      (e) => ({ facts: null, finalUrl: url, note: e instanceof PageReadError ? e.message.replace(/ Try a screenshot instead\.?/, "") : "Couldn't download the page." }),
    ),
    runPageSpeed(url),
  ]);
  return buildAudit({
    url: page.finalUrl,
    html: page.facts,
    pagespeed: ps.result,
    pagespeedNote: ps.note,
    fetchNote: page.note,
    context,
  });
}
