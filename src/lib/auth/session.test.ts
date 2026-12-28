import { describe, expect, it } from "vitest";
import {
  authenticate,
  constantTimeEqual,
  createSessionToken,
  hashPassword,
  parseUsers,
  isAdmin,
  parseAdmins,
  readAuthConfig,
  verifySessionToken,
  type PanelUser,
} from "./session";

const secret = "s".repeat(40);
const salt = "0123456789abcdef0123";

async function user(email: string, password: string): Promise<PanelUser> {
  return { email, salt, hash: await hashPassword(password, salt) };
}

describe("parseUsers", () => {
  it("reads valid lines and skips bad ones", async () => {
    const u = await user("ana@example.com", "una clave larga");
    const users = parseUsers(
      ` ANA@example.com:${u.salt}:${u.hash} ;bad-line;nomail:${salt}:${u.hash}\nx@y.z:short:${u.hash};a@b.c:${salt}:short`,
    );
    expect(users).toEqual([{ email: "ana@example.com", salt, hash: u.hash }]);
    expect(parseUsers(undefined)).toEqual([]);
  });
});

describe("authenticate", () => {
  it("accepts the right email and password only", async () => {
    const users = [await user("ana@example.com", "una clave larga")];
    expect(await authenticate(users, " Ana@Example.com ", "una clave larga")).toBe(
      "ana@example.com",
    );
    expect(await authenticate(users, "ana@example.com", "otra clave")).toBeNull();
    expect(await authenticate(users, "otro@example.com", "una clave larga")).toBeNull();
    expect(await authenticate(users, "ana@example.com", "")).toBeNull();
  });
});

describe("session token", () => {
  it("verifies a fresh token and rejects expired, tampered or removed users", async () => {
    const users = [await user("ana@example.com", "una clave larga")];
    const token = await createSessionToken(secret, "ana@example.com", 1000, 60);
    expect(await verifySessionToken(token, secret, users, 1001)).toBe("ana@example.com");
    expect(await verifySessionToken(token, secret, users, 1060)).toBeNull();
    expect(await verifySessionToken(token, "x".repeat(40), users, 1001)).toBeNull();
    expect(await verifySessionToken(token, secret, [], 1001)).toBeNull();
    expect(
      await verifySessionToken(token.replace(/\.\d+\./, ".999999."), secret, users, 1001),
    ).toBeNull();
    expect(await verifySessionToken(`${token}x`, secret, users, 1001)).toBeNull();
    expect(await verifySessionToken("garbage", secret, users, 1001)).toBeNull();
    expect(await verifySessionToken(undefined, secret, users, 1001)).toBeNull();
    expect(await verifySessionToken(token, undefined, users, 1001)).toBeNull();
  });
});

describe("helpers", () => {
  it("compares strings of different lengths", () => {
    expect(constantTimeEqual("abc", "abc")).toBe(true);
    expect(constantTimeEqual("abc", "abcd")).toBe(false);
  });
  it("readAuthConfig needs users and a long secret", async () => {
    const u = await user("ana@example.com", "una clave larga");
    const line = `${u.email}:${u.salt}:${u.hash}`;
    expect(readAuthConfig({}).ready).toBe(false);
    expect(readAuthConfig({ PANEL_USERS: line, SESSION_SECRET: "short" }).ready).toBe(false);
    expect(readAuthConfig({ PANEL_USERS: line, SESSION_SECRET: secret }).ready).toBe(true);
  });
  it("readAuthConfig reads admins that also have a login", async () => {
    const u = await user("ana@example.com", "una clave larga");
    const line = `${u.email}:${u.salt}:${u.hash}`;
    const config = readAuthConfig({
      PANEL_USERS: line,
      SESSION_SECRET: secret,
      ADMIN_EMAIL: " Ana@Example.com ; otro@example.com",
    });
    expect(config.admins).toEqual(["ana@example.com"]);
    expect(readAuthConfig({ PANEL_USERS: line, SESSION_SECRET: secret }).admins).toEqual([]);
  });
});

describe("admins", () => {
  const users = [
    { email: "ana@example.com", salt: "s", hash: "h" },
    { email: "luis@example.com", salt: "s", hash: "h" },
  ];

  it("accepts several emails, ignores unknown ones and duplicates", () => {
    expect(parseAdmins("ana@example.com,LUIS@example.com;ana@example.com", users)).toEqual([
      "ana@example.com",
      "luis@example.com",
    ]);
    expect(parseAdmins("nadie@example.com; no-es-correo", users)).toEqual([]);
    expect(parseAdmins(undefined, users)).toEqual([]);
    expect(parseAdmins("", users)).toEqual([]);
  });

  it("checks whether a signed-in email is an admin", () => {
    expect(isAdmin("Ana@example.com", ["ana@example.com"])).toBe(true);
    expect(isAdmin("luis@example.com", ["ana@example.com"])).toBe(false);
    expect(isAdmin(null, ["ana@example.com"])).toBe(false);
  });
});
