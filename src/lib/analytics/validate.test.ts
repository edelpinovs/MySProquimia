import { describe, expect, it } from "vitest";
import { loadAnalytics } from "./load";
import { parseAnalytics } from "./validate";

const valid = {
  sample: true,
  generatedAt: "2026-12-27T00:00:00Z",
  amountNote: "note",
  monthly: [
    { month: "2025-02", amount: 1, lines: 1, customers: 1 },
    { month: "2025-01", amount: 2, lines: 1, customers: 1 },
  ],
  yearly: [
    { year: 2025, amount: 3, lines: 2, customers: 1, units: 4 },
    { year: 2024, amount: 1, lines: 1, customers: 1, units: 1 },
  ],
  families: [{ name: "F", total: 3, byYear: { "2025": 3 } }],
  products: [],
  markets: [],
  zones: [],
  provinces: [],
};

describe("parseAnalytics", () => {
  it("accepts a valid file and sorts it", () => {
    const parsed = parseAnalytics(valid);
    expect(parsed.yearly.map((y) => y.year)).toEqual([2024, 2025]);
    expect(parsed.monthly[0]?.month).toBe("2025-01");
    expect(parsed.families[0]?.byYear["2025"]).toBe(3);
  });

  it.each([
    ["not an object", null, "$"],
    ["sample flag", { ...valid, sample: "yes" }, "$.sample"],
    ["note", { ...valid, amountNote: 1 }, "$.amountNote"],
    ["monthly array", { ...valid, monthly: {} }, "$.monthly"],
    ["monthly item", { ...valid, monthly: [1] }, "$.monthly[0]"],
    [
      "month format",
      { ...valid, monthly: [{ ...valid.monthly[0], month: "2025-13" }] },
      "$.monthly[0].month",
    ],
    [
      "amount",
      { ...valid, monthly: [{ ...valid.monthly[0], amount: Number.NaN }] },
      "$.monthly[0].amount",
    ],
    ["year item", { ...valid, yearly: [null] }, "$.yearly[0]"],
    ["units", { ...valid, yearly: [{ ...valid.yearly[0], units: "4" }] }, "$.yearly[0].units"],
    ["breakdown item", { ...valid, zones: ["x"] }, "$.zones[0]"],
    ["byYear", { ...valid, zones: [{ name: "Z", total: 1, byYear: [] }] }, "$.zones[0].byYear"],
    [
      "byYear key",
      { ...valid, zones: [{ name: "Z", total: 1, byYear: { y: 1 } }] },
      "$.zones[0].byYear",
    ],
    [
      "byYear value",
      { ...valid, zones: [{ name: "Z", total: 1, byYear: { "2025": "1" } }] },
      "$.zones[0].byYear.2025",
    ],
    ["name", { ...valid, zones: [{ name: 1, total: 1, byYear: {} }] }, "$.zones[0].name"],
  ])("rejects a bad %s", (_label, input, path) => {
    expect(() => parseAnalytics(input)).toThrow(path);
  });
});

describe("loadAnalytics", () => {
  it("loads the prepared file", () => {
    const data = loadAnalytics();
    expect(data.yearly.length).toBeGreaterThan(0);
    expect(loadAnalytics()).toBe(data);
  });
});
