import { cookies } from "next/headers";
import type { Account } from "@/lib/auth/accounts";
import {
  createSessionToken,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  verifySessionToken,
} from "@/lib/auth/session";
import { loadAuth, type AuthState } from "./accounts";

export interface PanelSession {
  email: string;
  admin: boolean;
  account: Account;
  auth: AuthState;
}

/** Signed-in panel user, their role and the current settings. Reads them on each call. */
export async function getSession(): Promise<PanelSession | null> {
  const auth = await loadAuth();
  if (!auth.ready || !auth.secret) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const email = await verifySessionToken(token, auth.secret, auth.accounts, Date.now() / 1000);
  const account = auth.accounts.find((a) => a.email === email);
  return email && account ? { email, admin: account.role === "admin", account, auth } : null;
}

/** Email of the signed-in panel user, or null. */
export async function getSessionEmail(): Promise<string | null> {
  return (await getSession())?.email ?? null;
}

export async function startSession(secret: string, email: string): Promise<void> {
  const token = await createSessionToken(secret, email, Date.now() / 1000);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}
