// Login for the private panel: a short list of users kept in one server
// variable (PANEL_USERS) and a signed session cookie. No database needed.
// Uses Web Crypto only, so it runs the same in Node, Vercel or Cloudflare Workers.
//
// PANEL_USERS = "user1@mail.com:<salt>:<hash>;user2@mail.com:<salt>:<hash>"
// Each line is made by `npm run usuario -- <email>` (PBKDF2-SHA256).
// ADMIN_EMAIL = "user1@mail.com" marks who sees the admin page.

export const SESSION_COOKIE = "sp_session";
export const SESSION_TTL_SECONDS = 12 * 60 * 60;
// Cloudflare Workers caps PBKDF2 at 100,000 iterations.
export const PBKDF2_ITERATIONS = 100_000;

const encoder = new TextEncoder();

export interface PanelUser {
  email: string;
  salt: string;
  hash: string;
}

export function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): string {
  return atob(text.replace(/-/g, "+").replace(/_/g, "/"));
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return toBase64Url(new Uint8Array(signature));
}

/** Compares two strings without leaking where they differ. */
export function constantTimeEqual(a: string, b: string): boolean {
  const x = encoder.encode(a);
  const y = encoder.encode(b);
  let diff = x.length ^ y.length;
  const length = Math.max(x.length, y.length);
  for (let i = 0; i < length; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** PBKDF2-SHA256 of a password with a base64url salt. */
export async function hashPassword(password: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return toBase64Url(new Uint8Array(bits));
}

/** Reads PANEL_USERS. Lines that do not have the right shape are skipped. */
export function parseUsers(value: string | undefined): PanelUser[] {
  if (!value) return [];
  return value
    .split(/[;\n]/)
    .map((line) => line.trim())
    .filter(Boolean)
    .flatMap((line) => {
      const parts = line.split(":");
      if (parts.length !== 3) return [];
      const [email = "", salt = "", hash = ""] = parts;
      if (!email.includes("@") || salt.length < 16 || hash.length < 40) return [];
      return [{ email: normalizeEmail(email), salt, hash }];
    });
}

/** Returns the user's email when email and password match, otherwise null. */
export async function authenticate(
  users: PanelUser[],
  email: string,
  password: string,
): Promise<string | null> {
  const wanted = normalizeEmail(email);
  const user = users.find((u) => u.email === wanted);
  // Hash even when the user does not exist, so timing does not reveal who has an account.
  const hash = await hashPassword(password, user?.salt ?? "no-user-salt-padding");
  if (!user || !password) return null;
  return constantTimeEqual(hash, user.hash) ? user.email : null;
}

/** Token "<email base64url>.<expiry seconds>.<signature>". */
export async function createSessionToken(
  secret: string,
  email: string,
  nowSeconds: number,
  ttl = SESSION_TTL_SECONDS,
): Promise<string> {
  const who = toBase64Url(encoder.encode(normalizeEmail(email)));
  const expires = Math.floor(nowSeconds) + ttl;
  return `${who}.${expires}.${await hmac(secret, `panel:${who}:${expires}`)}`;
}

/**
 * Returns the signed-in email when the token is valid, not expired and the
 * user is still in the list (removing a user from PANEL_USERS logs them out).
 */
export async function verifySessionToken(
  token: string | undefined,
  secret: string | undefined,
  users: PanelUser[],
  nowSeconds: number,
): Promise<string | null> {
  if (!token || !secret) return null;
  const match = /^([A-Za-z0-9_-]+)\.(\d{1,12})\.([A-Za-z0-9_-]+)$/.exec(token);
  if (!match) return null;
  const [, who = "", exp = "0", signature = ""] = match;
  if (Number(exp) <= nowSeconds) return null;
  const expected = await hmac(secret, `panel:${who}:${exp}`);
  if (!constantTimeEqual(signature, expected)) return null;
  let email: string;
  try {
    email = fromBase64Url(who);
  } catch {
    return null;
  }
  return users.some((u) => u.email === email) ? email : null;
}

/**
 * Reads ADMIN_EMAIL: one or more emails separated by ";" or ",". Only emails
 * that also have a login in PANEL_USERS count, so an admin always signs in the usual way.
 */
export function parseAdmins(value: string | undefined, users: PanelUser[]): string[] {
  if (!value) return [];
  const known = new Set(users.map((u) => u.email));
  const admins = value
    .split(/[;,\n]/)
    .map(normalizeEmail)
    .filter((email) => email.includes("@") && known.has(email));
  return [...new Set(admins)];
}

export function isAdmin(email: string | null, admins: string[]): boolean {
  return email !== null && admins.includes(normalizeEmail(email));
}

/** Server settings for the panel. Missing values keep the panel locked. */
export function readAuthConfig(env: Record<string, string | undefined>) {
  const users = parseUsers(env.PANEL_USERS);
  const secret = env.SESSION_SECRET;
  const ready = users.length > 0 && Boolean(secret && secret.length >= 32);
  const admins = parseAdmins(env.ADMIN_EMAIL, users);
  return { users, secret, ready, admins };
}
