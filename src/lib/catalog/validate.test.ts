import { describe, expect, it } from "vitest";
import { parseCatalog } from "./validate";

const product = {
  slug: "teide",
  name: "TEIDE",
  type: "Lavavajillas manual",
  sector: "cocinas",
  summary: "Detergente para vajilla.",
  presentations: ["5 kg"],
  inStores: true,
};
const solutions = {
  sectors: [
    {
      key: "cocinas",
      name: "Cocinas",
      intro: "Intro",
      tasks: [{ need: "Vajilla", products: ["teide"] }],
    },
  ],
};
const where = {
  onlineStore: "https://tienda.example.com/",
  officialSite: "https://www.example.com/",
  map: { url: "https://maps.example.com/v", embedUrl: "https://maps.example.com/e" },
};

function parse(
  overrides: { product?: object; solutions?: object; where?: object; products?: unknown } = {},
) {
  return parseCatalog(
    { products: overrides.products ?? [{ ...product, ...overrides.product }] },
    overrides.solutions ?? solutions,
    overrides.where ?? where,
  );
}

describe("parseCatalog", () => {
  it("accepts valid data and fills defaults", () => {
    const catalog = parse();
    expect(catalog.products[0]).toEqual({ ...product, features: [], packs: [], isNew: false });
    expect(catalog.sectors[0]?.tasks[0]?.products).toEqual(["teide"]);
    expect(catalog.whereToBuy.map.embedUrl).toBe("https://maps.example.com/e");
  });

  it("keeps optional usage, features, packs and isNew", () => {
    const p = parse({
      product: { usage: "Diluir.", features: ["Concentrado"], packs: ["4 × 5 kg"], isNew: true },
    }).products[0];
    expect(p).toMatchObject({
      usage: "Diluir.",
      features: ["Concentrado"],
      packs: ["4 × 5 kg"],
      isNew: true,
    });
  });

  it.each([
    ["an unknown sector", { product: { sector: "garajes" } }, /sector/],
    ["a bad slug", { product: { slug: "Teide 5" } }, /slug/],
    ["an empty summary", { product: { summary: " " } }, /summary/],
    ["a non-boolean inStores", { product: { inStores: "sí" } }, /inStores/],
    ["presentations that are not a list", { product: { presentations: "5 kg" } }, /presentations/],
    ["a product that is not an object", { products: ["teide"] }, /products\[0\]/],
    ["products that are not a list", { products: {} }, /products/],
  ])("rejects %s", (_label, overrides, message) => {
    expect(() => parse(overrides)).toThrow(message);
  });

  it("rejects duplicate slugs", () => {
    expect(() => parse({ products: [product, product] })).toThrow(/unique slug/);
  });

  it("rejects a task that names an unknown product", () => {
    const bad = {
      sectors: [{ ...solutions.sectors[0], tasks: [{ need: "X", products: ["nada"] }] }],
    };
    expect(() => parse({ solutions: bad })).toThrow(/known product/);
  });

  it("rejects a task with no products", () => {
    const bad = { sectors: [{ ...solutions.sectors[0], tasks: [{ need: "X", products: [] }] }] };
    expect(() => parse({ solutions: bad })).toThrow(/at least one product/);
  });

  it("rejects a sector listed twice", () => {
    const dup = solutions.sectors[0];
    expect(() => parse({ solutions: { sectors: [dup, dup] } })).toThrow(/each sector once/);
  });

  it("rejects a product whose sector has no solutions entry", () => {
    const sectors = [{ ...solutions.sectors[0], key: "banos", tasks: [] }];
    expect(() => parse({ solutions: { sectors } })).toThrow(/sector listed in solutions/);
  });

  it("rejects links that are not https", () => {
    expect(() => parse({ where: { ...where, onlineStore: "http://tienda.example.com" } })).toThrow(
      /https/,
    );
    expect(() => parse({ where: { ...where, map: "x" } })).toThrow(/map/);
  });

  it("rejects files that are not objects", () => {
    expect(() => parseCatalog([], solutions, where)).toThrow(/products file/);
    expect(() => parseCatalog({ products: [] }, null, where)).toThrow(/solutions file/);
    expect(() => parseCatalog({ products: [] }, { sectors: [] }, "x")).toThrow(/whereToBuy/);
    expect(() =>
      parseCatalog(
        { products: [] },
        { sectors: [{ key: "cocinas", name: "C", intro: "I", tasks: ["x"] }] },
        where,
      ),
    ).toThrow(/tasks\[0\]/);
    expect(() => parseCatalog({ products: [] }, { sectors: ["x"] }, where)).toThrow(/sectors\[0\]/);
  });
});
