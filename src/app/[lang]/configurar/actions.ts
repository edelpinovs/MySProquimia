"use server";

import { redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { checkPassword, makeUser } from "@/lib/auth/accounts";
import { constantTimeEqual, normalizeEmail } from "@/lib/auth/session";
import { loadAuth } from "@/server/accounts";
import { startSession } from "@/server/auth";

// First access: the owner in ADMIN_EMAIL sets their password with the SETUP_CODE
// they chose in Vercel. Works once; after that the page closes.
export async function createFirstAdmin(form: FormData): Promise<void> {
  const raw = String(form.get("lang") ?? "");
  const lang = isLocale(raw) ? raw : "es";
  const fail = (error: string): never => redirect(`/${lang}/configurar?error=${error}`);

  const auth = await loadAuth();
  if (!auth.setupOpen || !auth.store) fail("closed");
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const code = String(form.get("code") ?? "");
  const password = String(form.get("password") ?? "");
  const repeat = String(form.get("repeat") ?? "");

  const codeOk = constantTimeEqual(code, process.env.SETUP_CODE ?? "");
  if (!auth.owners.includes(email) || !codeOk) {
    await new Promise((resolve) => setTimeout(resolve, 800));
    fail("credentials");
  }
  const problem = checkPassword(password, repeat);
  if (problem) fail(problem);

  const store = auth.store!;
  if (!(await store.claimSetup())) fail("closed");
  await store.put(await makeUser(email, password, "admin"));
  const fresh = await loadAuth();
  if (!fresh.secret) fail("closed");
  await startSession(fresh.secret!, email);
  redirect(`/${lang}/panel/admin?ok=welcome`);
}
