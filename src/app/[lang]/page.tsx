import Link from "next/link";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";

export default async function Home({ params }: PageProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { home } = await getDictionary(lang);
  const modules = [home.modules.catalog, home.modules.assistant, home.modules.stores];
  return (
    <main>
      <h1>{home.heading}</h1>
      <p className="lead">{home.intro}</p>
      <ul className="modules">
        {modules.map((name) => (
          <li key={name}>
            <span>{name}</span>
            <span className="badge">{home.soon}</span>
          </li>
        ))}
      </ul>
      <p>
        <Link href={`/${lang}/login`}>{home.panelLink}</Link>
      </p>
    </main>
  );
}
