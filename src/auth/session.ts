import { StaffError, type Failure } from "../api/http.ts";
import { apiConfig } from "../config/env.ts";
import {
  authApi,
  decodeSession,
  type Credentials,
  type Staff,
} from "./auth-api.ts";

export interface Vault {
  read(): Promise<string | null>;
  write(value: string): Promise<void>;
  clear(): Promise<void>;
}

export type Session =
  | { status: "checking" | "signingIn" }
  | { status: "guest"; error?: Failure }
  | { status: "locked"; error: Failure }
  | { status: "active"; user: Staff; checkAt: number; expiresAt: number };

export function createSession(vault: Vault, api = authApi) {
  let state: Session = { status: "checking" };
  const listeners = new Set<() => void>();
  let version = 0;
  let pending: Promise<void> | undefined;
  let writes = Promise.resolve();

  function publish(next: Session) {
    state = next;
    listeners.forEach((listener) => listener());
  }

  // Serialize deletion after a write even if sign-out races a rotating refresh.
  function persist(value: Credentials | null) {
    const op = writes.then(() =>
      value
        ? vault.write(JSON.stringify({ ...value, origin: apiConfig.baseUrl }))
        : vault.clear(),
    );
    writes = op.catch(() => undefined);
    return op.catch(() => {
      throw new StaffError("storage");
    });
  }

  async function logout(error?: Failure) {
    const current = ++version;
    pending = undefined;
    publish({ status: "checking" });
    try {
      await persist(null);
      if (current === version) publish({ status: "guest", error });
    } catch {
      if (current === version) publish({ status: "locked", error: "storage" });
    }
  }

  async function verify(current: number, login?: [string, string]) {
    const valid = () => current === version;
    try {
      let tokens: Credentials;
      if (login) {
        tokens = await api.login(...login);
      } else {
        await writes;
        const raw = await vault.read().catch(() => {
          throw new StaffError("storage");
        });
        if (!valid()) return;
        if (raw === null) {
          publish({ status: "guest" });
          return;
        }
        tokens = decodeSession(raw);
      }
      if (!valid()) return;
      const refresh = async () => {
        tokens = await api.refresh(tokens);
        // A rotated refresh token must survive a subsequent network failure on /me.
        if (valid()) await persist(tokens);
      };
      const due =
        !login &&
        Date.parse(tokens.accessTokenExpiresAt) <= Date.now() + 15_000;
      if (due) await refresh();
      if (!valid()) return;
      let user: Staff;
      try {
        user = await api.me(tokens);
      } catch (error) {
        if (
          !valid() ||
          login ||
          due ||
          !(error instanceof StaffError && error.code === "expired")
        )
          throw error;
        await refresh();
        if (!valid()) return;
        user = await api.me(tokens);
      }
      if (!valid()) return;
      if (login) await persist(tokens);
      if (!valid()) return;
      const expires = Math.min(
        Date.parse(tokens.accessTokenExpiresAt),
        Date.parse(tokens.refreshTokenExpiresAt),
      );
      if (expires <= Date.now()) throw new StaffError("expired");
      publish({
        status: "active",
        user,
        checkAt: Math.min(expires, Date.now() + 300_000),
        expiresAt: expires,
      });
    } catch (error) {
      if (!valid()) return;
      const code = error instanceof StaffError ? error.code : "invalid";
      if (
        !login &&
        (code === "network" || code === "limited" || code === "storage")
      ) {
        publish({ status: "locked", error: code });
      } else {
        await logout(code);
      }
    }
  }

  function run(login?: [string, string]) {
    if (pending) return pending;
    const current = ++version;
    if (login) publish({ status: "signingIn" });
    else if (state.status !== "active" || state.expiresAt <= Date.now())
      publish({ status: "checking" });
    const operation = verify(current, login).finally(() => {
      if (pending === operation) pending = undefined;
    });
    pending = operation;
    return operation;
  }

  return {
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    login(identifier: string, password: string) {
      if (state.status !== "guest") return Promise.resolve();
      return run([identifier, password]);
    },
    restore: () => run(),
    logout: () => logout(),
  };
}
