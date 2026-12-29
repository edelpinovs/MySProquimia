import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import {
  formatNumber,
  formatPercent,
  monthsOfYear,
  rankBreakdown,
  resolveYear,
  yearSummary,
} from "@/lib/analytics/compute";
import type { BreakdownKey } from "@/lib/analytics/types";
import { getAnalytics } from "@/server/analytics";
import { getSession } from "@/server/auth";
import { logout } from "../login/actions";
import { MonthLines, RankList, YearBars } from "./charts";

export const dynamic = "force-dynamic";

export default async function PanelPage({ params, searchParams }: PageProps<"/[lang]/panel">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const session = await getSession();
  if (!session) redirect(`/${lang}/login`);
  const { email } = session;

  const { panel: t } = await getDictionary(lang);
  const { data, storeError } = await getAnalytics();
  const { anio } = await searchParams;
  const year = resolveYear(data, typeof anio === "string" ? anio : undefined);
  const summary = year === null ? null : yearSummary(data, year);
  const tableLabels = {
    table: t.table,
    name: t.name,
    amount: t.amount,
    share: t.share,
    noData: t.noData,
  };

  const breakdowns: { key: BreakdownKey; title: string; limit: number }[] = [
    { key: "families", title: t.familiesTitle, limit: 8 },
    { key: "products", title: t.productsTitle, limit: 15 },
    { key: "markets", title: t.marketsTitle, limit: 8 },
    { key: "zones", title: t.zonesTitle, limit: 8 },
    { key: "provinces", title: t.provincesTitle, limit: 10 },
  ];

  return (
    <main className="wide">
      <header className="panel-header">
        <h1>{t.heading}</h1>
        <form action={logout}>
          <input type="hidden" name="lang" value={lang} />
          {session.admin && (
            <>
              <Link href={`/${lang}/panel/admin`}>{t.adminLink}</Link>{" "}
            </>
          )}
          <span className="muted">
            {t.signedInAs} {email}
          </span>{" "}
          <button type="submit">{t.logout}</button>
        </form>
      </header>

      {storeError && <p className="notice">{t.storeError}</p>}
      {data.sample && <p className="notice">{t.sampleBanner}</p>}

      {year !== null && summary && (
        <>
          <section className="tiles" aria-label={`${t.year} ${year}`}>
            <div className="tile">
              <span className="tile-label">
                {t.amount} {year}
              </span>
              <span className="tile-value">{formatNumber(summary.amount, lang)}</span>
              <span className="tile-note">
                {summary.change === null
                  ? t.noPrevious
                  : `${formatPercent(summary.change, lang, true)} · ${t.change}`}
              </span>
            </div>
            <div className="tile">
              <span className="tile-label">{t.customers}</span>
              <span className="tile-value">{formatNumber(summary.customers, lang)}</span>
            </div>
            <div className="tile">
              <span className="tile-label">{t.lines}</span>
              <span className="tile-value">{formatNumber(summary.lines, lang)}</span>
            </div>
            <div className="tile">
              <span className="tile-label">{t.units}</span>
              <span className="tile-value">{formatNumber(summary.units, lang)}</span>
            </div>
          </section>

          <section>
            <h2>{t.yearlyTitle}</h2>
            <p className="muted">{t.yearlyHint}</p>
            <YearBars
              years={data.yearly}
              selected={year}
              locale={lang}
              hrefFor={(y) => `/${lang}/panel?anio=${y}`}
              labels={{ ...tableLabels, year: t.year }}
            />
          </section>

          <section>
            <h2>
              {t.monthlyTitle} · {year}
            </h2>
            <MonthLines
              current={monthsOfYear(data, year).map((m) => m.amount)}
              previous={
                data.yearly.some((y) => y.year === year - 1)
                  ? monthsOfYear(data, year - 1).map((m) => m.amount)
                  : null
              }
              currentLabel={String(year)}
              previousLabel={`${t.previousYear} (${year - 1})`}
              months={t.monthsShort}
              locale={lang}
              labels={{ ...tableLabels, month: t.month }}
            />
          </section>

          <div className="grid-2">
            {breakdowns.map((b) => (
              <section key={b.key}>
                <h2>
                  {b.title} · {year}
                </h2>
                <RankList
                  items={rankBreakdown(data[b.key], year, b.limit, t.others)}
                  locale={lang}
                  labels={tableLabels}
                />
              </section>
            ))}
          </div>
        </>
      )}

      {year === null && <p className="muted">{t.noData}</p>}

      <footer className="muted small">
        <p>
          {t.generatedAt} {new Date(data.generatedAt).toLocaleString(lang)}. {t.amountNote}:{" "}
          {data.amountNote}
        </p>
      </footer>
    </main>
  );
}
