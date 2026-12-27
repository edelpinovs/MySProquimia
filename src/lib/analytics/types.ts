// Shape of the aggregated sales summary the dashboard reads.
// It is produced by tools/exportar_agregados.py (real data, never committed)
// or by tools/generate-sample.mjs (made-up sample data, committed).
// It holds totals only: no customer names, codes or invoice lines.

export interface MonthPoint {
  /** "YYYY-MM" */
  month: string;
  amount: number;
  lines: number;
  customers: number;
}

export interface YearPoint {
  year: number;
  amount: number;
  lines: number;
  customers: number;
  units: number;
}

export interface Breakdown {
  name: string;
  total: number;
  /** Amount per year, keyed by the year as a string ("2024"). */
  byYear: Record<string, number>;
}

export interface Analytics {
  /** True when the file holds made-up sample data. */
  sample: boolean;
  /** ISO date-time the file was generated. */
  generatedAt: string;
  /** Short note on how amounts are measured (currency, adjustments). */
  amountNote: string;
  monthly: MonthPoint[];
  yearly: YearPoint[];
  families: Breakdown[];
  products: Breakdown[];
  markets: Breakdown[];
  zones: Breakdown[];
  provinces: Breakdown[];
}

export const BREAKDOWN_KEYS = ["families", "products", "markets", "zones", "provinces"] as const;
export type BreakdownKey = (typeof BREAKDOWN_KEYS)[number];
