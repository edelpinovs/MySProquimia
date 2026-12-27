import { describe, expect, it } from "vitest";
import {
  availableYears,
  changeRatio,
  formatCompact,
  formatNumber,
  formatPercent,
  monthsOfYear,
  niceTicks,
  rankBreakdown,
  resolveYear,
  yearSummary,
} from "./compute";
import type { Analytics } from "./types";

const data: Analytics = {
  sample: true,
  generatedAt: "2026-12-27T00:00:00Z",
  amountNote: "test",
  monthly: [
    { month: "2024-01", amount: 100, lines: 2, customers: 1 },
    { month: "2024-03", amount: 50, lines: 1, customers: 1 },
  ],
  yearly: [
    { year: 2023, amount: 0, lines: 0, customers: 0, units: 0 },
    { year: 2024, amount: 150, lines: 3, customers: 2, units: 10 },
    { year: 2025, amount: 300, lines: 5, customers: 3, units: 20 },
  ],
  families: [],
  products: [
    { name: "B", total: 30, byYear: { "2024": 10, "2025": 20 } },
    { name: "A", total: 60, byYear: { "2025": 60 } },
    { name: "C", total: 5, byYear: { "2025": 5 } },
    { name: "D", total: 1, byYear: { "2024": 1 } },
  ],
  markets: [],
  zones: [],
  provinces: [],
};

describe("years", () => {
  it("lists and resolves years", () => {
    expect(availableYears(data)).toEqual([2023, 2024, 2025]);
    expect(resolveYear(data, "2024")).toBe(2024);
    expect(resolveYear(data, "1999")).toBe(2025);
    expect(resolveYear(data, "abc")).toBe(2025);
    expect(resolveYear(data, undefined)).toBe(2025);
    expect(resolveYear({ ...data, yearly: [] }, "2024")).toBeNull();
  });
});

describe("yearSummary", () => {
  it("compares with the previous year", () => {
    expect(yearSummary(data, 2025)?.change).toBe(1);
    expect(yearSummary(data, 2024)?.change).toBeNull();
    expect(yearSummary(data, 2023)?.previousAmount).toBeNull();
    expect(yearSummary(data, 2030)).toBeNull();
  });
  it("changeRatio handles negatives and missing values", () => {
    expect(changeRatio(50, 100)).toBe(-0.5);
    expect(changeRatio(50, -100)).toBe(1.5);
    expect(changeRatio(50, null)).toBeNull();
  });
});

describe("monthsOfYear", () => {
  it("fills the twelve months", () => {
    const months = monthsOfYear(data, 2024);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ month: 1, amount: 100 });
    expect(months[1]).toEqual({ month: 2, amount: 0 });
    expect(months[2]?.amount).toBe(50);
  });
});

describe("rankBreakdown", () => {
  it("ranks a year and folds the rest", () => {
    const rows = rankBreakdown(data.products, 2025, 2, "Otros");
    expect(rows.map((r) => r.name)).toEqual(["A", "B", "Otros"]);
    expect(rows[2]).toMatchObject({ value: 5, other: true });
    expect(rows.reduce((s, r) => s + r.share, 0)).toBeCloseTo(1);
  });
  it("uses totals when no year is given and drops empty rows", () => {
    const rows = rankBreakdown(data.products, null, 10, "Otros");
    expect(rows.map((r) => r.name)).toEqual(["A", "B", "C", "D"]);
    expect(rankBreakdown(data.products, 2023, 3, "Otros")).toEqual([]);
    expect(rankBreakdown(data.products, 2025, 0, "Otros")).toHaveLength(1);
  });
});

describe("niceTicks", () => {
  it("returns round steps that cover the max", () => {
    expect(niceTicks(0)).toEqual([0]);
    expect(niceTicks(95)).toEqual([0, 50, 100]);
    expect(niceTicks(1234567).at(-1)).toBeGreaterThanOrEqual(1234567);
    expect(niceTicks(7, 4)).toEqual([0, 2, 4, 6, 8]);
    expect(niceTicks(3, 4)).toEqual([0, 1, 2, 3]);
    expect(niceTicks(40, 4)).toEqual([0, 10, 20, 30, 40]);
  });
});

describe("format", () => {
  it("formats numbers for a locale", () => {
    expect(formatNumber(1234.6, "en")).toBe("1,235");
    expect(formatCompact(1_200_000, "en")).toBe("1.2M");
    expect(formatPercent(0.123, "en", true)).toBe("+12.3%");
    expect(formatPercent(0.5, "en")).toBe("50%");
  });
});
