import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { MIN_PASSWORD } from "@/lib/auth/accounts";
import { loadAuth } from "@/server/accounts";
import { getSessionEmail } from "@/server/auth";
import { createFirstAdmin } from "./actions";

export const dynamic = "force-dynamic";

export default async function SetupPage({ params, searchParams }: PageProps<"/[lang]/configurar">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (await getSessionEmail()) redirect(`/${lang}/panel`);
  const { setup: t } = await getDictionary(lang);
  const { error } = await searchParams;
  const { setupOpen } = await loadAuth();
  const message =
    error === "credentials"
      ? t.errorCredentials
      : error === "short"
        ? t.errorShort
        : error === "mismatch"
          ? t.errorMismatch
          : error === "closed"
            ? t.closed
            : null;

  return (
    <main className="narrow">
      <h1>{t.heading}</h1>
      {message && <p className="notice error">{message}</p>}
      {setupOpen ? (
        <>
          <p>{t.intro}</p>
          <form action={createFirstAdmin} className="login-form">
            <input type="hidden" name="lang" value={lang} />
            <label>
              {t.email}
              <input type="email" name="email" autoComplete="username" required />
            </label>
            <label>
              {t.code}
              <input type="password" name="code" autoComplete="off" required />
            </label>
            <label>
              {t.password}
              <input
                type="password"
                name="password"
                autoComplete="new-password"
                minLength={MIN_PASSWORD}
                required
              />
            </label>
            <label>
              {t.repeat}
              <input
                type="password"
                name="repeat"
                autoComplete="new-password"
                minLength={MIN_PASSWORD}
                required
              />
            </label>
            <button type="submit">{t.submit}</button>
          </form>
        </>
      ) : (
        !message && <p className="notice">{t.closed}</p>
      )}
      <p>
        <Link href={`/${lang}/login`}>{t.toLogin}</Link>
      </p>
    </main>
  );
}
