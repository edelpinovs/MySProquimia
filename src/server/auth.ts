import { cookies } from "next/headers";
import { isAdmin, readAuthConfig, SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

export interface PanelSession {
  email: string;
  admin: boolean;
}

/** Signed-in panel user and whether ADMIN_EMAIL lists them. Reads server settings on each call. */
export async function getSession(): Promise<PanelSession | null> {
  const { users, secret, ready, admins } = readAuthConfig(process.env);
  if (!ready) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const email = await verifySessionToken(token, secret, users, Date.now() / 1000);
  return email ? { email, admin: isAdmin(email, admins) } : null;
}

/** Email of the signed-in panel user, or null. */
export async function getSessionEmail(): Promise<string | null> {
  return (await getSession())?.email ?? null;
}
