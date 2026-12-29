import { describe, expect, it } from "vitest";
import { supabaseConfigFromEnv, supabaseRest } from "./rest";

describe("supabaseConfigFromEnv", () => {
  it("reads the URL and the secret key, with the older names as fallback", () => {
    expect(supabaseConfigFromEnv({ SUPABASE_URL: "https://a", SUPABASE_SECRET_KEY: "k" })).toEqual({
      url: "https://a",
      secretKey: "k",
    });
    expect(
      supabaseConfigFromEnv({
        NEXT_PUBLIC_SUPABASE_URL: "https://b",
        SUPABASE_SERVICE_ROLE_KEY: "j",
      }),
    ).toEqual({ url: "https://b", secretKey: "j" });
    expect(supabaseConfigFromEnv({ SUPABASE_URL: "https://a" })).toBeNull();
  });
});

describe("supabaseRest", () => {
  it("sends the body, Prefer and the key, and parses the answer", async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    const call = supabaseRest(
      { url: "https://x.supabase.co/", secretKey: "sb_secret_1" },
      "E",
      async (url, init) => {
        seen.push({ url, init });
        return new Response(JSON.stringify([{ a: 1 }]), { status: 200 });
      },
    );
    await expect(
      call("t?x=1", { method: "POST", body: { a: 1 }, prefer: "return=minimal" }),
    ).resolves.toEqual([{ a: 1 }]);
    expect(seen[0]?.url).toBe("https://x.supabase.co/rest/v1/t?x=1");
    expect(seen[0]?.init.body).toBe('{"a":1}');
    expect(seen[0]?.init.headers).toEqual({
      apikey: "sb_secret_1",
      "Content-Type": "application/json",
      Prefer: "return=minimal",
    });
  });

  it("returns null on an empty answer and labels errors", async () => {
    const empty = supabaseRest(
      { url: "https://x", secretKey: "eyJ" },
      "E",
      async () => new Response(null, { status: 201 }),
    );
    await expect(empty("t")).resolves.toBeNull();
    const failing = supabaseRest(
      { url: "https://x", secretKey: "eyJ" },
      "Store",
      async () => new Response(JSON.stringify({ message: "nope" }), { status: 401 }),
    );
    await expect(failing("t")).rejects.toThrow("Store: nope");
  });
});
