import {
  SECTOR_KEYS,
  type Catalog,
  type Product,
  type Sector,
  type SectorKey,
  type SolutionTask,
  type WhereToBuy,
} from "./types";

// Checks the catalog JSON files so a typo fails the build instead of publishing a broken page.

function fail(path: string, expected: string): never {
  throw new Error(`Invalid catalog data at ${path}: expected ${expected}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, path: string): string {
  if (typeof value !== "string" || value.trim() === "") fail(path, "a non-empty string");
  return value;
}

function texts(value: unknown, path: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) fail(path, "an array of strings");
  return value.map((item, i) => text(item, `${path}[${i}]`));
}

function list(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) fail(path, "an array");
  return value;
}

function bool(value: unknown, path: string, fallback?: boolean): boolean {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== "boolean") fail(path, "true or false");
  return value;
}

function httpsUrl(value: unknown, path: string): string {
  const url = text(value, path);
  if (!url.startsWith("https://")) fail(path, "an https:// address");
  return url;
}

function sectorKey(value: unknown, path: string): SectorKey {
  if (typeof value !== "string" || !(SECTOR_KEYS as readonly string[]).includes(value)) {
    fail(path, `one of ${SECTOR_KEYS.join(", ")}`);
  }
  return value as SectorKey;
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function product(value: unknown, path: string): Product {
  if (!isRecord(value)) fail(path, "an object");
  const slug = text(value.slug, `${path}.slug`);
  if (!SLUG.test(slug)) fail(`${path}.slug`, "lowercase words joined by hyphens");
  const usage = value.usage === undefined ? undefined : text(value.usage, `${path}.usage`);
  return {
    slug,
    name: text(value.name, `${path}.name`),
    type: text(value.type, `${path}.type`),
    sector: sectorKey(value.sector, `${path}.sector`),
    summary: text(value.summary, `${path}.summary`),
    features: texts(value.features, `${path}.features`),
    ...(usage ? { usage } : {}),
    presentations: texts(value.presentations, `${path}.presentations`),
    packs: texts(value.packs, `${path}.packs`),
    inStores: bool(value.inStores, `${path}.inStores`),
    isNew: bool(value.isNew, `${path}.isNew`, false),
  };
}

function task(value: unknown, path: string): SolutionTask {
  if (!isRecord(value)) fail(path, "an object");
  const products = texts(value.products, `${path}.products`);
  if (products.length === 0) fail(`${path}.products`, "at least one product");
  return { need: text(value.need, `${path}.need`), products };
}

function sector(value: unknown, path: string): Sector {
  if (!isRecord(value)) fail(path, "an object");
  return {
    key: sectorKey(value.key, `${path}.key`),
    name: text(value.name, `${path}.name`),
    intro: text(value.intro, `${path}.intro`),
    tasks: list(value.tasks, `${path}.tasks`).map((t, i) => task(t, `${path}.tasks[${i}]`)),
  };
}

function whereToBuy(value: unknown): WhereToBuy {
  if (!isRecord(value)) fail("whereToBuy", "an object");
  if (!isRecord(value.map)) fail("whereToBuy.map", "an object");
  return {
    onlineStore: httpsUrl(value.onlineStore, "whereToBuy.onlineStore"),
    officialSite: httpsUrl(value.officialSite, "whereToBuy.officialSite"),
    map: {
      url: httpsUrl(value.map.url, "whereToBuy.map.url"),
      embedUrl: httpsUrl(value.map.embedUrl, "whereToBuy.map.embedUrl"),
    },
  };
}

export function parseCatalog(
  productsFile: unknown,
  solutionsFile: unknown,
  whereToBuyFile: unknown,
): Catalog {
  if (!isRecord(productsFile)) fail("products file", "an object");
  if (!isRecord(solutionsFile)) fail("solutions file", "an object");

  const products = list(productsFile.products, "products").map((p, i) =>
    product(p, `products[${i}]`),
  );
  const slugs = new Set<string>();
  for (const p of products) {
    if (slugs.has(p.slug)) fail(`products.${p.slug}`, "a unique slug");
    slugs.add(p.slug);
  }

  const sectors = list(solutionsFile.sectors, "sectors").map((s, i) => sector(s, `sectors[${i}]`));
  const seen = new Set<SectorKey>();
  for (const s of sectors) {
    if (seen.has(s.key)) fail(`sectors.${s.key}`, "each sector once");
    seen.add(s.key);
    for (const t of s.tasks) {
      for (const slug of t.products) {
        if (!slugs.has(slug)) fail(`sectors.${s.key}.tasks`, `a known product, got "${slug}"`);
      }
    }
  }
  for (const p of products) {
    if (!seen.has(p.sector)) fail(`products.${p.slug}.sector`, "a sector listed in solutions");
  }

  return { products, sectors, whereToBuy: whereToBuy(whereToBuyFile) };
}
