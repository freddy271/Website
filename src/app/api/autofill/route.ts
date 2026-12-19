import { createClient } from "@supabase/supabase-js";
import { AUTOFILL_IMAGE_TYPES, type AutofillRequest } from "@/lib/autofill";
import { activeProvider, AutofillError, extractLead, type AutofillSource } from "@/lib/server/autofill-ai";
import { PageReadError, readPage } from "@/lib/server/page-reader";

export const runtime = "nodejs";
export const maxDuration = 60;

const MAX_IMAGE_BASE64 = 6_500_000; // ~5 MB image

function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}

/** Only signed-in AgencyOS users may use the AI key. */
async function signedIn(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return false;
  const { data, error } = await createClient(url, key, { auth: { persistSession: false } }).auth.getUser(token);
  return !error && !!data.user;
}

/** Lets the form show whether auto-fill is set up, without exposing any key. */
export async function GET() {
  return json({ provider: activeProvider() });
}

export async function POST(req: Request) {
  if (!activeProvider()) {
    return json({ error: "Auto-fill isn't set up yet. Add GEMINI_API_KEY to .env.local and restart the app (see README)." }, 501);
  }
  if (!(await signedIn(req))) return json({ error: "Please sign in again." }, 401);

  let body: AutofillRequest;
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }

  let source: AutofillSource;
  try {
    if (body?.kind === "url" && typeof body.url === "string" && body.url.trim()) {
      const page = await readPage(body.url);
      const parts = [
        `Source URL: ${page.url}`,
        page.title && `Page title: ${page.title}`,
        page.description && `Meta description: ${page.description}`,
        page.phones.length && `Phone links on page: ${page.phones.join(", ")}`,
        page.emails.length && `Emails on page: ${page.emails.join(", ")}`,
        page.socialLinks.length && `Social / listing links on page: ${page.socialLinks.join(", ")}`,
        page.structuredData.length && `Structured data (JSON-LD):\n${page.structuredData.join("\n---\n")}`,
        `Visible page text:\n<page_text>\n${page.text || "(the page has almost no readable text; it may be built with JavaScript)"}\n</page_text>`,
      ].filter(Boolean);
      source = { text: `${parts.join("\n\n")}\n\nExtract this business's lead details.` };
    } else if (body?.kind === "image" && typeof body.data === "string") {
      const mediaType = AUTOFILL_IMAGE_TYPES.find((t) => t === body.mediaType);
      if (!mediaType) return json({ error: "Use a PNG, JPG, WebP or GIF image." }, 400);
      if (body.data.length > MAX_IMAGE_BASE64) return json({ error: "That image is too large (max 5 MB)." }, 413);
      source = {
        image: { mediaType, data: body.data },
        text: "This is a screenshot or photo about a local business. Extract its lead details.",
      };
    } else {
      return json({ error: "Paste a link or add a screenshot first." }, 400);
    }
    return json({ result: await extractLead(source) });
  } catch (e) {
    if (e instanceof PageReadError) return json({ error: e.message }, 422);
    if (e instanceof AutofillError) return json({ error: e.message }, e.status);
    console.error("autofill failed", e);
    return json({ error: "Auto-fill failed unexpectedly. Check the terminal running the app for details." }, 500);
  }
}
