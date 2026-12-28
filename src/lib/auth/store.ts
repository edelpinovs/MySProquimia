// Where panel users live when they are managed from the admin page.
// Vercel environment variables cannot change at run time, so users go to a
// small key-value store: Upstash Redis (free plan, connected from Vercel's
// Storage tab). It is reached over its REST API with fetch, so no extra
// package is needed and it also works on Cloudflare Workers.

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

let devStore: UserStore | null = null;

/**
 * Picks the store from the server settings. Vercel's Upstash integration sets
 * KV_REST_API_URL/KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL/TOKEN).
 * Returns null when none is connected: then only PANEL_USERS works.
 */
export function storeFromEnv(env: Record<string, string | undefined>): UserStore | null {
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return upstashStore(url, token);
  if (env.SP_STORE === "memoria" && env.NODE_ENV !== "production") {
    return (devStore ??= memoryStore());
  }
  return null;
}
