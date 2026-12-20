// Website audit: shared types, HTML checks, scoring and sales talking points.
// Pure functions only (no imports), so the same code runs on the server and in the browser.

export type Verdict = "good" | "needs_work" | "outdated" | "unreachable";

export const VERDICTS: { value: Verdict; label: string; tone: "green" | "amber" | "red" | "gray" }[] = [
  { value: "outdated", label: "Outdated site", tone: "red" },
  { value: "unreachable", label: "Site didn't load", tone: "red" },
  { value: "needs_work", label: "Needs work", tone: "amber" },
  { value: "good", label: "Good site", tone: "green" },
];

export interface AuditCheck {
  id: string;
  label: string;
  pass: boolean;
  /** Plain-language explanation of the result. */
  detail: string;
}

export interface AuditScores {
  /** Google PageSpeed scores, 0-100, measured on a phone. null when PageSpeed couldn't run. */
  performance: number | null;
  accessibility: number | null;
  best_practices: number | null;
  seo: number | null;
  /** Our own checks of the page HTML, 0-100. null when the page couldn't be downloaded. */
  basics: number | null;
}

export interface AuditMetrics {
  /** Largest Contentful Paint on mobile (when the main content appears), ms. */
  lcp_ms: number | null;
  fcp_ms: number | null;
  tbt_ms: number | null;
  cls: number | null;
  /** Total download size of the page with images and scripts, bytes. */
  page_bytes: number | null;
}

export interface WebsiteAudit {
  version: 1;
  url: string;
  audited_at: string;
  verdict: Verdict;
  /** Weighted overall score 0-100, null if nothing could be measured. */
  overall: number | null;
  scores: AuditScores;
  /** Mobile-friendly: has a mobile viewport and no PageSpeed mobile failures. null if unknown. */
  mobile_friendly: boolean | null;
  metrics: AuditMetrics;
  checks: AuditCheck[];
  talking_points: string[];
  copyright_year: number | null;
  generator: string | null;
  pagespeed: "ok" | "failed";
  /** Why PageSpeed failed, if it did. */
  pagespeed_note: string | null;
  /** Why the page couldn't be downloaded directly, if it couldn't. */
  fetch_note: string | null;
}

/** Facts pulled from the raw HTML of the home page. */
export interface HtmlFacts {
  https: boolean;
  viewport: boolean;
  title: string;
  metaDescription: string;
  hasH1: boolean;
  copyrightYear: number | null;
  telLink: boolean;
  contactForm: boolean;
  emailLink: boolean;
  structuredData: boolean;
  ogImage: boolean;
  favicon: boolean;
  generator: string | null;
  outdatedTech: string[];
  htmlMs: number;
}

export interface PageSpeedResult {
  scores: Pick<AuditScores, "performance" | "accessibility" | "best_practices" | "seo">;
  metrics: AuditMetrics;
  viewportPass: boolean | null;
}

export interface AuditContext {
  category?: string | null;
  city?: string | null;
  now?: Date;
}

// ---------------------------------------------------------------- HTML analysis

const attr = (tag: string, name: string) =>
  tag.match(new RegExp(`${name}\\s*=\\s*["']([^"']*)["']`, "i"))?.[1]?.trim() ?? "";

function metaContent(html: string, key: string) {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    if ((attr(tag, "name") || attr(tag, "property")).toLowerCase() === key) return attr(tag, "content");
  }
  return "";
}

