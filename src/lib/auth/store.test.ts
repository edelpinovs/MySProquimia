import { describe, expect, it } from "vitest";
import {
  memoryStore,
  parseStoredUser,
  storeFromEnv,
  supabaseStore,
  upstashStore,
  type StoredUser,
  type UserStore,
} from "./store";

const ana: StoredUser = {
  email: "ana@example.com",
  salt: "salt",
  hash: "hash",
  role: "admin",
  createdAt: "2026-12-28T00:00:00.000Z",
};

/** A tiny fake of the Upstash REST API that keeps data in maps. */
function fakeUpstash() {
  const hashes = new Map<string, Map<string, string>>();
  const strings = new Map<string, string>();
  const calls: { url: string; auth: string; command: string[] }[] = [];
  const fetchImpl = async (url: string, init: RequestInit) => {
    const command = JSON.parse(String(init.body)) as string[];
    calls.push({
      url,
      auth: String((init.headers as Record<string, string>).Authorization),
      command,
    });
    const [name, key = "", a, b] = command;
    const h = hashes.get(key) ?? new Map<string, string>();
    hashes.set(key, h);
    let result: unknown = null;
    switch (name) {
      case "HGETALL":
        result = [...h.entries()].flat();
        break;
      case "HGET":
        result = h.get(String(a)) ?? null;
        break;
      case "HSET":
        h.set(String(a), String(b));
        result = 1;
        break;
      case "HDEL":
        result = h.delete(String(a)) ? 1 : 0;
        break;
      case "SET":
        if (b === "NX" && strings.has(key)) result = null;
        else {
          strings.set(key, String(a));
          result = "OK";
        }
        break;
      case "GET":
        result = strings.get(key) ?? null;
        break;
      case "EXISTS":
        result = strings.has(key) ? 1 : 0;
        break;
      default:
        return new Response(JSON.stringify({ error: "unknown command" }), { status: 400 });
    }
    return new Response(JSON.stringify({ result }), { status: 200 });
  };
  return { fetchImpl, calls };
}

/** A tiny fake of Supabase's PostgREST API for the two panel tables. */
function fakeSupabase() {
  const tables: Record<string, Map<string, Record<string, unknown>>> = {
    panel_users: new Map(),
    app_settings: new Map(),
  };
  const calls: { url: string; method: string; headers: Record<string, string> }[] = [];
  const fetchImpl = async (url: string, init: RequestInit) => {
    const method = init.method ?? "GET";
    const headers = init.headers as Record<string, string>;
    calls.push({ url, method, headers });
    const u = new URL(url);
    const table = u.pathname.split("/").pop() ?? "";
    const rows = tables[table];
    if (!rows)
      return new Response(JSON.stringify({ message: "relation does not exist" }), { status: 404 });
    const pk = table === "panel_users" ? "email" : "key";
    const filter = u.searchParams.get(pk)?.replace(/^eq\./, "");
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
    if (method === "GET") {
      const all = [...rows.values()].filter((r) => filter === undefined || r[pk] === filter);
      return json(all);
    }
    if (method === "DELETE") {
      if (filter) rows.delete(filter);
      return new Response(null, { status: 204 });
    }
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    const id = String(body[pk]);
    const prefer = headers.Prefer ?? "";
    if (rows.has(id) && prefer.includes("ignore-duplicates")) return json([], 201);
    rows.set(id, {
      ...rows.get(id),
      ...body,
      created_at: body.created_at ?? "2026-12-28T00:00:00Z",
    });
    return prefer.includes("return=representation")
      ? json([rows.get(id)], 201)
      : new Response("", { status: 201 });
  };
  return { fetchImpl, calls };
}

async function behavesLikeAStore(store: UserStore) {
  expect(await store.list()).toEqual([]);
  await store.put(ana);
  await store.put({ ...ana, email: "luis@example.com", role: "user" });
  expect((await store.list()).map((u) => u.email).sort()).toEqual([
    "ana@example.com",
    "luis@example.com",
  ]);
  expect(await store.get("ana@example.com")).toEqual(ana);
  expect(await store.get("nadie@example.com")).toBeNull();
  await store.remove("luis@example.com");
  expect((await store.list()).map((u) => u.email)).toEqual(["ana@example.com"]);

  expect(await store.setupDone()).toBe(false);
  expect(await store.claimSetup()).toBe(true);
  expect(await store.claimSetup()).toBe(false);
  expect(await store.setupDone()).toBe(true);

  const first = await store.secret(() => "secreto-1");
  expect(first).toBe("secreto-1");
  expect(await store.secret(() => "secreto-2")).toBe("secreto-1");
}

