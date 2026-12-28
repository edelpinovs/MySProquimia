import { hashPassword, normalizeEmail, toBase64Url, type PanelUser } from "./session";
import type { Role, StoredUser } from "./store";

// Pure rules for panel accounts, shared by the login, the first access and the admin page.

export const MIN_PASSWORD = 12;
export const MIN_SETUP_CODE = 12;

export interface Account extends PanelUser {
  role: Role;
  /** "store": managed from the admin page. "env": a line in PANEL_USERS (read only). */
  source: "store" | "env";
}

export function randomToken(bytes = 18): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@:;,]+@[^\s@:;,]+\.[^\s@:;,]+$/.test(email);
}

export type PasswordProblem = "short" | "mismatch" | null;

export function checkPassword(password: string, repeat?: string): PasswordProblem {
  if (password.length < MIN_PASSWORD) return "short";
  if (repeat !== undefined && repeat !== password) return "mismatch";
  return null;
}

export async function makeUser(
  email: string,
  password: string,
  role: Role,
  now = new Date(),
): Promise<StoredUser> {
  const salt = randomToken();
  return {
    email: normalizeEmail(email),
    salt,
    hash: await hashPassword(password, salt),
    role,
    createdAt: now.toISOString(),
  };
}

/**
 * Users from the store and from PANEL_USERS in one list. A stored user wins
 * over an env line with the same email (its password was set from the panel).
 * Anyone in ADMIN_EMAIL is an admin whatever the store says.
 */
export function mergeAccounts(
  envUsers: PanelUser[],
  stored: StoredUser[],
  adminEmails: string[],
): Account[] {
  const byEmail = new Map<string, Account>();
  for (const u of envUsers) byEmail.set(u.email, { ...u, role: "user", source: "env" });
  for (const u of stored) {
    const email = normalizeEmail(u.email);
    byEmail.set(email, { email, salt: u.salt, hash: u.hash, role: u.role, source: "store" });
  }
  const admins = new Set(adminEmails.map(normalizeEmail));
  return [...byEmail.values()]
    .map((a) => (admins.has(a.email) ? { ...a, role: "admin" as const } : a))
    .sort((a, b) => a.email.localeCompare(b.email));
}

/** ADMIN_EMAIL emails, valid and lowercased (they need not have a login yet). */
export function adminEmailsFrom(value: string | undefined): string[] {
  if (!value) return [];
  return [
    ...new Set(
      value
        .split(/[;,\n]/)
        .map(normalizeEmail)
        .filter(isValidEmail),
    ),
  ];
}

export type DeleteProblem = "self" | "owner" | "env" | "missing" | null;

/** Admins cannot delete themselves, an ADMIN_EMAIL owner or a PANEL_USERS line. */
export function deleteProblem(
  target: Account | undefined,
  actorEmail: string,
  adminEmails: string[],
): DeleteProblem {
  if (!target) return "missing";
  if (target.email === normalizeEmail(actorEmail)) return "self";
  if (adminEmails.includes(target.email)) return "owner";
  if (target.source === "env") return "env";
  return null;
}