/** Latest year mentioned next to a copyright sign, e.g. "© 2014-2017" -> 2017. */
export function findCopyrightYear(html: string, now = new Date()): number | null {
  const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ");
  const years: number[] = [];
  for (const m of text.matchAll(/(?:©|&copy;|&#169;|\(c\)|copyright)([^\n]{0,60})/gi)) {
    for (const y of m[1].matchAll(/\b(19[89]\d|20\d\d)\b/g)) years.push(Number(y[1]));
  }
  const valid = years.filter((y) => y <= now.getFullYear() + 1);
  return valid.length ? Math.max(...valid) : null;
}

function detectOutdatedTech(html: string): string[] {
  const found: string[] = [];
  if (/\.swf\b|application\/x-shockwave-flash/i.test(html)) found.push("Flash");
  if (/<frameset\b/i.test(html)) found.push("frames");
  if (/<marquee\b/i.test(html)) found.push("scrolling marquee text");
  if ((html.match(/<font\b/gi) ?? []).length >= 3) found.push("old <font> styling");
  if (/<center\b/i.test(html)) found.push("<center> tags");
  if (/jquery[-.]1\.\d+(\.\d+)?(\.min)?\.js|jquery\/1\.\d/i.test(html)) found.push("jQuery 1.x");
  if (/bootstrap[-./]?[23]\.\d/i.test(html)) found.push("an old Bootstrap version");
  const tables = (html.match(/<table\b/gi) ?? []).length;
  const divs = (html.match(/<div\b/gi) ?? []).length;
  if (tables >= 4 && tables * 3 > divs) found.push("table-based layout");
  return found;
}

export function analyseHtml(html: string, finalUrl: string, htmlMs: number, now = new Date()): HtmlFacts {
  const viewportTag = [...html.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]).find((t) => attr(t, "name").toLowerCase() === "viewport");
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " ").trim();
  const hrefs = [...html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
  return {
    https: finalUrl.startsWith("https://"),
    viewport: !!viewportTag && /width\s*=\s*device-width/i.test(attr(viewportTag, "content")),
    title,
    metaDescription: metaContent(html, "description"),
    hasH1: /<h1\b/i.test(html),
    copyrightYear: findCopyrightYear(html, now),
    telLink: hrefs.some((h) => /^tel:/i.test(h)),
    emailLink: hrefs.some((h) => /^mailto:/i.test(h)),
    contactForm: /<form\b/i.test(html) || /calendly|jotform|typeform|wpforms|contact-form-7|wpcf7|formspree|hsforms/i.test(html),
    structuredData: /application\/ld\+json/i.test(html) || /itemtype\s*=\s*["']https?:\/\/schema\.org/i.test(html),
    ogImage: !!metaContent(html, "og:image"),
    favicon: /<link\b[^>]*rel\s*=\s*["'][^"']*icon[^"']*["']/i.test(html),
    generator: metaContent(html, "generator") || null,
    outdatedTech: detectOutdatedTech(html),
    htmlMs,
  };
}

/** Turns HTML facts into pass/fail checks, each with a weight for the basics score. */
function htmlChecks(f: HtmlFacts, now: Date): (AuditCheck & { weight: number })[] {
  const year = now.getFullYear();
  const checks: (AuditCheck & { weight: number })[] = [
    {
      id: "https", label: "Secure (HTTPS)", weight: 3, pass: f.https,
      detail: f.https ? "Has an SSL certificate." : "No SSL certificate. Chrome shows a \"Not secure\" warning.",
    },
    {
      id: "viewport", label: "Built for phones", weight: 3, pass: f.viewport,
      detail: f.viewport ? "Has a mobile layout setting." : "No mobile layout setting, so phones show a shrunk desktop page.",
    },
    {
      id: "title", label: "Page title", weight: 1, pass: f.title.length >= 10 && f.title.length <= 70,
      detail: f.title ? `"${f.title.slice(0, 80)}"${f.title.length > 70 ? " (too long for Google)" : f.title.length < 10 ? " (too short)" : ""}` : "Missing. Google shows no proper title in search results.",
    },
    {
      id: "description", label: "Search description", weight: 1, pass: f.metaDescription.length >= 50,
      detail: f.metaDescription ? (f.metaDescription.length < 50 ? "Very short." : "Present.") : "Missing. Google picks random text for the search result.",
    },
    { id: "h1", label: "Main heading", weight: 1, pass: f.hasH1, detail: f.hasH1 ? "Present." : "No main (H1) heading, which weakens search ranking." },
    {
      id: "tel", label: "Tap-to-call phone", weight: 1, pass: f.telLink,
      detail: f.telLink ? "Phone number is tappable on mobile." : "Phone number isn't a tap-to-call link.",
    },
    {
      id: "contact", label: "Contact form or email link", weight: 1, pass: f.contactForm || f.emailLink,
      detail: f.contactForm ? "Has a form." : f.emailLink ? "Has an email link (no form)." : "No contact form or email link on the home page.",
    },
    {
      id: "schema", label: "Business info for Google", weight: 1, pass: f.structuredData,
      detail: f.structuredData ? "Has structured data (address, hours etc.)." : "No structured data, so Google can't read hours and address from the site.",
    },
    { id: "og", label: "Social share preview", weight: 0.5, pass: f.ogImage, detail: f.ogImage ? "Has a share image." : "Links shared on Facebook/text show no preview image." },
    { id: "favicon", label: "Browser tab icon", weight: 0.5, pass: f.favicon, detail: f.favicon ? "Present." : "No favicon (looks unfinished in browser tabs)." },
    {
      id: "server", label: "Server response", weight: 1, pass: f.htmlMs < 2500,
      detail: `Home page HTML downloaded in ${(f.htmlMs / 1000).toFixed(1)} s${f.htmlMs >= 2500 ? " (slow hosting)" : ""}.`,
    },
    {
      id: "tech", label: "Modern technology", weight: 2, pass: f.outdatedTech.length === 0,
      detail: f.outdatedTech.length ? `Uses ${f.outdatedTech.join(", ")}.` : "No obviously outdated code found.",
    },
  ];
  if (f.copyrightYear) {
    const age = year - f.copyrightYear;
    checks.push({
      id: "copyright", label: "Recently updated", weight: 2, pass: age <= 2,
      detail: `Footer says © ${f.copyrightYear}${age >= 2 ? ` (${age} years ago)` : ""}.`,
    });
  }
  return checks;
}

// ---------------------------------------------------------------- PageSpeed parsing

interface LighthouseJson {
  lighthouseResult?: {
    categories?: Record<string, { score: number | null } | undefined>;
    audits?: Record<string, { score: number | null; numericValue?: number } | undefined>;
  };
}

/** Reads the parts of a PageSpeed Insights v5 response we use. */
export function parsePageSpeed(data: LighthouseJson): PageSpeedResult {
  const cats = data.lighthouseResult?.categories ?? {};
  const audits = data.lighthouseResult?.audits ?? {};
  const pct = (s: number | null | undefined) => (typeof s === "number" ? Math.round(s * 100) : null);
  const num = (id: string) => {
    const v = audits[id]?.numericValue;
    return typeof v === "number" ? v : null;
  };
  const viewport = audits["viewport"]?.score;
  return {
    scores: {
      performance: pct(cats["performance"]?.score),
      accessibility: pct(cats["accessibility"]?.score),
      best_practices: pct(cats["best-practices"]?.score),
      seo: pct(cats["seo"]?.score),
    },
    metrics: {
      lcp_ms: num("largest-contentful-paint"),
      fcp_ms: num("first-contentful-paint"),
      tbt_ms: num("total-blocking-time"),
      cls: num("cumulative-layout-shift"),
      page_bytes: num("total-byte-weight"),
    },
    viewportPass: typeof viewport === "number" ? viewport >= 0.9 : null,
  };
}

// ---------------------------------------------------------------- scoring

const secs = (ms: number) => (ms / 1000).toFixed(1);

export function buildAudit(input: {
  url: string;
  html: HtmlFacts | null;
  pagespeed: PageSpeedResult | null;
  pagespeedNote?: string | null;
  fetchNote?: string | null;
  context?: AuditContext;
}): WebsiteAudit {
  const now = input.context?.now ?? new Date();
  const { html, pagespeed: ps } = input;
  const checks = html ? htmlChecks(html, now) : [];
  const totalWeight = checks.reduce((s, c) => s + c.weight, 0);
  const basics = html && totalWeight ? Math.round((100 * checks.filter((c) => c.pass).reduce((s, c) => s + c.weight, 0)) / totalWeight) : null;

  const scores: AuditScores = {
    performance: ps?.scores.performance ?? null,
    accessibility: ps?.scores.accessibility ?? null,
    best_practices: ps?.scores.best_practices ?? null,
    seo: ps?.scores.seo ?? null,
    basics,
  };
  const parts: [number | null, number][] = [
    [scores.performance, 0.35],
    [scores.seo, 0.2],
    [scores.basics, 0.3],
    [scores.accessibility, 0.15],
  ];
  const known = parts.filter(([v]) => v !== null) as [number, number][];
  const overall = known.length ? Math.round(known.reduce((s, [v, w]) => s + v * w, 0) / known.reduce((s, [, w]) => s + w, 0)) : null;

  const viewportOk = html ? html.viewport : ps?.viewportPass ?? null;
  const mobile_friendly = viewportOk === null ? null : viewportOk && (ps?.viewportPass ?? true);

  const age = html?.copyrightYear ? now.getFullYear() - html.copyrightYear : 0;
  let verdict: Verdict;
  if (!html && !ps) verdict = "unreachable";
  else if (
    (overall !== null && overall < 50) ||
    mobile_friendly === false ||
    age >= 3 ||
    (html?.outdatedTech.length ?? 0) > 0 ||
    (scores.performance !== null && scores.performance < 30)
  )
    verdict = "outdated";
  else if ((overall !== null && overall < 75) || (html && !html.https)) verdict = "needs_work";
  else verdict = "good";

  const audit: WebsiteAudit = {
    version: 1,
    url: input.url,
    audited_at: now.toISOString(),
    verdict,
    overall,
    scores,
    mobile_friendly,
    metrics: ps?.metrics ?? { lcp_ms: null, fcp_ms: null, tbt_ms: null, cls: null, page_bytes: null },
    checks: checks.map((c) => ({ id: c.id, label: c.label, pass: c.pass, detail: c.detail })),
    talking_points: [],
    copyright_year: html?.copyrightYear ?? null,
    generator: html?.generator ?? null,
    pagespeed: ps ? "ok" : "failed",
    pagespeed_note: ps ? null : input.pagespeedNote ?? null,
    fetch_note: html ? null : input.fetchNote ?? null,
  };
  audit.talking_points = talkingPoints(audit, html, input.context ?? {});
  return audit;
}

/** Plain-language points to bring up on a sales call, most persuasive first. */
export function talkingPoints(a: WebsiteAudit, html: HtmlFacts | null, ctx: AuditContext): string[] {
  const now = ctx.now ?? new Date();
  const search = [ctx.category?.toLowerCase(), ctx.city ? `in ${ctx.city}` : "near me"].filter(Boolean).join(" ");
  const pts: string[] = [];

  if (a.verdict === "unreachable") {
    pts.push("Your website didn't load when I checked it. If customers see the same, anyone who finds you on Google is hitting a dead page. (Open it yourself first: some sites only block automated checks.)");
    return pts;
  }
  if (html && !html.https) pts.push("Your site has no SSL certificate, so Chrome labels it \"Not secure\". That puts customers off before they read anything.");
  if (a.mobile_friendly === false) pts.push("Your site isn't built for phones. On a mobile it shows the desktop version shrunk down, so people have to pinch and zoom, and most local searches happen on phones.");
  const lcp = a.metrics.lcp_ms;
  if (a.scores.performance !== null && a.scores.performance < 50) {
    pts.push(`Google rates your site's mobile speed ${a.scores.performance}/100.${lcp ? ` The main content takes ${secs(lcp)} seconds to appear on a phone; Google's target is under 2.5 seconds.` : ""} Slow sites lose visitors and rank lower.`);
  } else if (a.scores.performance !== null && a.scores.performance < 90 && lcp && lcp > 2500) {
    pts.push(`Your site takes about ${secs(lcp)} seconds to show its main content on a phone (Google's target is 2.5). It could be noticeably faster.`);
  }
  if (html?.copyrightYear && now.getFullYear() - html.copyrightYear >= 2) {
    const years = now.getFullYear() - html.copyrightYear;
    pts.push(`The footer still says © ${html.copyrightYear}, which tells visitors the site hasn't been touched in ${years} years.`);
  }
  if (html?.outdatedTech.length) pts.push(`It's built with old technology (${html.outdatedTech.join(", ")}) that modern browsers and phones handle poorly.`);
  if (a.scores.seo !== null && a.scores.seo < 80) {
    pts.push(`Google scores your site's search basics ${a.scores.seo}/100. Fixing them helps you show up when people search "${search}".`);
  } else if (html && (!html.title || !html.metaDescription)) {
    pts.push(`Your home page is missing the ${!html.title ? "title" : "description"} Google shows in search results, so it makes one up. That costs clicks when people search "${search}".`);
  }
  if (html && !html.telLink) pts.push("Your phone number isn't tap-to-call on mobile, so callers have to copy it by hand. Easy calls are easy money.");
  if (html && !html.contactForm && !html.emailLink) pts.push("There's no contact form on the home page, so after-hours visitors can't reach you and you lose those leads.");
  if (a.scores.accessibility !== null && a.scores.accessibility < 70) pts.push(`It scores ${a.scores.accessibility}/100 for accessibility (text size, contrast, labels), which also makes it harder for older customers to use.`);
  if (html && !html.structuredData) pts.push("The site doesn't give Google your hours, address and services in the format it reads, which helps you appear in Maps and local results.");

  if (a.verdict === "good") {
    pts.unshift(`Your site is in good shape overall (${a.overall}/100). Pitch growth instead of a rebuild: online booking, review requests, landing pages for each service, or a maintenance plan.`);
  }
  return pts.slice(0, 7);
}

/** Fields to save on the business row. */
export function auditColumns(a: WebsiteAudit) {
  return { website_audit: a, website_audited_at: a.audited_at, website_verdict: a.verdict };
}
