import type { LeadSearchResponse } from "@/lib/lead-finder";
import { json, userClient } from "@/lib/server/auth";
import { placesKey } from "@/lib/server/google";
import { PlacesError, searchPlaces } from "@/lib/server/places";

export const runtime = "nodejs";
export const maxDuration = 30;

/** Lets the page show whether the lead finder is set up, without exposing the key. */
export async function GET() {
  return json({ configured: !!placesKey() });
}

function monthStart() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString();
}

export async function POST(req: Request) {
  if (!placesKey()) return json({ error: "The lead finder isn't set up yet. Add GOOGLE_API_KEY to .env.local and restart the app (see README)." }, 501);
  const db = await userClient(req);
  if (!db) return json({ error: "Please sign in again." }, 401);

  let body: { query?: unknown; pageToken?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: "Bad request." }, 400);
  }
  const query = typeof body.query === "string" ? body.query.trim().slice(0, 200) : "";
  const pageToken = typeof body.pageToken === "string" && body.pageToken ? body.pageToken : undefined;
  if (query.length < 3) return json({ error: "Type what to search for, like \"plumbers in Dallas, TX\"." }, 400);

  // Stay inside the monthly allowance set in Settings → Integrations.
  const [{ data: settings, error: settingsError }, { count, error: countError }] = await Promise.all([
    db.from("settings").select("places_monthly_limit").maybeSingle(),
    db.from("lead_searches").select("id", { count: "exact", head: true }).gte("created_at", monthStart()),
  ]);
  if (settingsError || countError) {
    const msg = (settingsError ?? countError)!.message;
    if (/places_monthly_limit|lead_searches/.test(msg)) return json({ error: "The database is missing the lead finder update. Run the newest file in supabase/migrations (see README)." }, 500);
    return json({ error: msg }, 500);
  }
  const limit = settings?.places_monthly_limit ?? 1000;
  const used = count ?? 0;
  if (used >= limit) {
    return json({ error: `You've used ${used} of your ${limit} searches this month (your limit in Settings → Integrations). It resets on the 1st.` }, 429);
  }

  try {
    const { results, next } = await searchPlaces(query, pageToken);
    await db.from("lead_searches").insert({ query, result_count: results.length });
    const response: LeadSearchResponse = { results, next_page_token: next, used: used + 1, limit };
    return json(response);
  } catch (e) {
    if (e instanceof PlacesError) return json({ error: e.message }, e.status);
    console.error("lead finder failed", e);
    return json({ error: "The search failed unexpectedly. Check the terminal running the app for details." }, 500);
  }
}
