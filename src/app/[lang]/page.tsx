import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { home } = await getDictionary(lang);
  const live = [
    { href: `/${lang}/catalogo`, title: home.modules.catalog, text: home.modules.catalogText },
    {
      href: `/${lang}/soluciones`,
      title: home.modules.solutions,
      text: home.modules.solutionsText,
    },
    { href: `/${lang}/donde-comprar`, title: home.modules.stores, text: home.modules.storesText },
  ];
  return (
    <main>
      <h1>{home.heading}</h1>
      <p className="lead">{home.intro}</p>
      <ul className="cards">
        {live.map((m) => (
          <li key={m.href} className="card">
            <h2 className="card-title">
              <Link href={m.href}>{m.title}</Link>
            </h2>
            <p className="card-summary">{m.text}</p>
          </li>
        ))}
      </ul>
      <ul className="modules">
        <li>
          <span>{home.modules.assistant}</span>
          <span className="badge">{home.soon}</span>
        </li>
      </ul>
      <p>
        <Link href={`/${lang}/login`}>{home.panelLink}</Link>
      </p>
    </main>
  );
}
