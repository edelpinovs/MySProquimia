import { cache } from "react";
import { loadAnalytics } from "@/lib/analytics/load";
import { latestSnapshot } from "@/lib/analytics/snapshot";
import type { Analytics } from "@/lib/analytics/types";
import { supabaseConfigFromEnv } from "@/lib/supabase/rest";

export type AnalyticsSource = "supabase" | "build";

export interface LoadedAnalytics {
  data: Analytics;
  /** supabase: uploaded with npm run datos:subir. build: bundled when the site was built. */
  source: AnalyticsSource;
  /** True when Supabase is set up but could not be read; the build copy is shown. */
  storeError: boolean;
}

/**
 * Sales summary for the private panel: the newest one uploaded to Supabase
 * when there is one, otherwise the copy bundled at build time (data/resumen.json
 * on the machine that built it, or the made-up sample).
 */
export const getAnalytics = cache(async (): Promise<LoadedAnalytics> => {
  const config = supabaseConfigFromEnv(process.env);
  let storeError = false;
  if (config) {
    try {
      const snapshot = await latestSnapshot(config);
      if (snapshot) return { data: snapshot, source: "supabase", storeError };
    } catch (error) {
      storeError = true;
      console.error("No se pudo leer el resumen de Supabase:", error);
    }
  }
  return { data: loadAnalytics(), source: "build", storeError };
});
