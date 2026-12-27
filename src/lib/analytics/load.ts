import raw from "@/generated/analytics.json";
import type { Analytics } from "./types";
import { parseAnalytics } from "./validate";

// src/generated/analytics.json is written by tools/prepare-data.mjs before
// dev, build, lint, typecheck and test: data/resumen.json when it exists on
// this machine (real data, ignored by git), otherwise data/ejemplo.json.

let cached: Analytics | undefined;

export function loadAnalytics(): Analytics {
  cached ??= parseAnalytics(raw);
  return cached;
}
