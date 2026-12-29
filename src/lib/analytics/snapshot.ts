// Reads the newest sales summary uploaded to Supabase (table
// analytics_snapshots, private: RLS on and no policies, so only the server's
// secret key can read it). tools/subir-resumen.mjs writes the rows.
import { supabaseRest, type Fetch, type SupabaseConfig } from "@/lib/supabase/rest";
import type { Analytics } from "./types";
import { parseAnalytics } from "./validate";

export const SNAPSHOT_QUERY =
  "analytics_snapshots?select=data&sample=eq.false&order=generated_at.desc,uploaded_at.desc&limit=1";

/** The newest real summary in Supabase, or null when none was uploaded yet. */
export async function latestSnapshot(
  config: SupabaseConfig,
  fetchImpl: Fetch = fetch,
): Promise<Analytics | null> {
  const call = supabaseRest(config, "Analytics store error", fetchImpl);
  const rows = (await call(SNAPSHOT_QUERY)) as { data?: unknown }[] | null;
  const first = rows?.[0];
  return first === undefined ? null : parseAnalytics(first.data);
}
