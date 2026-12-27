import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { catalog } from "@/lib/catalog/load";
import { findProduct, findSector, relatedProducts, sectorsUsing } from "@/lib/catalog/query";
import { ProductCard } from "../../product-card";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.flatMap((lang) => catalog.products.map((p) => ({ lang, slug: p.slug })));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/catalogo/[slug]">): Promise<Metadata> {
  const { lang, slug } = await params;
  const product = findProduct(catalog, slug);
  if (!isLocale(lang) || !product) return {};
  const { meta } = await getDictionary(lang);
  return { title: `${product.name} · ${meta.title}`, description: product.summary };
}

export default async function ProductPage({ params }: PageProps<"/[lang]/catalogo/[slug]">) {
  const { lang, slug } = await params;
  const product = findProduct(catalog, slug);
  if (!isLocale(lang) || !product) notFound();
  const dict = await getDictionary(lang);
  const sector = findSector(catalog, product.sector);
  const usedIn = sectorsUsing(catalog, product);
  const related = relatedProducts(catalog, product);
  const sectorName = new Map(catalog.sectors.map((s) => [s.key, s.name]));

  return (
    <main>
      <p className="small">
        <Link href={`/${lang}/catalogo`}>← {dict.product.back}</Link>
      </p>
      <p className="card-sector">
        {dict.product.sector}:{" "}
        <Link href={`/${lang}/soluciones/${product.sector}`}>{sector?.name}</Link>
      </p>
      <h1>{product.name}</h1>
      <p className="lead">{product.type}</p>
      {lang !== "es" ? <p className="muted small">{dict.catalog.contentLanguage}</p> : null}
      <p>{product.summary}</p>

      {product.features.length > 0 ? (
        <section>
          <h2>{dict.product.features}</h2>
          <ul>
            {product.features.map((f) => (
              <li key={f}>{f}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {product.usage ? (
        <section>
          <h2>{dict.product.usage}</h2>
          <p>{product.usage}</p>
        </section>
      ) : null}

      {product.presentations.length > 0 || product.packs.length > 0 ? (
        <section>
          <h2>{dict.product.presentations}</h2>
          <dl className="facts">
            {product.presentations.length > 0 ? (
              <>
                <dt>{dict.product.presentations}</dt>
                <dd>{product.presentations.join(" · ")}</dd>
              </>
            ) : null}
            {product.packs.length > 0 ? (
              <>
                <dt>{dict.product.packs}</dt>
                <dd>{product.packs.join(" · ")}</dd>
              </>
            ) : null}
          </dl>
        </section>
      ) : null}

      <section>
        <h2>{dict.product.availability}</h2>
        <p>{product.inStores ? dict.product.inStores : dict.product.onRequest}</p>
        <p>
          <Link className="button" href={`/${lang}/donde-comprar`}>
            {dict.product.whereToBuy}
          </Link>
        </p>
      </section>

      <section>
        <h2>{dict.product.usedFor}</h2>
        <ul>
          {usedIn.map((s) => (
            <li key={s.key}>
              <Link href={`/${lang}/soluciones/${s.key}`}>{s.name}</Link>
              {s.tasks
                .filter((t) => t.products.includes(product.slug))
                .map((t) => (
                  <span key={t.need} className="muted">
                    {" "}
                    · {t.need}
                  </span>
                ))}
            </li>
          ))}
        </ul>
      </section>

      <p className="notice small">{dict.product.safety}</p>

      {related.length > 0 ? (
        <section>
          <h2>{dict.product.related}</h2>
          <ul className="cards">
            {related.map((p) => (
              <ProductCard
                key={p.slug}
                lang={lang}
                product={p}
                sectorName={sectorName.get(p.sector) ?? p.sector}
                labels={dict.catalog}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
