import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { catalog } from "@/lib/catalog/load";
import { countBySector } from "@/lib/catalog/query";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/soluciones">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return {
    title: `${dict.solutions.heading} · ${dict.meta.title}`,
    description: dict.solutions.intro,
  };
}

export default async function SolutionsPage({ params }: PageProps<"/[lang]/soluciones">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const dict = await getDictionary(lang);
  const counts = countBySector(catalog);
  return (
    <main className="wide">
      <h1>{dict.solutions.heading}</h1>
      <p className="lead">{dict.solutions.intro}</p>
      {lang !== "es" ? <p className="muted small">{dict.catalog.contentLanguage}</p> : null}
      <ul className="cards">
        {catalog.sectors.map((s) => (
          <li key={s.key} className="card">
            <h2 className="card-title">
              <Link href={`/${lang}/soluciones/${s.key}`}>{s.name}</Link>
            </h2>
            <p className="card-summary">{s.intro}</p>
            <p className="card-tags">
              <span className="tag">
                {counts[s.key] ?? 0} {dict.solutions.products}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
