import {
  request,
  StaffError,
  type Failure,
  type Operation,
} from "../api/http.ts";
import type { GoogleLogin } from "./google.ts";
import { allowed } from "./access.ts";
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

type Login = (signal: AbortSignal) => Promise<Credentials | null>;

export function createSession(
  vault: Vault,
  api = authApi,
  google: GoogleLogin = null,
) {
  let state: Session = { status: "checking" };
  const listeners = new Set<() => void>();
  let version = 0;
  let access: string | undefined;
  let pending: Promise<void> | undefined;
  let verifying: AbortController | undefined;
  let lifetime = new AbortController();
  let clearing = false;
  let writes = Promise.resolve();

  function publish(next: Session) {
    if (next.status !== "active") {
      access = undefined;
      lifetime.abort();
      lifetime = new AbortController();
    }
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
    clearing = true;
    verifying?.abort();
    publish({ status: "checking" });
    try {
      await persist(null);
      if (current === version) {
        clearing = false;
        publish({ status: "guest", error });
      }
    } catch {
      if (current === version) publish({ status: "locked", error: "storage" });
    }
  }

  async function verify(current: number, signal: AbortSignal, login?: Login) {
    const valid = () => current === version;
    try {
      let tokens: Credentials;
      if (login) {
        const result = await login(signal);
        if (!result) {
          if (valid()) publish({ status: "guest" });
          return;
        }
        tokens = result;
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
        if (
          state.status === "active" &&
          (tokens.userId !== state.user.id || tokens.role !== state.user.role)
        )
          throw new StaffError("denied");
      }
      if (!valid()) return;
      const refresh = async () => {
        tokens = await api.refresh(tokens, signal);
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
        user = await api.me(tokens, signal);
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
        user = await api.me(tokens, signal);
      }
      if (!valid()) return;
      if (login) await persist(tokens);
      if (!valid()) return;
      const expires = Math.min(
        Date.parse(tokens.accessTokenExpiresAt),
        Date.parse(tokens.refreshTokenExpiresAt),
      );
      const now = Date.now();
      if (expires <= now) throw new StaffError("expired");
      access = tokens.token;
      publish({
        status: "active",
        user,
        // Enter the refresh window before expiry without looping on short tokens.
        checkAt: Math.min(
          expires - now > 15_000 ? expires - 15_000 : expires,
          now + 300_000,
        ),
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

  function run(login?: Login) {
    if (clearing) return Promise.resolve();
    if (pending) return pending;
    const current = ++version;
    if (login) publish({ status: "signingIn" });
    else if (state.status !== "active" || state.expiresAt <= Date.now())
      publish({ status: "checking" });
    verifying = new AbortController();
    const operation = verify(current, verifying.signal, login).finally(() => {
      if (pending === operation) {
        pending = undefined;
        verifying = undefined;
      }
    });
    pending = operation;
    return operation;
  }

  async function authenticated(
    role: Staff["role"],
    userId: string,
    path: string,
    options: Operation,
  ) {
    const sessionSignal = lifetime.signal;
    const authorized = () =>
      !sessionSignal.aborted &&
      !options.signal?.aborted &&
      state.status === "active" &&
      state.user.id === userId &&
      state.user.role === role &&
      state.expiresAt > Date.now();
    if (!allowed(role, path, options) || !authorized() || !access)
      throw new StaffError("denied");
    const bearer = access;
    try {
      const response = await request(path, {
        ...options,
        bearer,
        sessionSignal,
      });
      if (!authorized()) throw new StaffError("denied");
      return response;
    } catch (error) {
      // Reconfirm through /auth/me and the existing single-flight rotation.
      // Never replay a delivery command after any failure.
      if (
        error instanceof StaffError &&
        error.code === "expired" &&
        authorized()
      ) {
        if (access === bearer) await run();
        if (
          authorized() &&
          access &&
          bearer !== access &&
          !options.body &&
          (!options.method || options.method === "GET")
        ) {
          const result = await request(path, {
            ...options,
            bearer: access,
            sessionSignal,
          });
          if (!authorized()) throw new StaffError("denied");
          return result;
        }
      }
      throw error;
    }
  }

  return {
    supportRequest: (userId: string, path: string, options: Operation = {}) =>
      authenticated("support", userId, path, options),
    courierRequest: (userId: string, path: string, options: Operation = {}) =>
      authenticated("courier", userId, path, options),
    expireOffline() {
      if (state.status === "active" && state.expiresAt <= Date.now()) {
        version++;
        pending = undefined;
        verifying?.abort();
        publish({ status: "locked", error: "network" });
      }
    },
    snapshot: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    login(identifier: string, password: string) {
      if (state.status !== "guest") return Promise.resolve();
      return run((signal) => api.login(identifier, password, signal));
    },
    googleAvailable: google !== null,
    loginWithGoogle() {
      if (state.status !== "guest" || !google) return Promise.resolve();
      return run(google);
    },
    restore: () => run(),
    logout: () => logout(),
  };
}
