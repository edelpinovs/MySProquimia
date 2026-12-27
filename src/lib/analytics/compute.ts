import type { Analytics, Breakdown } from "./types";

export interface YearSummary {
  year: number;
  amount: number;
  lines: number;
  customers: number;
  units: number;
  previousAmount: number | null;
  /** Change against the previous year as a ratio (0.12 = +12 %), null when there is nothing to compare. */
  change: number | null;
}

export interface RankedItem {
  name: string;
  value: number;
  /** Share of the total for the period, 0..1. */
  share: number;
  /** True for the folded "others" row. */
  other: boolean;
}

/** Years present in the data, oldest first. */
export function availableYears(data: Analytics): number[] {
  return data.yearly.map((y) => y.year);
}

/** Picks the requested year if present, otherwise the latest one. */
export function resolveYear(data: Analytics, requested: string | undefined): number | null {
  const years = availableYears(data);
  if (years.length === 0) return null;
  const wanted = Number(requested);
  if (requested && Number.isInteger(wanted) && years.includes(wanted)) return wanted;
  return years[years.length - 1] ?? null;
}

export function changeRatio(current: number, previous: number | null): number | null {
  if (previous === null || previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

export function yearSummary(data: Analytics, year: number): YearSummary | null {
  const row = data.yearly.find((y) => y.year === year);
  if (!row) return null;
  const prev = data.yearly.find((y) => y.year === year - 1);
  const previousAmount = prev ? prev.amount : null;
  return { ...row, previousAmount, change: changeRatio(row.amount, previousAmount) };
}

/** The twelve months of a year, with zero where there were no sales. */
export function monthsOfYear(data: Analytics, year: number): { month: number; amount: number }[] {
  const byMonth = new Map(data.monthly.map((m) => [m.month, m.amount]));
  return Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, "0")}`;
    return { month: i + 1, amount: byMonth.get(key) ?? 0 };
  });
}

function valueFor(item: Breakdown, year: number | null): number {
  return year === null ? item.total : (item.byYear[String(year)] ?? 0);
}

/**
 * Sorts a breakdown for one year (or all years when year is null), keeps the
 * top `limit` items and folds the rest into one row named `otherLabel`.
 * Items with no sales in the period are dropped.
 */
export function rankBreakdown(
  items: Breakdown[],
  year: number | null,
  limit: number,
  otherLabel: string,
): RankedItem[] {
  const rows = items
    .map((item) => ({ name: item.name, value: valueFor(item, year) }))
    .filter((r) => r.value !== 0)
    .sort((a, b) => b.value - a.value || a.name.localeCompare(b.name));
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  const share = (v: number) => (total === 0 ? 0 : v / total);
  const head = rows.slice(0, Math.max(0, limit));
  const tail = rows.slice(head.length);
  const ranked: RankedItem[] = head.map((r) => ({ ...r, share: share(r.value), other: false }));
  if (tail.length > 0) {
    const value = tail.reduce((sum, r) => sum + r.value, 0);
    ranked.push({ name: otherLabel, value, share: share(value), other: true });
  }
  return ranked;
}

/** Round axis ticks from 0 up to at least `max`, about `count` of them. */
export function niceTicks(max: number, count = 4): number[] {
  if (!(max > 0)) return [0];
  const rough = max / count;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const residual = rough / magnitude;
  const step = (residual > 5 ? 10 : residual > 2 ? 5 : residual > 1 ? 2 : 1) * magnitude;
  const ticks: number[] = [];
  for (let t = 0; t < max + step / 2; t += step) ticks.push(Number(t.toPrecision(12)));
  if ((ticks[ticks.length - 1] ?? 0) < max)
    ticks.push(Number((ticks.length * step).toPrecision(12)));
  return ticks;
}

/** Compact amount for axes and tiles: 1.2 M, 350 k. */
export function formatCompact(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(
    value,
  );
}

export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(value);
}

export function formatPercent(ratio: number, locale: string, signed = false): string {
  return new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
    signDisplay: signed ? "exceptZero" : "auto",
  }).format(ratio);
}
