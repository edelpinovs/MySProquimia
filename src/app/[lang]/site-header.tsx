import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries";

export function SiteHeader({ lang, nav }: { lang: Locale; nav: Dictionary["nav"] }) {
  const links = [
    { href: `/${lang}/catalogo`, label: nav.catalog },
    { href: `/${lang}/soluciones`, label: nav.solutions },
    { href: `/${lang}/donde-comprar`, label: nav.stores },
  ];
  const other = lang === "es" ? "en" : "es";
  return (
    <header className="site-header">
      <Link href={`/${lang}`} className="brand">
        Suchel Proquimia
      </Link>
      <nav aria-label={nav.label}>
        <ul>
          {links.map((l) => (
            <li key={l.href}>
              <Link href={l.href}>{l.label}</Link>
            </li>
          ))}
          <li>
            <Link href={`/${other}`} hrefLang={other} lang={other}>
              {other.toUpperCase()}
            </Link>
          </li>
        </ul>
      </nav>
    </header>
  );
}
