"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import {
  authenticate,
  createSessionToken,
  readAuthConfig,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
} from "@/lib/auth/session";

function localeFrom(form: FormData): string {
  const lang = String(form.get("lang") ?? "");
  return isLocale(lang) ? lang : "es";
}

export async function login(form: FormData): Promise<void> {
  const lang = localeFrom(form);
  const { users, secret, ready } = readAuthConfig(process.env);
  const email = await (ready
    ? authenticate(users, String(form.get("email") ?? ""), String(form.get("password") ?? ""))
    : Promise.resolve(null));
  if (!email || !secret) {
    // A short pause makes guessing passwords slower.
    await new Promise((resolve) => setTimeout(resolve, 800));
    redirect(`/${lang}/login?error=1`);
  }
  const token = await createSessionToken(secret, email, Date.now() / 1000);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
  redirect(`/${lang}/panel`);
}

export async function logout(form: FormData): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
  redirect(`/${localeFrom(form)}/login`);
}
