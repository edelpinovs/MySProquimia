// Genera data/ejemplo.json: datos INVENTADOS con la misma forma que el export real.
// Los nombres de familias, productos, mercados y zonas son ficticios.
// Uso: node tools/generate-sample.mjs
import { writeFileSync } from "node:fs";

let seed = 20261227;
function random() {
  // mulberry32: deterministic, so the sample does not change between runs
  seed = (seed + 0x6d2b79f5) | 0;
  let t = seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const years = Array.from({ length: 10 }, (_, i) => 2016 + i);
const families = [
  ["Lavandería", 0.24],
  ["Cocina y vajilla", 0.2],
  ["Superficies y suelos", 0.17],
  ["Baños y sanitarios", 0.13],
  ["Desinfección", 0.11],
  ["Piscinas", 0.08],
  ["Higiene personal", 0.05],
  ["Ambientadores", 0.02],
];
const productNames = {
  Lavandería: ["Detergente Alfa", "Suavizante Brisa", "Quitamanchas Omega", "Blanqueador Delta"],
  "Cocina y vajilla": ["Lavavajillas Prisma", "Abrillantador Cristal", "Desengrasante Titán"],
  "Superficies y suelos": ["Multiusos Aurora", "Limpiasuelos Pino", "Decapante Roca"],
  "Baños y sanitarios": ["Desincrustante Ola", "Limpiador Sanitario Azul"],
  Desinfección: ["Desinfectante Escudo", "Gel Hidroalcohólico Puro"],
  Piscinas: ["Cloro Granulado Mar", "Reductor de pH Coral"],
  "Higiene personal": ["Jabón de Manos Nube"],
  Ambientadores: ["Ambientador Jardín"],
};
const markets = [
  ["Hotelería", 0.46],
  ["Restauración", 0.21],
  ["Salud", 0.14],
  ["Industria", 0.11],
  ["Comercio", 0.08],
];
const zones = [
  ["Zona Norte", 0.38],
  ["Zona Centro", 0.27],
  ["Zona Oriente", 0.2],
  ["Zona Sur", 0.15],
];
const provinces = [
  ["Provincia A", 0.3],
  ["Provincia B", 0.22],
  ["Provincia C", 0.16],
  ["Provincia D", 0.12],
  ["Provincia E", 0.1],
  ["Provincia F", 0.1],
];
// Monthly seasonality (higher in the dry season) and a dip in 2020-2021.
const season = [1.25, 1.2, 1.15, 1.05, 0.9, 0.8, 0.85, 0.85, 0.8, 0.9, 1.05, 1.2];
const growth = { 2020: 0.55, 2021: 0.7, 2022: 1.05, 2023: 1.15, 2024: 1.22, 2025: 1.3 };

const round = (n) => Math.round(n * 100) / 100;
const yearTotal = (y) =>
  18_000_000 * (growth[y] ?? 0.9 + (y - 2016) * 0.03) * (0.95 + random() * 0.1);

const monthly = [];
const yearly = [];
const totals = {};
for (const y of years) {
  const target = yearTotal(y);
  const weights = season.map((s) => s * (0.9 + random() * 0.2));
  const sum = weights.reduce((a, b) => a + b, 0);
  let amount = 0;
  let lines = 0;
  for (let m = 0; m < 12; m++) {
    const a = round((target * (weights[m] ?? 0)) / sum);
    const l = Math.round(a / 4200);
    amount += a;
    lines += l;
    monthly.push({
      month: `${y}-${String(m + 1).padStart(2, "0")}`,
      amount: a,
      lines: l,
      customers: Math.round(l / 9),
    });
  }
  totals[y] = amount;
  yearly.push({
    year: y,
    amount: round(amount),
    lines,
    customers: Math.round(lines / 40),
    units: Math.round(amount / 310),
  });
}

function split(parts) {
  return parts.map(([name, share]) => {
    const byYear = {};
    let total = 0;
    for (const y of years) {
      const v = round((totals[y] ?? 0) * share * (0.85 + random() * 0.3));
      byYear[String(y)] = v;
      total += v;
    }
    return { name, total: round(total), byYear };
  });
}

const familyRows = split(families);
const products = families.flatMap(([family, share]) => {
  const names = productNames[family] ?? [];
  const weights = names.map((_, i) => 1 / (i + 1.3));
  const sum = weights.reduce((a, b) => a + b, 0);
  return split(names.map((n, i) => [n, (share * (weights[i] ?? 0)) / sum]));
});

const sample = {
  sample: true,
  generatedAt: "2026-12-27T00:00:00Z",
  amountNote: "Datos inventados para probar el panel. No son ventas reales.",
  monthly,
  yearly,
  families: familyRows,
  products,
  markets: split(markets),
  zones: split(zones),
  provinces: split(provinces),
};

writeFileSync(
  new URL("../data/ejemplo.json", import.meta.url),
  `${JSON.stringify(sample, null, 1)}\n`,
);
console.log("data/ejemplo.json escrito con datos inventados.");
