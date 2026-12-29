import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { deleteProblem, MIN_PASSWORD } from "@/lib/auth/accounts";
import { SESSION_TTL_SECONDS } from "@/lib/auth/session";
import { getAnalytics } from "@/server/analytics";
import { getSession } from "@/server/auth";
import { addUser, deleteUser, setPassword } from "./actions";

export const dynamic = "force-dynamic";

export default async function AdminPage({
  params,
  searchParams,
}: PageProps<"/[lang]/panel/admin">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const session = await getSession();
  if (!session) redirect(`/${lang}/login`);
  // Other panel users get a plain 404, so the page does not reveal that it exists.
  if (!session.admin) notFound();

  const { admin: t } = await getDictionary(lang);
  const { accounts, owners, store, storeError } = session.auth;
  const canManage = Boolean(store) && !storeError;
  const { data, source } = await getAnalytics();
  const query = await searchParams;
  const ok = typeof query.ok === "string" ? query.ok : undefined;
  const error = typeof query.error === "string" ? query.error : undefined;
  const okText = ok ? (t.ok as Record<string, string>)[ok] : undefined;
  const errorText = error ? (t.errors as Record<string, string>)[error] : undefined;

  return (
    <main className="wide">
      <p className="small">
        <Link href={`/${lang}/panel`}>← {t.back}</Link>
      </p>
      <h1>{t.heading}</h1>
      <p className="lead">{t.intro}</p>
      {okText && (
        <p className="notice" role="status">
          {okText}
        </p>
      )}
      {errorText && (
        <p className="notice error" role="alert">
          {errorText}
        </p>
      )}
      {!canManage && <p className="notice">{storeError ? t.storeError : t.noStore}</p>}

      <section>
        <h2>
          {t.usersTitle} ({accounts.length})
        </h2>
        <table className="tasks">
          <thead>
            <tr>
              <th scope="col">{t.email}</th>
              <th scope="col">{t.role}</th>
              {canManage && <th scope="col">{t.actions}</th>}
            </tr>
          </thead>
          <tbody>
            {accounts.map((a) => {
              const removable = deleteProblem(a, session.email, owners) === null;
              return (
                <tr key={a.email}>
                  <th scope="row">
                    {a.email}
                    {a.email === session.email && <span className="muted"> · {t.you}</span>}
                    {a.source === "env" && <span className="muted"> · {t.fromEnv}</span>}
                  </th>
                  <td>
                    {a.role === "admin" ? t.roleAdmin : t.roleUser}
                    {owners.includes(a.email) && <span className="muted"> · {t.owner}</span>}
                  </td>
                  {canManage && (
                    <td>
                      <form action={setPassword} className="inline-form">
                        <input type="hidden" name="lang" value={lang} />
                        <input type="hidden" name="email" value={a.email} />
                        <label className="visually-hidden" htmlFor={`pw-${a.email}`}>
                          {t.newPassword} {a.email}
                        </label>
                        <input
                          id={`pw-${a.email}`}
                          type="password"
                          name="password"
                          autoComplete="new-password"
                          minLength={MIN_PASSWORD}
                          placeholder={t.newPassword}
                          required
                        />
                        <button type="submit">{t.changePassword}</button>
                      </form>
                      {removable && (
                        <form action={deleteUser} className="inline-form">
                          <input type="hidden" name="lang" value={lang} />
                          <input type="hidden" name="email" value={a.email} />
                          <button type="submit" className="danger">
                            {t.delete}
                          </button>
                        </form>
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      {canManage && (
        <section>
          <h2>{t.addTitle}</h2>
          <form action={addUser} className="login-form admin-form">
            <input type="hidden" name="lang" value={lang} />
            <label>
              {t.email}
              <input type="email" name="email" autoComplete="off" required />
            </label>
            <label>
              {t.tempPassword}
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD}
                required
              />
            </label>
            <label>
              {t.role}
              <select name="role" defaultValue="user">
                <option value="user">{t.roleUser}</option>
                <option value="admin">{t.roleAdmin}</option>
              </select>
            </label>
            <button type="submit">{t.add}</button>
          </form>
          <p className="muted small">{t.addHint}</p>
        </section>
      )}

      <section>
        <h2>{t.settingsTitle}</h2>
        <dl className="facts">
          <dt>{t.sessionLength}</dt>
          <dd>
            {SESSION_TTL_SECONDS / 3600} {t.hours}
          </dd>
          <dt>{t.dataSource}</dt>
          <dd>
            {data.sample ? t.dataSample : source === "supabase" ? t.dataSupabase : t.dataReal}
          </dd>
          <dt>{t.dataDate}</dt>
          <dd>{new Date(data.generatedAt).toLocaleString(lang)}</dd>
        </dl>
      </section>
    </main>
  );
}
