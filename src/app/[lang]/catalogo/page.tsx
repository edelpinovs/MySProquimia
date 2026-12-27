import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { catalog } from "@/lib/catalog/load";
import { filterProducts, isSectorKey } from "@/lib/catalog/query";
import { ProductCard } from "../product-card";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/catalogo">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: `${dict.catalog.heading} · ${dict.meta.title}`, description: dict.catalog.intro };
}

export default async function CatalogPage({ params, searchParams }: PageProps<"/[lang]/catalogo">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const query = await searchParams;
  const rawSector = first(query.sector);
  const sector = isSectorKey(catalog, rawSector) ? rawSector : undefined;
  const text = (first(query.q) ?? "").slice(0, 80);
  const products = filterProducts(catalog, { sector, query: text });
  const sectorName = new Map(catalog.sectors.map((s) => [s.key, s.name]));
  const base = `/${lang}/catalogo`;
  const withText = text ? `&q=${encodeURIComponent(text)}` : "";

  return (
    <main className="wide">
      <h1>{dict.catalog.heading}</h1>
      <p className="lead">{dict.catalog.intro}</p>
      {lang !== "es" ? <p className="muted small">{dict.catalog.contentLanguage}</p> : null}

      <form className="search" action={base} method="get" role="search">
        <label htmlFor="q">{dict.catalog.searchLabel}</label>
        <div className="search-row">
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={text}
            placeholder={dict.catalog.searchPlaceholder}
            maxLength={80}
          />
          {sector ? <input type="hidden" name="sector" value={sector} /> : null}
          <button type="submit">{dict.catalog.searchButton}</button>
        </div>
      </form>

      <ul className="chips" aria-label={dict.product.sector}>
        <li>
          <Link
            href={text ? `${base}?q=${encodeURIComponent(text)}` : base}
            aria-current={sector ? undefined : "page"}
          >
            {dict.catalog.allSectors}
          </Link>
        </li>
        {catalog.sectors.map((s) => (
          <li key={s.key}>
            <Link
              href={`${base}?sector=${s.key}${withText}`}
              aria-current={sector === s.key ? "page" : undefined}
            >
              {s.name}
            </Link>
          </li>
        ))}
      </ul>

      <p className="muted small" aria-live="polite">
        {products.length} {dict.catalog.results}
      </p>

      {products.length === 0 ? (
        <p className="notice">
          {dict.catalog.noResults} <Link href={base}>{dict.catalog.clear}</Link>
        </p>
      ) : (
        <ul className="cards">
          {products.map((p) => (
            <ProductCard
              key={p.slug}
              lang={lang}
              product={p}
              sectorName={sectorName.get(p.sector) ?? p.sector}
              labels={dict.catalog}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
