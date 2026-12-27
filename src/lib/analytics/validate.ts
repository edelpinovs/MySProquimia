import {
  BREAKDOWN_KEYS,
  type Analytics,
  type Breakdown,
  type MonthPoint,
  type YearPoint,
} from "./types";

// Checks that an unknown JSON value has the Analytics shape, so a bad export
// fails loudly at build time instead of drawing wrong charts.

function fail(path: string, expected: string): never {
  throw new Error(`Invalid analytics data at ${path}: expected ${expected}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function num(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) fail(path, "a finite number");
  return value;
}

function str(value: unknown, path: string): string {
  if (typeof value !== "string") fail(path, "a string");
  return value;
}

function arr(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) fail(path, "an array");
  return value;
}

function month(value: unknown, path: string): MonthPoint {
  if (!isRecord(value)) fail(path, "an object");
  const m = str(value.month, `${path}.month`);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) fail(`${path}.month`, "YYYY-MM");
  return {
    month: m,
    amount: num(value.amount, `${path}.amount`),
    lines: num(value.lines, `${path}.lines`),
    customers: num(value.customers, `${path}.customers`),
  };
}

function year(value: unknown, path: string): YearPoint {
  if (!isRecord(value)) fail(path, "an object");
  return {
    year: num(value.year, `${path}.year`),
    amount: num(value.amount, `${path}.amount`),
    lines: num(value.lines, `${path}.lines`),
    customers: num(value.customers, `${path}.customers`),
    units: num(value.units, `${path}.units`),
  };
}

function breakdown(value: unknown, path: string): Breakdown {
  if (!isRecord(value)) fail(path, "an object");
  const byYear = value.byYear;
  if (!isRecord(byYear)) fail(`${path}.byYear`, "an object");
  const clean: Record<string, number> = {};
  for (const [k, v] of Object.entries(byYear)) {
    if (!/^\d{4}$/.test(k)) fail(`${path}.byYear`, "four-digit year keys");
    clean[k] = num(v, `${path}.byYear.${k}`);
  }
  return {
    name: str(value.name, `${path}.name`),
    total: num(value.total, `${path}.total`),
    byYear: clean,
  };
}

export function parseAnalytics(value: unknown): Analytics {
  if (!isRecord(value)) fail("$", "an object");
  if (typeof value.sample !== "boolean") fail("$.sample", "a boolean");
  const result: Analytics = {
    sample: value.sample,
    generatedAt: str(value.generatedAt, "$.generatedAt"),
    amountNote: str(value.amountNote, "$.amountNote"),
    monthly: arr(value.monthly, "$.monthly").map((m, i) => month(m, `$.monthly[${i}]`)),
    yearly: arr(value.yearly, "$.yearly").map((y, i) => year(y, `$.yearly[${i}]`)),
    families: [],
    products: [],
    markets: [],
    zones: [],
    provinces: [],
  };
  for (const key of BREAKDOWN_KEYS) {
    result[key] = arr(value[key], `$.${key}`).map((b, i) => breakdown(b, `$.${key}[${i}]`));
  }
  result.yearly.sort((a, b) => a.year - b.year);
  result.monthly.sort((a, b) => a.month.localeCompare(b.month));
  return result;
}
