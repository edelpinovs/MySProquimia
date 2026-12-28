import {
  adminEmailsFrom,
  mergeAccounts,
  MIN_SETUP_CODE,
  randomToken,
  type Account,
} from "@/lib/auth/accounts";
import { parseUsers } from "@/lib/auth/session";
import { storeFromEnv, type StoredUser, type UserStore } from "@/lib/auth/store";

export interface AuthState {
  accounts: Account[];
  /** ADMIN_EMAIL: owners, always admins, cannot be deleted from the panel. */
  owners: string[];
  secret: string | null;
  ready: boolean;
  store: UserStore | null;
  storeError: boolean;
  /** The first-access page can create the first admin. */
  setupOpen: boolean;
}

/** Reads users and settings on each request (env + store). */
export async function loadAuth(
  env: Record<string, string | undefined> = process.env,
): Promise<AuthState> {
  const store = storeFromEnv(env);
  const owners = adminEmailsFrom(env.ADMIN_EMAIL);
  let stored: StoredUser[] = [];
  let storeError = false;
  let setupDone = false;
  if (store) {
    try {
      [stored, setupDone] = await Promise.all([store.list(), store.setupDone()]);
    } catch {
      storeError = true;
    }
  }
  const accounts = mergeAccounts(parseUsers(env.PANEL_USERS), stored, owners);

  let secret = env.SESSION_SECRET && env.SESSION_SECRET.length >= 32 ? env.SESSION_SECRET : null;
  if (!secret && store && !storeError) {
    try {
      secret = await store.secret(() => randomToken(48));
    } catch {
      storeError = true;
    }
  }

  const setupOpen =
    Boolean(store) &&
    !storeError &&
    !setupDone &&
    owners.length > 0 &&
    (env.SETUP_CODE?.length ?? 0) >= MIN_SETUP_CODE &&
    !stored.some((u) => u.role === "admin");

  return {
    accounts,
    owners,
    secret,
    ready: accounts.length > 0 && Boolean(secret),
    store,
    storeError,
    setupOpen,
  };
}
