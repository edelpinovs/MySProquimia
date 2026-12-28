// Where panel users live when they are managed from the admin page.
// Vercel environment variables cannot change at run time, so users go to a
// database: Supabase (Postgres, free plan) is the main one; Upstash Redis is
// kept as an alternative. Both are reached over their REST APIs with fetch,
// so no extra package is needed and it also works on Cloudflare Workers.

export type Role = "admin" | "user";

export interface StoredUser {
  email: string;
  salt: string;
  hash: string;
  role: Role;
  createdAt: string;
}

export interface UserStore {
  list(): Promise<StoredUser[]>;
  get(email: string): Promise<StoredUser | null>;
  put(user: StoredUser): Promise<void>;
  remove(email: string): Promise<void>;
  /** True only for the first caller: closes the first-access page for good. */
  claimSetup(): Promise<boolean>;
  setupDone(): Promise<boolean>;
  /** Returns the stored session secret, creating it with `make` the first time. */
  secret(make: () => string): Promise<string>;
}

const USERS = "users";
const SETUP = "setup-done";
const SECRET = "session-secret";

export function parseStoredUser(raw: unknown): StoredUser | null {
  if (typeof raw !== "string") return null;
  try {
    const v = JSON.parse(raw) as Partial<StoredUser>;
    if (
      typeof v.email === "string" &&
      typeof v.salt === "string" &&
      typeof v.hash === "string" &&
      (v.role === "admin" || v.role === "user")
    ) {
      return {
        email: v.email,
        salt: v.salt,
        hash: v.hash,
        role: v.role,
        createdAt: typeof v.createdAt === "string" ? v.createdAt : "",
      };
    }
  } catch {
    // A broken entry is skipped rather than locking everyone out.
  }
  return null;
}

/** In-memory store for tests and for trying the panel locally (SP_STORE=memoria). */
export function memoryStore(): UserStore {
  const users = new Map<string, StoredUser>();
  let setupDone = false;
  let secret: string | null = null;
  return {
    list: async () => [...users.values()],
    get: async (email) => users.get(email) ?? null,
    put: async (user) => {
      users.set(user.email, user);
    },
    remove: async (email) => {
      users.delete(email);
    },
    claimSetup: async () => {
      if (setupDone) return false;
      setupDone = true;
      return true;
    },
    setupDone: async () => setupDone,
    secret: async (make) => (secret ??= make()),
  };
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** Upstash Redis through its REST API: POST a command as a JSON array. */
export function upstashStore(
  url: string,
  token: string,
  fetchImpl: Fetch = fetch,
  prefix = "sp:",
): UserStore {
  async function run(command: (string | number)[]): Promise<unknown> {
    const response = await fetchImpl(url.replace(/\/+$/, ""), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(command),
      cache: "no-store",
    });
    const body = (await response.json().catch(() => ({}))) as { result?: unknown; error?: string };
    if (!response.ok || body.error) {
      throw new Error(`User store error: ${body.error ?? response.status}`);
    }
    return body.result;
  }
  const key = (name: string) => `${prefix}${name}`;

  return {
    async list() {
      const flat = (await run(["HGETALL", key(USERS)])) as unknown[] | null;
      const users: StoredUser[] = [];
      for (let i = 1; i < (flat?.length ?? 0); i += 2) {
        const user = parseStoredUser(flat?.[i]);
        if (user) users.push(user);
      }
      return users;
    },
    async get(email) {
      return parseStoredUser(await run(["HGET", key(USERS), email]));
    },
    async put(user) {
      await run(["HSET", key(USERS), user.email, JSON.stringify(user)]);
    },
    async remove(email) {
      await run(["HDEL", key(USERS), email]);
    },
    async claimSetup() {
      return (await run(["SET", key(SETUP), new Date().toISOString(), "NX"])) === "OK";
    },
    async setupDone() {
      return (await run(["EXISTS", key(SETUP)])) === 1;
    },
    async secret(make) {
      await run(["SET", key(SECRET), make(), "NX"]);
      return String(await run(["GET", key(SECRET)]));
    },
  };
}

