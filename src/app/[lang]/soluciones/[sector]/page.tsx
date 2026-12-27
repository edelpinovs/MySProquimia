import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { catalog } from "@/lib/catalog/load";
import { findSector, taskProducts } from "@/lib/catalog/query";

export const dynamicParams = false;

export function generateStaticParams() {
  return locales.flatMap((lang) => catalog.sectors.map((s) => ({ lang, sector: s.key })));
}

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/soluciones/[sector]">): Promise<Metadata> {
  const { lang, sector: key } = await params;
  const sector = findSector(catalog, key);
  if (!isLocale(lang) || !sector) return {};
  const { meta } = await getDictionary(lang);
  return { title: `${sector.name} · ${meta.title}`, description: sector.intro };
}

export default async function SectorPage({ params }: PageProps<"/[lang]/soluciones/[sector]">) {
  const { lang, sector: key } = await params;
  const sector = findSector(catalog, key);
  if (!isLocale(lang) || !sector) notFound();
  const dict = await getDictionary(lang);
  return (
    <main>
      <p className="small">
        <Link href={`/${lang}/soluciones`}>← {dict.solutions.allSolutions}</Link>
      </p>
      <h1>{sector.name}</h1>
      <p className="lead">{sector.intro}</p>
      {lang !== "es" ? <p className="muted small">{dict.catalog.contentLanguage}</p> : null}
      <table className="tasks">
        <thead>
          <tr>
            <th scope="col">{dict.solutions.needColumn}</th>
            <th scope="col">{dict.solutions.productsColumn}</th>
          </tr>
        </thead>
        <tbody>
          {sector.tasks.map((t) => (
            <tr key={t.need}>
              <th scope="row">{t.need}</th>
              <td>
                <ul className="inline-list">
                  {taskProducts(catalog, t.products).map((p) => (
                    <li key={p.slug}>
                      <Link href={`/${lang}/catalogo/${p.slug}`}>{p.name}</Link>{" "}
                      <span className="muted small">{p.type}</span>
                    </li>
                  ))}
                </ul>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <Link href={`/${lang}/catalogo?sector=${sector.key}`}>{dict.solutions.seeProducts}</Link>
      </p>
      <p className="notice small">{dict.product.safety}</p>
    </main>
  );
}
