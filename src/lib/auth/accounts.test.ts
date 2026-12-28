import { describe, expect, it } from "vitest";
import {
  adminEmailsFrom,
  checkPassword,
  deleteProblem,
  isValidEmail,
  makeUser,
  mergeAccounts,
  randomToken,
  type Account,
} from "./accounts";
import { authenticate } from "./session";

describe("accounts", () => {
  it("validates emails", () => {
    expect(isValidEmail("ana@example.com")).toBe(true);
    expect(isValidEmail("ana@example")).toBe(false);
    expect(isValidEmail("ana:x@example.com")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });

  it("checks password length and repetition", () => {
    expect(checkPassword("corta")).toBe("short");
    expect(checkPassword("una clave larga")).toBeNull();
    expect(checkPassword("una clave larga", "otra clave larga")).toBe("mismatch");
    expect(checkPassword("una clave larga", "una clave larga")).toBeNull();
  });

  it("makes random tokens", () => {
    expect(randomToken()).not.toBe(randomToken());
    expect(randomToken(48).length).toBeGreaterThanOrEqual(64);
  });

  it("makes a user that can sign in", async () => {
    const user = await makeUser(" Ana@Example.com ", "una clave larga", "admin", new Date(0));
    expect(user).toMatchObject({
      email: "ana@example.com",
      role: "admin",
      createdAt: "1970-01-01T00:00:00.000Z",
    });
    const accounts: Account[] = [{ ...user, source: "store" }];
    expect(await authenticate(accounts, "ana@example.com", "una clave larga")).toBe(
      "ana@example.com",
    );
    expect(await authenticate(accounts, "ana@example.com", "otra clave")).toBeNull();
  });

  it("reads ADMIN_EMAIL", () => {
    expect(adminEmailsFrom(" Ana@Example.com ; luis@example.com,ana@example.com, nada")).toEqual([
      "ana@example.com",
      "luis@example.com",
    ]);
    expect(adminEmailsFrom(undefined)).toEqual([]);
  });

  it("merges env and stored users, stored wins and owners are admins", () => {
    const env = [
      { email: "ana@example.com", salt: "e", hash: "e" },
      { email: "luis@example.com", salt: "e", hash: "e" },
    ];
    const stored = [
      { email: "ana@example.com", salt: "s", hash: "s", role: "user" as const, createdAt: "" },
      { email: "Bea@example.com", salt: "s", hash: "s", role: "admin" as const, createdAt: "" },
    ];
    expect(mergeAccounts(env, stored, ["luis@example.com"])).toEqual([
      { email: "ana@example.com", salt: "s", hash: "s", role: "user", source: "store" },
      { email: "bea@example.com", salt: "s", hash: "s", role: "admin", source: "store" },
      { email: "luis@example.com", salt: "e", hash: "e", role: "admin", source: "env" },
    ]);
  });

  it("says who can be deleted", () => {
    const a = (email: string, source: Account["source"] = "store"): Account => ({
      email,
      salt: "s",
      hash: "h",
      role: "user",
      source,
    });
    expect(deleteProblem(undefined, "yo@example.com", [])).toBe("missing");
    expect(deleteProblem(a("yo@example.com"), "Yo@example.com", [])).toBe("self");
    expect(deleteProblem(a("jefe@example.com"), "yo@example.com", ["jefe@example.com"])).toBe(
      "owner",
    );
    expect(deleteProblem(a("env@example.com", "env"), "yo@example.com", [])).toBe("env");
    expect(deleteProblem(a("ana@example.com"), "yo@example.com", [])).toBeNull();
  });
});
