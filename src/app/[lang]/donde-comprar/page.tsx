import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { catalog } from "@/lib/catalog/load";

export async function generateMetadata({
  params,
}: PageProps<"/[lang]/donde-comprar">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const dict = await getDictionary(lang);
  return { title: `${dict.stores.heading} · ${dict.meta.title}`, description: dict.stores.intro };
}

export default async function WhereToBuyPage({ params }: PageProps<"/[lang]/donde-comprar">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const { stores } = await getDictionary(lang);
  const where = catalog.whereToBuy;
  const external = { target: "_blank", rel: "noopener noreferrer" } as const;
  return (
    <main className="wide">
      <h1>{stores.heading}</h1>
      <p className="lead">{stores.intro}</p>

      <ul className="cards">
        <li className="card">
          <h2 className="card-title">{stores.onlineTitle}</h2>
          <p className="card-summary">{stores.onlineText}</p>
          <p>
            <a className="button" href={where.onlineStore} {...external}>
              {stores.onlineButton} <span className="visually-hidden">{stores.newTab}</span>
            </a>
          </p>
        </li>
        <li className="card">
          <h2 className="card-title">{stores.siteTitle}</h2>
          <p className="card-summary">{stores.siteText}</p>
          <p>
            <a href={where.officialSite} {...external}>
              {stores.siteButton} <span className="visually-hidden">{stores.newTab}</span>
            </a>
          </p>
        </li>
      </ul>

      <section>
        <h2>{stores.mapTitle}</h2>
        <p>{stores.mapText}</p>
        <iframe
          className="map"
          src={where.map.embedUrl}
          title={stores.mapFrameTitle}
          loading="lazy"
          referrerPolicy="no-referrer"
        />
        <p>
          <a href={where.map.url} {...external}>
            {stores.mapOpen}
          </a>
        </p>
      </section>
    </main>
  );
}