/**
 * Supabase through PostgREST, with the server-only secret key (service_role or
 * sb_secret_...). Tables come from supabase/migrations: panel_users, app_settings.
 */
export function supabaseStore(url: string, secretKey: string, fetchImpl: Fetch = fetch): UserStore {
  const base = `${url.replace(/\/+$/, "")}/rest/v1`;
  // New "sb_secret_" keys go only in the apikey header; legacy JWT keys also as Bearer.
  const auth: Record<string, string> = secretKey.startsWith("sb_")
    ? { apikey: secretKey }
    : { apikey: secretKey, Authorization: `Bearer ${secretKey}` };

  async function call(
    path: string,
    init: { method?: string; body?: unknown; prefer?: string } = {},
  ) {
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
      throw new Error(`User store error: ${message}`);
    }
    return text ? (JSON.parse(text) as unknown) : null;
  }

  const columns = "select=email,salt,hash,role,created_at";
  const toUser = (row: unknown): StoredUser | null => {
    const r = row as { created_at?: unknown } & Record<string, unknown>;
    return parseStoredUser(JSON.stringify({ ...r, createdAt: r.created_at }));
  };
  const eq = (value: string) => `eq.${encodeURIComponent(value)}`;

  async function insertIfMissing(key: string, value: string): Promise<boolean> {
    const rows = (await call("app_settings?on_conflict=key", {
      method: "POST",
      body: { key, value },
      prefer: "resolution=ignore-duplicates,return=representation",
    })) as unknown[] | null;
    return (rows?.length ?? 0) > 0;
  }

  return {
    async list() {
      const rows = (await call(`panel_users?${columns}&order=email`)) as unknown[];
      return rows.flatMap((row) => toUser(row) ?? []);
    },
    async get(email) {
      const rows = (await call(`panel_users?${columns}&email=${eq(email)}`)) as unknown[];
      return rows[0] === undefined ? null : toUser(rows[0]);
    },
    async put(user) {
      await call("panel_users?on_conflict=email", {
        method: "POST",
        body: {
          email: user.email,
          salt: user.salt,
          hash: user.hash,
          role: user.role,
          ...(user.createdAt ? { created_at: user.createdAt } : {}),
        },
        prefer: "resolution=merge-duplicates,return=minimal",
      });
    },
    async remove(email) {
      await call(`panel_users?email=${eq(email)}`, { method: "DELETE", prefer: "return=minimal" });
    },
    claimSetup: () => insertIfMissing(SETUP, new Date().toISOString()),
    async setupDone() {
      const rows = (await call(`app_settings?select=key&key=${eq(SETUP)}`)) as unknown[];
      return rows.length > 0;
    },
    async secret(make) {
      await insertIfMissing(SECRET, make());
      const rows = (await call(`app_settings?select=value&key=${eq(SECRET)}`)) as {
        value: string;
      }[];
      return String(rows[0]?.value ?? "");
    },
  };
}

let devStore: UserStore | null = null;

/**
 * Picks the store from the server settings, in this order:
 * Supabase (SUPABASE_URL + SUPABASE_SECRET_KEY or SUPABASE_SERVICE_ROLE_KEY),
 * Upstash (KV_REST_API_URL/KV_REST_API_TOKEN or UPSTASH_REDIS_REST_URL/TOKEN),
 * memory for local tests. Returns null when none is connected: then only PANEL_USERS works.
 */
export function storeFromEnv(env: Record<string, string | undefined>): UserStore | null {
  const supabaseUrl = env.SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (supabaseUrl && supabaseKey) return supabaseStore(supabaseUrl, supabaseKey);
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return upstashStore(url, token);
  if (env.SP_STORE === "memoria" && env.NODE_ENV !== "production") {
    return (devStore ??= memoryStore());
  }
  return null;
}
