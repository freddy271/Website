// Shared types and helpers for the Google Places lead finder.

export interface PlaceResult {
  place_id: string;
  name: string;
  address: string | null;
  phone: string | null;
  website: string | null;
  rating: number | null;
  review_count: number | null;
  maps_url: string | null;
  category_label: string | null;
  temporarily_closed: boolean;
}

export interface LeadSearchResponse {
  results: PlaceResult[];
  next_page_token: string | null;
  used: number;
  limit: number;
}

/** How good a lead is, judged only from the listing. */
export type WebsiteKind = "none" | "social" | "builder" | "own";

const SOCIAL_OR_LISTING = /(^|\.)(facebook\.com|fb\.com|fb\.me|instagram\.com|linktr\.ee|yelp\.[a-z.]+|nextdoor\.com|tiktok\.com|x\.com|twitter\.com|linkedin\.com|google\.com|business\.site|g\.page|maps\.app\.goo\.gl|youtube\.com|tripadvisor\.[a-z.]+|thumbtack\.com|angi\.com|homeadvisor\.com|houzz\.com|booksy\.com|vagaro\.com|square\.site|squareup\.com|toasttab\.com|doordash\.com|ubereats\.com|grubhub\.com)$/i;
const FREE_BUILDER = /(^|\.)(wixsite\.com|weebly\.com|godaddysites\.com|wordpress\.com|blogspot\.com|webnode\.[a-z.]+|jimdosite\.com|site123\.me|carrd\.co|strikingly\.com|mystrikingly\.com|yolasite\.com|webs\.com)$/i;

export function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return null;
  }
}

export function websiteKind(url: string | null | undefined): WebsiteKind {
  const host = hostOf(url);
  if (!host) return "none";
  if (SOCIAL_OR_LISTING.test(host)) return "social";
  if (FREE_BUILDER.test(host)) return "builder";
  return "own";
}

export const WEBSITE_KIND_LABEL: Record<WebsiteKind, string> = {
  none: "No website",
  social: "Social page only",
  builder: "Free builder site",
  own: "Has website",
};

const digits = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "").slice(-10);
const nameKey = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

/** Index of existing businesses, to spot listings that are already leads. */
export function buildDuplicateIndex(rows: { id: string; name: string; phone: string | null; website: string | null; google_place_id: string | null }[]) {
  const byPlace = new Map<string, string>();
  const byPhone = new Map<string, string>();
  const byHost = new Map<string, string>();
  const byName = new Map<string, string>();
  for (const b of rows) {
    if (b.google_place_id) byPlace.set(b.google_place_id, b.id);
    const p = digits(b.phone);
    if (p.length >= 7) byPhone.set(p, b.id);
    const h = hostOf(b.website);
    if (h && websiteKind(b.website) === "own") byHost.set(h, b.id);
    const n = nameKey(b.name);
    if (n) byName.set(n, b.id);
  }
  /** Returns the id of the existing business that matches this listing, if any. */
  return (r: PlaceResult): string | null => {
    const p = digits(r.phone);
    const h = hostOf(r.website);
    return (
      byPlace.get(r.place_id) ??
      (p.length >= 7 ? byPhone.get(p) : undefined) ??
      (h && websiteKind(r.website) === "own" ? byHost.get(h) : undefined) ??
      byName.get(nameKey(r.name)) ??
      null
    );
  };
}

/** Best-effort city from a Google formatted address like "123 Main St, Dallas, TX 75201, USA". */
export function cityFromAddress(address: string | null | undefined): string | null {
  if (!address) return null;
  const parts = address.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 3) return parts[parts.length - 3].replace(/\d+/g, "").trim() || null;
  if (parts.length === 2) return parts[0].replace(/\d+/g, "").trim() || null;
  return null;
}
