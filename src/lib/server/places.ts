import type { PlaceResult } from "@/lib/lead-finder";
import { placesKey } from "./google";

const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";
// websiteUri and phone numbers are "Enterprise" fields (1,000 free requests a month at the time of writing).
const FIELDS = [
  "places.id", "places.displayName", "places.formattedAddress", "places.nationalPhoneNumber", "places.internationalPhoneNumber",
  "places.websiteUri", "places.rating", "places.userRatingCount", "places.businessStatus", "places.googleMapsUri",
  "places.primaryTypeDisplayName", "nextPageToken",
].join(",");

export class PlacesError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

interface GooglePlace {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  businessStatus?: string;
  googleMapsUri?: string;
  primaryTypeDisplayName?: { text?: string };
}

/** One page (up to 20 results) of a Google Places text search, e.g. "plumbers in Dallas, TX". */
export async function searchPlaces(query: string, pageToken?: string): Promise<{ results: PlaceResult[]; next: string | null }> {
  const key = placesKey();
  if (!key) throw new PlacesError("The lead finder isn't set up yet. Add GOOGLE_API_KEY to .env.local and restart the app (see README).", 501);
  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      signal: AbortSignal.timeout(20_000),
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS },
      body: JSON.stringify({ textQuery: query, pageSize: 20, languageCode: "en", ...(pageToken ? { pageToken } : {}) }),
    });
  } catch {
    throw new PlacesError("Couldn't reach Google. Check your internet connection and try again.");
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg: string = body?.error?.message ?? `error ${res.status}`;
    if (res.status === 400 && /api key/i.test(msg)) throw new PlacesError("Google rejected the API key. Check GOOGLE_API_KEY in .env.local.", 400);
    if (res.status === 403) {
      throw new PlacesError(
        /billing/i.test(msg)
          ? "Google needs a billing account on your Cloud project before Places searches work (the free monthly allowance still applies). See README."
          : `Google refused the search: ${msg} Make sure "Places API (New)" is enabled for your key (see README).`,
        403,
      );
    }
    if (res.status === 429) throw new PlacesError("Google's rate limit or your daily quota was hit. Wait a bit and try again.", 429);
    throw new PlacesError(`Google Places search failed: ${msg}`);
  }
  const places: GooglePlace[] = body.places ?? [];
  return {
    results: places
      .filter((p) => p.businessStatus !== "CLOSED_PERMANENTLY")
      .map((p) => ({
        place_id: p.id,
        name: p.displayName?.text ?? "Unnamed business",
        address: p.formattedAddress ?? null,
        phone: p.nationalPhoneNumber ?? p.internationalPhoneNumber ?? null,
        website: p.websiteUri ?? null,
        rating: p.rating ?? null,
        review_count: p.userRatingCount ?? null,
        maps_url: p.googleMapsUri ?? null,
        category_label: p.primaryTypeDisplayName?.text ?? null,
        temporarily_closed: p.businessStatus === "CLOSED_TEMPORARILY",
      })),
    next: body.nextPageToken ?? null,
  };
}
