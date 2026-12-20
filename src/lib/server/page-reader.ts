import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** What we pull out of a web page to hand to the AI. */
export interface PageSnapshot {
  url: string;
  title: string;
  description: string;
  /** schema.org JSON-LD blocks (often a LocalBusiness with phone, address, hours). */
  structuredData: string[];
  emails: string[];
  phones: string[];
  socialLinks: string[];
  text: string;
}

const MAX_BYTES = 2_000_000;
const MAX_TEXT = 30_000;
const SOCIAL = /(facebook\.com|fb\.com|instagram\.com|linkedin\.com|tiktok\.com|x\.com|twitter\.com|youtube\.com|yelp\.[a-z.]+|google\.[a-z.]+\/maps|maps\.app\.goo\.gl|g\.page|nextdoor\.com|tripadvisor\.[a-z.]+)/i;

export class PageReadError extends Error {}

/** Blocks localhost and private network addresses so the server can't be pointed at internal machines. */
function isPrivateAddress(ip: string) {
  if (ip === "::1" || ip === "::" || ip.startsWith("fc") || ip.startsWith("fd") || ip.startsWith("fe80")) return true;
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  if (isIP(v4) !== 4) return false;
  const [a, b] = v4.split(".").map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
}

export function normaliseUrl(raw: string): URL {
  const trimmed = raw.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
  } catch {
    throw new PageReadError("That doesn't look like a web address.");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new PageReadError("Only http and https links are supported.");
  return url;
}

async function assertPublicHost(url: URL) {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new PageReadError("That address isn't a public website.");
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true }).catch(() => {
    throw new PageReadError(`Couldn't find the website ${host}. Check the spelling.`);
  });
  if (addresses.some((a) => isPrivateAddress(a.address))) throw new PageReadError("That address isn't a public website.");
}

const decodeEntities = (s: string) =>
  s
    .replace(/&nbsp;/gi, " ")
    .replace(/&copy;/gi, "©")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));

const uniq = (items: string[], limit: number) => [...new Set(items.map((s) => s.trim()).filter(Boolean))].slice(0, limit);

export interface FetchedPage {
  /** Final URL after redirects. */
  url: string;
  html: string;
  /** Milliseconds until the full HTML was downloaded. */
  ms: number;
  bytes: number;
  /** True when the download was cut at MAX_BYTES. */
  truncated: boolean;
  /** True when an http:// address redirected to https://. */
  redirectedToHttps: boolean;
}

/** Downloads a public page's HTML (following up to 5 redirects). Throws PageReadError with a friendly message. */
export async function fetchPage(input: string): Promise<FetchedPage> {
  let url = normaliseUrl(input);
  const startedHttp = url.protocol === "http:";
  const started = Date.now();
  let res: Response | null = null;
  for (let hop = 0; hop < 6; hop++) {
    await assertPublicHost(url);
    try {
      res = await fetch(url, {
        redirect: "manual",
        signal: AbortSignal.timeout(15_000),
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });
    } catch {
      throw new PageReadError(`Couldn't open ${url.hostname}. The site may be down or blocking automated visits. Try a screenshot instead.`);
    }
    const next = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && next) {
      url = new URL(next, url);
      continue;
    }
    break;
  }
  if (!res || (res.status >= 300 && res.status < 400)) throw new PageReadError("The page redirected too many times.");
  if (!res.ok) throw new PageReadError(`${url.hostname} answered with error ${res.status}. Try a screenshot instead.`);
  const type = res.headers.get("content-type") ?? "";
  if (type && !/html|xml|text\/plain/i.test(type)) throw new PageReadError("That link isn't a web page (it looks like a file or image). Upload it as a screenshot instead.");

  const reader = res.body?.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let truncated = false;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
      if (size > MAX_BYTES) {
        truncated = true;
        await reader.cancel();
        break;
      }
    }
  }
  return {
    url: url.toString(),
    html: new TextDecoder().decode(Buffer.concat(chunks)),
    ms: Date.now() - started,
    bytes: size,
    truncated,
    redirectedToHttps: startedHttp && url.protocol === "https:",
  };
}

/** Fetches a public page and extracts its useful text and contact details. */
export async function readPage(input: string): Promise<PageSnapshot> {
  const page = await fetchPage(input);
  return extractPage(page.html, page.url);
}

/** Pulls title, contact details, social links, JSON-LD and readable text out of raw HTML. */
export function extractPage(html: string, url: string): PageSnapshot {

  const title = decodeEntities(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").trim();
  const description = decodeEntities(
    html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]*content=["']([^"']*)["']/i)?.[1] ?? "",
  ).trim();
  const structuredData = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => m[1].trim())
    .filter(Boolean)
    .slice(0, 5)
    .map((s) => s.slice(0, 4000));

  const hrefs = [...html.matchAll(/href=["']([^"']+)["']/gi)].map((m) => decodeEntities(m[1]));
  const emails = uniq(
    [
      ...hrefs.filter((h) => /^mailto:/i.test(h)).map((h) => decodeURIComponent(h.slice(7).split("?")[0])),
      ...(html.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g) ?? []).filter((e) => !/\.(png|jpe?g|gif|webp|svg)$/i.test(e) && !/sentry|wixpress|example\./i.test(e)),
    ],
    10,
  );
  const phones = uniq(hrefs.filter((h) => /^tel:/i.test(h)).map((h) => decodeURIComponent(h.slice(4))), 10);
  const socialLinks = uniq(
    hrefs.filter((h) => /^https?:\/\//i.test(h) && SOCIAL.test(h) && !/sharer|share\?|intent\/tweet|\/plugins\//i.test(h)),
    15,
  );

  const text = decodeEntities(
    html
      .replace(/<(script|style|noscript|svg|iframe|template)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr|\/section|\/footer|\/header)[^>]*>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim()
    .slice(0, MAX_TEXT);

  return { url, title, description, structuredData, emails, phones, socialLinks, text };
}
