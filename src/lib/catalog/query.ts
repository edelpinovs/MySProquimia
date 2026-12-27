import type { Catalog, Product, Sector, SectorKey } from "./types";

// Lowercase without accents, so "banos" finds "Baños" and "limpiacristales" ignores case.
export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function findProduct(catalog: Catalog, slug: string): Product | undefined {
  return catalog.products.find((p) => p.slug === slug);
}

export function findSector(catalog: Catalog, key: string): Sector | undefined {
  return catalog.sectors.find((s) => s.key === key);
}

export function isSectorKey(catalog: Catalog, key: string | undefined): key is SectorKey {
  return key !== undefined && catalog.sectors.some((s) => s.key === key);
}

/** Products in sector order, then by name. */
export function sortedProducts(catalog: Catalog): Product[] {
  const order = new Map(catalog.sectors.map((s, i) => [s.key, i]));
  return [...catalog.products].sort(
    (a, b) =>
      (order.get(a.sector) ?? 0) - (order.get(b.sector) ?? 0) || a.name.localeCompare(b.name, "es"),
  );
}

/** Filters by sector and by words in name, type or summary (every word must match). */
export function filterProducts(
  catalog: Catalog,
  options: { sector?: string; query?: string },
): Product[] {
  const words = normalize(options.query ?? "")
    .split(/\s+/)
    .filter(Boolean);
  return sortedProducts(catalog).filter((p) => {
    if (options.sector && p.sector !== options.sector) return false;
    if (words.length === 0) return true;
    const haystack = normalize(`${p.name} ${p.type} ${p.summary}`);
    return words.every((w) => haystack.includes(w));
  });
}

export function countBySector(catalog: Catalog): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const p of catalog.products) counts[p.sector] = (counts[p.sector] ?? 0) + 1;
  return counts;
}

/** Products recommended for a sector's tasks, resolved and without unknown slugs. */
export function taskProducts(catalog: Catalog, slugs: string[]): Product[] {
  return slugs.flatMap((slug) => {
    const p = findProduct(catalog, slug);
    return p ? [p] : [];
  });
}

/** Other products of the same sector, for the "related" list on a product page. */
export function relatedProducts(catalog: Catalog, product: Product, limit = 4): Product[] {
  return sortedProducts(catalog)
    .filter((p) => p.sector === product.sector && p.slug !== product.slug)
    .slice(0, limit);
}

/** Sectors whose solution lists mention this product, besides its own sector. */
export function sectorsUsing(catalog: Catalog, product: Product): Sector[] {
  return catalog.sectors.filter(
    (s) => s.key === product.sector || s.tasks.some((t) => t.products.includes(product.slug)),
  );
}
