"use server";

import { redirect } from "next/navigation";
import { isLocale } from "@/i18n/config";
import { checkPassword, deleteProblem, isValidEmail, makeUser } from "@/lib/auth/accounts";
import { normalizeEmail } from "@/lib/auth/session";
import type { Role } from "@/lib/auth/store";
import { getSession } from "@/server/auth";

// Every action checks the session again: server actions can be called directly.
async function requireAdmin(form: FormData) {
  const raw = String(form.get("lang") ?? "");
  const lang = isLocale(raw) ? raw : "es";
  const session = await getSession();
  if (!session) redirect(`/${lang}/login`);
  if (!session.admin) redirect(`/${lang}/panel`);
  const back = (key: "ok" | "error", value: string): never =>
    redirect(`/${lang}/panel/admin?${key}=${value}`);
  if (!session.auth.store || session.auth.storeError) back("error", "store");
  return { session, store: session.auth.store!, back };
}

export async function addUser(form: FormData): Promise<void> {
  const { session, store, back } = await requireAdmin(form);
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  const role: Role = form.get("role") === "admin" ? "admin" : "user";
  if (!isValidEmail(email)) back("error", "email");
  if (session.auth.accounts.some((a) => a.email === email)) back("error", "exists");
  if (checkPassword(password)) back("error", "short");
  await store.put(await makeUser(email, password, role));
  back("ok", "added");
}

export async function deleteUser(form: FormData): Promise<void> {
  const { session, store, back } = await requireAdmin(form);
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const target = session.auth.accounts.find((a) => a.email === email);
  const problem = deleteProblem(target, session.email, session.auth.owners);
  if (problem) back("error", problem);
  await store.remove(email);
  back("ok", "deleted");
}

export async function setPassword(form: FormData): Promise<void> {
  const { session, store, back } = await requireAdmin(form);
  const email = normalizeEmail(String(form.get("email") ?? ""));
  const password = String(form.get("password") ?? "");
  const target = session.auth.accounts.find((a) => a.email === email);
  if (!target) back("error", "missing");
  if (checkPassword(password)) back("error", "short");
  // A PANEL_USERS line becomes a stored user with the new password.
  await store.put(await makeUser(email, password, target!.role));
  back("ok", "password");
}
