/** Server-only Google API keys. One key with both APIs enabled works for both (GOOGLE_API_KEY). */
export function placesKey() {
  return process.env.GOOGLE_PLACES_API_KEY || process.env.GOOGLE_API_KEY || "";
}

export function pageSpeedKey() {
  return process.env.PAGESPEED_API_KEY || process.env.GOOGLE_API_KEY || "";
}
