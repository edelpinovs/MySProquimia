// Public catalog data. Product texts are kept in Spanish (the company's own catalog);
// interface text lives in the dictionaries.

export const SECTOR_KEYS = [
  "cocinas",
  "banos",
  "amas-de-llave",
  "lavanderia",
  "piscinas",
  "suelos",
  "multiusos",
  "higiene-personal",
] as const;

export type SectorKey = (typeof SECTOR_KEYS)[number];

export interface Product {
  slug: string;
  name: string;
  /** Short kind of product, e.g. "Desengrasante en frío". */
  type: string;
  sector: SectorKey;
  summary: string;
  features: string[];
  usage?: string;
  /** Unit sizes sold, e.g. "5 kg". */
  presentations: string[];
  /** Boxes or drums, e.g. "12 × 1 kg (caja)". */
  packs: string[];
  /** Sold in the company's stores. */
  inStores: boolean;
  isNew: boolean;
}

export interface SolutionTask {
  need: string;
  products: string[];
}

export interface Sector {
  key: SectorKey;
  name: string;
  intro: string;
  tasks: SolutionTask[];
}

export interface WhereToBuy {
  onlineStore: string;
  officialSite: string;
  map: { url: string; embedUrl: string };
}

export interface Catalog {
  products: Product[];
  sectors: Sector[];
  whereToBuy: WhereToBuy;
}
