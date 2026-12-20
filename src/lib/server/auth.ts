import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Checks the caller's Supabase access token and returns a database client that acts as that user
 * (so row-level security still applies). Returns null when the caller isn't signed in.
 */
export async function userClient(req: Request): Promise<SupabaseClient | null> {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!token || !url || !key) return null;
  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await client.auth.getUser(token);
  return !error && data.user ? client : null;
}

export function json(body: unknown, status = 200) {
  return Response.json(body, { status });
}
