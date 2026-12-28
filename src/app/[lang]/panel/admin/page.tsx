import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { loadAnalytics } from "@/lib/analytics/load";
import { readAuthConfig, SESSION_TTL_SECONDS } from "@/lib/auth/session";
import { getSession } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function AdminPage({ params }: PageProps<"/[lang]/panel/admin">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const session = await getSession();
  if (!session) redirect(`/${lang}/login`);
  // Other panel users get a plain 404, so the page does not reveal that it exists.
  if (!session.admin) notFound();

  const { admin: t } = await getDictionary(lang);
  const { users, admins } = readAuthConfig(process.env);
  const data = loadAnalytics();

  return (
    <main className="wide">
      <p className="small">
        <Link href={`/${lang}/panel`}>← {t.back}</Link>
      </p>
      <h1>{t.heading}</h1>
      <p className="lead">{t.intro}</p>

      <section>
        <h2>
          {t.usersTitle} ({users.length})
        </h2>
        <table className="tasks">
          <thead>
            <tr>
              <th scope="col">{t.email}</th>
              <th scope="col">{t.role}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.email}>
                <th scope="row">
                  {u.email}
                  {u.email === session.email ? <span className="muted"> · {t.you}</span> : null}
                </th>
                <td>{admins.includes(u.email) ? t.roleAdmin : t.roleUser}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">{t.howToChange}</p>
      </section>

      <section>
        <h2>{t.settingsTitle}</h2>
        <dl className="facts">
          <dt>{t.sessionLength}</dt>
          <dd>
            {SESSION_TTL_SECONDS / 3600} {t.hours}
          </dd>
          <dt>{t.dataSource}</dt>
          <dd>{data.sample ? t.dataSample : t.dataReal}</dd>
          <dt>{t.dataDate}</dt>
          <dd>{new Date(data.generatedAt).toLocaleString(lang)}</dd>
        </dl>
      </section>
    </main>
  );
}
