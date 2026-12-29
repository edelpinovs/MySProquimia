import { afterEach, describe, expect, it, vi } from "vitest";
import sample from "../../data/ejemplo.json";

const real = { ...sample, sample: false, generatedAt: "2026-12-29T00:00:00Z" };

async function load(env: Record<string, string>, fetchImpl?: typeof fetch) {
  vi.resetModules();
  for (const key of [
    "SUPABASE_URL",
    "SUPABASE_SECRET_KEY",
    "NEXT_PUBLIC_SUPABASE_URL",
    "SUPABASE_SERVICE_ROLE_KEY",
  ]) {
    vi.stubEnv(key, env[key] ?? "");
  }
  if (fetchImpl) vi.stubGlobal("fetch", fetchImpl);
  const { getAnalytics } = await import("./analytics");
  return getAnalytics();
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getAnalytics", () => {
  const env = { SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "sb_secret_1" };

  it("uses the newest summary in Supabase", async () => {
    const result = await load(env, async () => new Response(JSON.stringify([{ data: real }])));
    expect(result.source).toBe("supabase");
    expect(result.storeError).toBe(false);
    expect(result.data.generatedAt).toBe(real.generatedAt);
  });

  it("falls back to the bundled copy when nothing was uploaded or Supabase is missing", async () => {
    expect((await load(env, async () => new Response("[]"))).source).toBe("build");
    const fetchSpy = vi.fn();
    const result = await load({}, fetchSpy);
    expect(result.source).toBe("build");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("flags a Supabase error and still shows the bundled copy", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await load(env, async () => new Response("{}", { status: 500 }));
    expect(result).toMatchObject({ source: "build", storeError: true });
  });
});
