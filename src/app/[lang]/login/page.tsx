import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries";
import { loadAuth } from "@/server/accounts";
import { getSessionEmail } from "@/server/auth";
import { login } from "./actions";

export const dynamic = "force-dynamic";

export default async function LoginPage({ params, searchParams }: PageProps<"/[lang]/login">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  if (await getSessionEmail()) redirect(`/${lang}/panel`);
  const { login: t } = await getDictionary(lang);
  const { error } = await searchParams;
  const { ready, setupOpen } = await loadAuth();

  return (
    <main className="narrow">
      <h1>{t.heading}</h1>
      {setupOpen && (
        <p className="notice">
          {t.setupOpen} <Link href={`/${lang}/configurar`}>{t.setupLink}</Link>
        </p>
      )}
      {!ready && !setupOpen && <p className="notice">{t.notConfigured}</p>}
      {error && <p className="notice error">{t.error}</p>}
      <form action={login} className="login-form">
        <input type="hidden" name="lang" value={lang} />
        <label>
          {t.email}
          <input type="email" name="email" autoComplete="username" required />
        </label>
        <label>
          {t.password}
          <input type="password" name="password" autoComplete="current-password" required />
        </label>
        <button type="submit" disabled={!ready}>
          {t.submit}
        </button>
      </form>
      <p>
        <Link href={`/${lang}`}>{t.back}</Link>
      </p>
    </main>
  );
}
