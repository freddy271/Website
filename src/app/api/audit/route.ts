import { json, userClient } from "@/lib/server/auth";
import { pageSpeedKey } from "@/lib/server/google";
import { PageReadError } from "@/lib/server/page-reader";
import { auditWebsite } from "@/lib/server/site-audit";

export const runtime = "nodejs";
export const maxDuration = 90;

/** Tells the app whether PageSpeed runs with your own key or the shared keyless allowance. */
export async function GET() {
  return json({ pagespeedKey: !!pageSpeedKey() });
}

export async function POST(req: Request) {
  if (!(await userClient(req))) return json({ error: "Please sign in again." }, 401);
  let body: { url?: unknown; category?: unknown; city?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  if (typeof body.url !== "string" || !body.url.trim()) return json({ error: "This lead has no website to audit." }, 400);
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : null);
  try {
    const audit = await auditWebsite(body.url, { category: str(body.category), city: str(body.city) });
    return json({ audit });
  } catch (e) {
    if (e instanceof PageReadError) return json({ error: e.message }, 422);
    console.error("audit failed", e);
    return json({ error: "The audit failed unexpectedly. Check the terminal running the app for details." }, 500);
  }
}
