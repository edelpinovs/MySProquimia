import { cookies } from "next/headers";
import { readAuthConfig, SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

/** Email of the signed-in panel user, or null. Reads server settings on each call. */
export async function getSessionEmail(): Promise<string | null> {
  const { users, secret, ready } = readAuthConfig(process.env);
  if (!ready) return null;
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySessionToken(token, secret, users, Date.now() / 1000);
}