describe("user stores", () => {
  it("memory store", async () => {
    await behavesLikeAStore(memoryStore());
  });

  it("Upstash store sends commands with the token and a key prefix", async () => {
    const fake = fakeUpstash();
    await behavesLikeAStore(upstashStore("https://db.upstash.io/", "tok", fake.fetchImpl));
    expect(fake.calls[0]).toMatchObject({
      url: "https://db.upstash.io",
      auth: "Bearer tok",
      command: ["HGETALL", "sp:users"],
    });
  });

  it("Supabase store uses PostgREST with the secret key", async () => {
    const fake = fakeSupabase();
    await behavesLikeAStore(
      supabaseStore("https://abc.supabase.co/", "eyJ.legacy", fake.fetchImpl),
    );
    expect(fake.calls[0]?.url).toBe(
      "https://abc.supabase.co/rest/v1/panel_users?select=email,salt,hash,role,created_at&order=email",
    );
    expect(fake.calls[0]?.headers).toMatchObject({
      apikey: "eyJ.legacy",
      Authorization: "Bearer eyJ.legacy",
    });
  });

  it("Supabase store sends new secret keys only as apikey", async () => {
    const fake = fakeSupabase();
    await supabaseStore("https://abc.supabase.co", "sb_secret_x", fake.fetchImpl).list();
    expect(fake.calls[0]?.headers.apikey).toBe("sb_secret_x");
    expect(fake.calls[0]?.headers.Authorization).toBeUndefined();
  });

  it("Supabase store keeps a user's creation date and throws on errors", async () => {
    const fake = fakeSupabase();
    const store = supabaseStore("https://abc.supabase.co", "k", fake.fetchImpl);
    await store.put({ ...ana, createdAt: "" });
    expect((await store.get(ana.email))?.createdAt).toBe("2026-12-28T00:00:00Z");
    const missingTable = async () =>
      new Response(JSON.stringify({ message: 'relation "panel_users" does not exist' }), {
        status: 404,
      });
    await expect(supabaseStore("https://x", "k", missingTable).list()).rejects.toThrow(
      /does not exist/,
    );
    const plain = async () => new Response("bad gateway", { status: 502 });
    await expect(supabaseStore("https://x", "k", plain).setupDone()).rejects.toThrow(/502/);
  });

  it("Upstash store throws on API errors", async () => {
    const failing = async () =>
      new Response(JSON.stringify({ error: "WRONGPASS" }), { status: 401 });
    await expect(upstashStore("https://db", "bad", failing).list()).rejects.toThrow(/WRONGPASS/);
    const notJson = async () => new Response("oops", { status: 500 });
    await expect(upstashStore("https://db", "t", notJson).get("a@b.co")).rejects.toThrow(/500/);
  });

  it("skips broken entries", async () => {
    const fake = fakeUpstash();
    const store = upstashStore("https://db", "t", fake.fetchImpl);
    await store.put(ana);
    await fake.fetchImpl("https://db", {
      body: JSON.stringify(["HSET", "sp:users", "roto@example.com", "{no json"]),
      headers: { Authorization: "x" },
    });
    expect((await store.list()).map((u) => u.email)).toEqual(["ana@example.com"]);
  });
});

describe("parseStoredUser", () => {
  it("reads valid JSON and rejects anything else", () => {
    expect(parseStoredUser(JSON.stringify(ana))).toEqual(ana);
    expect(parseStoredUser(JSON.stringify({ ...ana, createdAt: undefined }))?.createdAt).toBe("");
    expect(parseStoredUser(JSON.stringify({ ...ana, role: "root" }))).toBeNull();
    expect(parseStoredUser("{")).toBeNull();
    expect(parseStoredUser(null)).toBeNull();
  });
});

describe("storeFromEnv", () => {
  it("prefers Supabase, then Upstash", () => {
    const both = {
      SUPABASE_URL: "https://abc.supabase.co",
      SUPABASE_SECRET_KEY: "sb_secret_x",
      KV_REST_API_URL: "https://a",
      KV_REST_API_TOKEN: "t",
    };
    expect(storeFromEnv(both)).not.toBeNull();
    expect(
      storeFromEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "k",
      }),
    ).not.toBeNull();
    expect(storeFromEnv({ SUPABASE_URL: "https://abc.supabase.co" })).toBeNull();
  });

  it("uses the Vercel KV or Upstash variables", () => {
    expect(storeFromEnv({ KV_REST_API_URL: "https://a", KV_REST_API_TOKEN: "t" })).not.toBeNull();
    expect(
      storeFromEnv({ UPSTASH_REDIS_REST_URL: "https://a", UPSTASH_REDIS_REST_TOKEN: "t" }),
    ).not.toBeNull();
    expect(storeFromEnv({ KV_REST_API_URL: "https://a" })).toBeNull();
  });

  it("offers a shared memory store only outside production", () => {
    const dev = storeFromEnv({ SP_STORE: "memoria", NODE_ENV: "development" });
    expect(dev).not.toBeNull();
    expect(storeFromEnv({ SP_STORE: "memoria", NODE_ENV: "development" })).toBe(dev);
    expect(storeFromEnv({ SP_STORE: "memoria", NODE_ENV: "production" })).toBeNull();
    expect(storeFromEnv({})).toBeNull();
  });
});
