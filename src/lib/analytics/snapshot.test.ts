import { describe, expect, it } from "vitest";
import sample from "../../../data/ejemplo.json";
import { latestSnapshot, SNAPSHOT_QUERY } from "./snapshot";

const config = { url: "https://x.supabase.co", secretKey: "sb_secret_1" };
const real = { ...sample, sample: false };

describe("latestSnapshot", () => {
  it("asks only for the newest real summary and validates it", async () => {
    const urls: string[] = [];
    const data = await latestSnapshot(config, async (url) => {
      urls.push(url);
      return new Response(JSON.stringify([{ data: real }]));
    });
    expect(urls).toEqual([`https://x.supabase.co/rest/v1/${SNAPSHOT_QUERY}`]);
    expect(SNAPSHOT_QUERY).toContain("sample=eq.false");
    expect(data?.sample).toBe(false);
    expect(data?.monthly.length).toBe(sample.monthly.length);
  });

  it("returns null when nothing was uploaded", async () => {
    await expect(latestSnapshot(config, async () => new Response("[]"))).resolves.toBeNull();
  });

  it("throws on a malformed summary or a Supabase error", async () => {
    await expect(
      latestSnapshot(
        config,
        async () => new Response(JSON.stringify([{ data: { sample: false } }])),
      ),
    ).rejects.toThrow();
    await expect(
      latestSnapshot(
        config,
        async () => new Response(JSON.stringify({ message: "denied" }), { status: 401 }),
      ),
    ).rejects.toThrow("Analytics store error: denied");
  });
});
