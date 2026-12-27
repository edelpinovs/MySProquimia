import { describe, expect, it } from "vitest";
import { catalog } from "./load";
import {
  countBySector,
  filterProducts,
  findProduct,
  findSector,
  isSectorKey,
  normalize,
  relatedProducts,
  sectorsUsing,
  sortedProducts,
  taskProducts,
} from "./query";

describe("catalog content", () => {
  it("loads the real catalog files", () => {
    expect(catalog.products.length).toBeGreaterThan(30);
    expect(catalog.sectors).toHaveLength(8);
  });

  it("recommends every product in at least one solution", () => {
    const used = new Set(catalog.sectors.flatMap((s) => s.tasks.flatMap((t) => t.products)));
    const unused = catalog.products.filter((p) => !used.has(p.slug)).map((p) => p.slug);
    expect(unused).toEqual([]);
  });

  it("publishes no prices", () => {
    const json = JSON.stringify(catalog);
    expect(json).not.toMatch(/\$\s?\d|precio|CUP|USD|MLC/i);
  });
});

describe("catalog queries", () => {
  it("normalizes accents and case", () => {
    expect(normalize("  BAÑOS Cálido ")).toBe("banos calido");
  });

  it("finds products and sectors", () => {
    expect(findProduct(catalog, "teide")?.name).toBe("TEIDE");
    expect(findProduct(catalog, "nada")).toBeUndefined();
    expect(findSector(catalog, "piscinas")?.name).toBe("Piscinas");
    expect(findSector(catalog, "garajes")).toBeUndefined();
  });

  it("checks sector keys", () => {
    expect(isSectorKey(catalog, "piscinas")).toBe(true);
    expect(isSectorKey(catalog, "garajes")).toBe(false);
    expect(isSectorKey(catalog, undefined)).toBe(false);
  });

  it("sorts by sector order, then by name", () => {
    const sorted = sortedProducts(catalog);
    expect(sorted[0]?.sector).toBe(catalog.sectors[0]?.key);
    const kitchens = sorted.filter((p) => p.sector === "cocinas").map((p) => p.name);
    expect(kitchens).toEqual([...kitchens].sort((a, b) => a.localeCompare(b, "es")));
  });

  it("filters by sector and by every word, ignoring accents", () => {
    expect(filterProducts(catalog, {})).toHaveLength(catalog.products.length);
    const pools = filterProducts(catalog, { sector: "piscinas" });
    expect(pools.every((p) => p.sector === "piscinas")).toBe(true);
    expect(filterProducts(catalog, { query: "ALGAS piscinas" }).map((p) => p.slug)).toContain(
      "alganet",
    );
    expect(filterProducts(catalog, { query: "anticalcareo" }).map((p) => p.slug)).toEqual([
      "netcal",
    ]);
    expect(filterProducts(catalog, { sector: "suelos", query: "cloro" })).toEqual([]);
  });

  it("counts products per sector", () => {
    const counts = countBySector(catalog);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(catalog.products.length);
    expect(counts.piscinas).toBe(9);
  });

  it("resolves task products and skips unknown slugs", () => {
    expect(taskProducts(catalog, ["teide", "nada"]).map((p) => p.slug)).toEqual(["teide"]);
  });

  it("lists related products from the same sector", () => {
    const teide = findProduct(catalog, "teide");
    if (!teide) throw new Error("missing teide");
    const related = relatedProducts(catalog, teide, 3);
    expect(related).toHaveLength(3);
    expect(related.every((p) => p.sector === "cocinas" && p.slug !== "teide")).toBe(true);
  });

  it("lists the sectors that use a product", () => {
    const wc6 = findProduct(catalog, "wc-6");
    if (!wc6) throw new Error("missing wc-6");
    expect(sectorsUsing(catalog, wc6).map((s) => s.key)).toEqual(["banos", "amas-de-llave"]);
  });
});
