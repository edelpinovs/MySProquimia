// Minimal Supabase REST (PostgREST) client over fetch, for server code only.
// It uses the secret key (sb_secret_... or the legacy service_role key), which
// bypasses Row Level Security: never import this from a client component.

export type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export interface SupabaseConfig {
  url: string;
  secretKey: string;
}

/** Supabase settings from the environment, or null when they are missing. */
export function supabaseConfigFromEnv(
  env: Record<string, string | undefined>,
): SupabaseConfig | null {
  const url = env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  return url && secretKey ? { url, secretKey } : null;
}

export interface RestInit {
  method?: string;
  body?: unknown;
  prefer?: string;
}

/**
 * Returns a function that calls `<url>/rest/v1/<path>` and parses the JSON
 * answer. Errors carry `label` and the message PostgREST gave.
 */
export function supabaseRest(
  config: SupabaseConfig,
  label: string,
  fetchImpl: Fetch = fetch,
): (path: string, init?: RestInit) => Promise<unknown> {
  const base = `${config.url.replace(/\/+$/, "")}/rest/v1`;
  // New "sb_secret_" keys go only in the apikey header; legacy JWT keys also as Bearer.
  const auth: Record<string, string> = config.secretKey.startsWith("sb_")
    ? { apikey: config.secretKey }
    : { apikey: config.secretKey, Authorization: `Bearer ${config.secretKey}` };

  return async (path, init = {}) => {
    const response = await fetchImpl(`${base}/${path}`, {
      method: init.method ?? "GET",
      headers: {
        ...auth,
        "Content-Type": "application/json",
        ...(init.prefer ? { Prefer: init.prefer } : {}),
      },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      cache: "no-store",
    });
    const text = await response.text();
    if (!response.ok) {
      let message = String(response.status);
      try {
        message = (JSON.parse(text) as { message?: string }).message ?? message;
      } catch {
        // Keep the status code.
      }
      throw new Error(`${label}: ${message}`);
    }
    return text ? (JSON.parse(text) as unknown) : null;
  };
}
