import { createGoogleLogin } from "../src/auth/google.ts";
import { messages } from "../src/auth/messages.ts";
import { en, fa } from "../src/i18n/messages.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createSession } from "../src/auth/session.ts";
import { authApi, staffRole } from "../src/auth/auth-api.ts";
import { apiConfig } from "../src/config/env.ts";

const expiry = (ms) => new Date(Date.now() + ms).toISOString();
const tokens = (role = "courier", changes = {}) => ({
  token: "test-access",
  refreshToken: "test-refresh",
  accessTokenExpiresAt: expiry(600_000),
  refreshTokenExpiresAt: expiry(900_000),
  role,
  userId: "staff-1",
  ...changes,
});
const profile = { id: "staff-1", role: "Courier", name: "امیر" };

function fixture(t, responses, saved, google) {
  const calls = [];
  let raw =
    saved === undefined
      ? null
      : JSON.stringify({ origin: apiConfig.baseUrl, ...saved });
  const vault = {
    read: async () => raw,
    write: async (v) => {
      raw = v;
    },
    clear: async () => {
      raw = null;
    },
  };
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    calls.push({ url, ...opts });
    const result = responses.shift();
    if (typeof result === "function") return result();
    if (result == null) throw new Error("unavailable");
    if (typeof result === "number")
      return new Response(null, { status: result });
    return Response.json(result);
  });
  return {
    session: createSession(vault, authApi, google),
    calls,
    vault,
    read: () => raw,
  };
}

for (const role of ["courier", "support"]) {
  test(
    role + " login validates /me, stores no password and signs out",
    async (t) => {
      const { session, read, calls } = fixture(t, [
        tokens(role.toUpperCase()),
        { userId: "staff-1", userType: role },
      ]);
      await session.restore();
      await session.login("  person  ", "fixture password");
      assert.equal(session.snapshot().user.role, role);
      assert.equal(JSON.parse(read()).role, role);
      assert.equal(read().includes("fixture password"), false);
      assert.equal(calls[0].url, apiConfig.apiBaseUrl + "/auth/login");
      assert.deepEqual(JSON.parse(calls[0].body), {
        emailOrUsername: "person",
        password: "fixture password",
      });
      assert.equal(calls[0].headers.Authorization, undefined);
      assert.equal(calls[1].method, "GET");
      assert.equal(calls[1].headers.Authorization, "Bearer test-access");
      await session.logout();
      assert.equal(read(), null);
      assert.equal(session.snapshot().status, "guest");
    },
  );
}
test("closed role allowlist", () => {
  for (const role of [
    "customer",
    "admin",
    "super_admin",
    "marketer",
    "vendor",
    "courier.admin",
    "support,courier",
    "",
    null,
    undefined,
    ["support"],
  ]) {
    assert.throws(() => staffRole(role), /denied/);
  }
});
test("no storage or /me for a rejected role", async (t) => {
  const { session, read, calls } = fixture(t, [tokens("admin")]);
  await session.restore();
  await session.login("test", "secret");
  assert.equal(session.snapshot().error, "denied");
  assert.equal(read(), null);
  assert.equal(calls.length, 1);
});
for (const [label, me] of Object.entries({
  roleChange: { ...profile, role: "support" },
  conflict: { ...profile, userType: "customer" },
  missing: { id: "staff-1" },
  suspended: { ...profile, isActive: false },
  otherUser: { ...profile, id: "other" },
  forbidden: 403,
}))
  test("restore fails closed on " + label, async (t) => {
    const { session, read } = fixture(t, [me], tokens());
    await session.restore();
    assert.equal(session.snapshot().status, "guest");
    assert.equal(read(), null);
  });
test("refresh rotation before restore and no concurrent refresh", async (t) => {
  const { session, calls, read } = fixture(
    t,
    [tokens("courier", { token: "next", refreshToken: "second" }), profile],
    tokens("courier", { accessTokenExpiresAt: expiry(-1) }),
  );
  await Promise.all([session.restore(), session.restore()]);
  assert.equal(session.snapshot().status, "active");
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, apiConfig.apiBaseUrl + "/auth/refresh");
  assert.equal(calls[0].headers.Authorization, undefined);
  assert.deepEqual(JSON.parse(calls[0].body), { refreshToken: "test-refresh" });
  assert.equal(calls[1].headers.Authorization, "Bearer next");
  assert.equal(JSON.parse(read()).refreshToken, "second");
});
test("empty 401 response allows one refresh only", async (t) => {
  const { session, calls, read } = fixture(t, [401, tokens(), 401], tokens());
  await session.restore();
  assert.equal(calls.length, 3);
  assert.equal(session.snapshot().error, "expired");
  assert.equal(read(), null);
});
test("expired refresh never reaches network", async (t) => {
  const { session, calls, read } = fixture(
    t,
    [],
    tokens("courier", { refreshTokenExpiresAt: expiry(-1000) }),
  );
  await session.restore();
  assert.equal(calls.length, 0);
  assert.equal(read(), null);
});
test("disallow a role change during refresh", async (t) => {
  const { session, read } = fixture(t, [401, tokens("support")], tokens());
  await session.restore();
  assert.equal(session.snapshot().error, "denied");
  assert.equal(read(), null);
});
test("a connectivity failure locks the UI and preserves rotated tokens for retry", async (t) => {
  const { session, read } = fixture(
    t,
    [401, tokens("courier", { refreshToken: "rotated" }), 503, profile],
    tokens(),
  );
  await session.restore();
  assert.equal(session.snapshot().status, "locked");
  assert.equal(JSON.parse(read()).refreshToken, "rotated");
  await session.restore();
  assert.equal(session.snapshot().status, "active");
});
test("logout during rotation prevents session resurrection", async (t) => {
  const deferred = Promise.withResolvers();
  const { session, read } = fixture(
    t,
    [() => deferred.promise],
    tokens("courier", { accessTokenExpiresAt: expiry(-1) }),
  );
  const restoring = session.restore();
  await new Promise((r) => setImmediate(r));
  await session.logout();
  deferred.resolve(Response.json(tokens()));
  await restoring;
  assert.equal(session.snapshot().status, "guest");
  assert.equal(read(), null);
});
test("failed token persistence cannot enter protected routes", async (t) => {
  const { session, vault } = fixture(t, [tokens(), profile]);
  vault.write = async () => {
    throw Error();
  };
  await session.restore();
  await session.login("test", "secret");
  assert.equal(session.snapshot().error, "storage");
});
test("malformed auth and empty 401 do not leak credentials", async (t) => {
  const { session, read } = fixture(t, [{}, 401]);
  await session.restore();
  await session.login("test", "secret");
  assert.equal(session.snapshot().error, "invalid");
  await session.login("test", "secret");
  assert.equal(session.snapshot().error, "rejected");
  assert.equal(read(), null);
});
test("do not use a different API origin's stored tokens", async (t) => {
  const { session, calls, read } = fixture(t, [], {
    ...tokens(),
    origin: "https://staging.example.org",
  });
  await session.restore();
  assert.equal(read(), null);
  assert.equal(calls.length, 0);
});
test("password recovery accepts valid email only and discards response secrets", async (t) => {
  const { calls } = fixture(t, [{ message: "ok", resetToken: "fixture-only" }]);
  await assert.rejects(authApi.forgotPassword("invalid"));
  assert.equal(await authApi.forgotPassword("user@example.org"), undefined);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers.Authorization, undefined);
});
test("a conflicting profile cannot persist initial credentials", async (t) => {
  const { session, read } = fixture(t, [
    tokens(),
    { ...profile, role: "support" },
  ]);
  await session.restore();
  await session.login("person", "example");
  assert.equal(session.snapshot().error, "denied");
  assert.equal(read(), null);
});
test("an interrupted sign-out never exposes a workspace", async (t) => {
  const { session, vault } = fixture(t, [profile], tokens());
  await session.restore();
  const clear = vault.clear;
  vault.clear = async () => {
    throw new Error("storage unavailable");
  };
  await session.logout();
  assert.deepEqual(session.snapshot(), { status: "locked", error: "storage" });
  vault.clear = clear;
  await session.logout();
  assert.equal(session.snapshot().status, "guest");
});
test("a rejected refresh signs out without retrying", async (t) => {
  const { session, read, calls } = fixture(t, [401, 401], tokens());
  await session.restore();
  assert.equal(calls.length, 2);
  assert.equal(session.snapshot().status, "guest");
  assert.equal(read(), null);
});
test("an invalid expiry fails closed before persisting a token", async (t) => {
  const { session, read, calls } = fixture(t, [
    tokens("courier", { accessTokenExpiresAt: "yesterday" }),
  ]);
  await session.restore();
  await session.login("person", "example");
  assert.equal(calls.length, 1);
  assert.equal(session.snapshot().status, "guest");
  assert.equal(read(), null);
});

test("courier calls are restricted to the active courier and API scope", async (t) => {
  for (const role of ["courier", "support"]) {
    const { session, calls } = fixture(t, [tokens(role), { ...profile, role }]);
    const read = () => session.courierRequest(profile.id, "courier/dashboard");
    await assert.rejects(read(), /denied/);
    await session.restore();
    await session.login("test", "secret");
    if (role === "support") await assert.rejects(read(), /denied/);
    await assert.rejects(
      session.courierRequest("other", "courier/profile"),
      /denied/,
    );
    await assert.rejects(
      session.courierRequest(profile.id, "admin/users"),
      /denied/,
    );
    await session.logout();
    await assert.rejects(read(), /denied/);
    assert.equal(calls.length, 2);
    t.mock.restoreAll();
  }
});
test("courier writes are not replayed after authorization expires", async (t) => {
  const { session, calls } = fixture(t, [
    tokens(),
    profile,
    401,
    401,
    tokens("courier", { token: "rotated" }),
    profile,
  ]);
  await session.restore();
  await session.login("test", "secret");
  await assert.rejects(
    session.courierRequest(profile.id, "courier/presence", {
      method: "PUT",
      body: { online: false, onDuty: false },
    }),
    /expired/,
  );
  assert.equal(calls.filter((c) => c.method === "PUT").length, 1);
  assert.equal(calls[2].headers.Authorization, "Bearer test-access");
  assert.equal(calls.at(-1).headers.Authorization, "Bearer rotated");
});

test("the courier inbox grant excludes other user endpoints and support sessions", async (t) => {
  for (const role of ["courier", "support"]) {
    const { session, calls } = fixture(t, [tokens(role), { ...profile, role }]);
    await session.restore();
    await session.login("test", "secret");
    for (const [path, method] of [
      ["user/profile", "GET"],
      ["user/notifications/settings", "GET"],
      ["user/notifications", "DELETE"],
      ["user/notifications/read-all", "DELETE"],
      ["user/notifications", "POST"],
      ["courier/profile", "DELETE"],
    ]) {
      await assert.rejects(
        session.courierRequest(profile.id, path, { method }),
        /denied/,
      );
    }
    assert.equal(calls.length, 2);
    await assert.rejects(
      session.courierRequest(profile.id, "user/notifications"),
      role === "courier" ? /network/ : /denied/,
    );
    assert.equal(calls.length, role === "courier" ? 3 : 2);
    await session.logout();
    t.mock.restoreAll();
  }
});

test("support grant accepts only the two support GETs for the active identity", async (t) => {
  const role = "support";
  const { session, calls } = fixture(t, [
    tokens(role),
    { ...profile, role },
    [],
    [],
  ]);
  const send = (path, options) =>
    session.supportRequest(profile.id, path, options);
  await assert.rejects(send("support/orders"), /denied/);
  await session.restore();
  await session.login("test", "secret");
  for (const path of [
    "admin/tickets",
    "admin/users",
    "support/orders/1",
    "support/tickets",
    "courier/profile",
    "support/orders?role=admin",
  ]) {
    await assert.rejects(send(path), /denied/);
  }
  for (const opts of [
    { method: "PUT" },
    { method: "POST" },
    { method: "DELETE" },
    { body: { status: "test" } },
  ]) {
    await assert.rejects(send("support/orders", opts), /denied/);
  }
  await assert.rejects(
    session.supportRequest("other", "support/users"),
    /denied/,
  );
  assert.equal(calls.length, 2);
  await send("support/orders");
  await send("support/users", { query: { role: "vendor" } });
  assert.equal(calls.length, 4);
  assert.equal(
    calls[3].url,
    apiConfig.apiBaseUrl + "/support/users?role=vendor",
  );
  for (const call of calls.slice(2)) {
    assert.equal(call.method, "GET");
    assert.equal(call.headers.Authorization, "Bearer test-access");
    assert.equal(call.body, undefined);
  }
  await session.logout();
  await assert.rejects(send("support/users"), /denied/);
});
test("a courier cannot read support lists", async (t) => {
  const { session, calls } = fixture(t, [tokens(), profile]);
  await session.restore();
  await session.login("test", "secret");
  await assert.rejects(
    session.supportRequest(profile.id, "support/orders"),
    /denied/,
  );
  assert.equal(calls.length, 2);
});
test("support reads can revalidate and rotate once without widening the role", async (t) => {
  const role = "support";
  const me = { ...profile, role };
  const { session, calls } = fixture(t, [
    tokens(role),
    me,
    401,
    401,
    tokens(role, { token: "renewed" }),
    me,
    [],
  ]);
  await session.restore();
  await session.login("test", "secret");
  await session.supportRequest(profile.id, "support/orders");
  assert.equal(calls.at(-1).headers.Authorization, "Bearer renewed");
  assert.equal(
    calls.filter((c) => c.url.endsWith("/support/orders")).length,
    2,
  );
});

test("sign-out aborts unfinished reads and writes, including across same-user sign-in", async (t) => {
  const result = Promise.withResolvers();
  const { session, calls } = fixture(t, [
    tokens(),
    profile,
    () => result.promise,
    () => result.promise,
    tokens(),
    profile,
  ]);
  await session.restore();
  await session.login("test", "secret");
  const read = session.courierRequest(profile.id, "courier/dashboard");
  const write = session.courierRequest(profile.id, "courier/vehicle", {
    method: "PUT",
    body: { vehicleType: "test" },
  });
  await session.logout();
  assert.ok(calls[2].signal.aborted && calls[3].signal.aborted);
  await session.login("test", "secret");
  result.resolve(new Response(null, { status: 401 }));
  await Promise.all([assert.rejects(read), assert.rejects(write)]);
  assert.equal(session.snapshot().status, "active");
  assert.equal(calls.length, 6);
});
test("a revoked local session cannot be restored after a failed vault clear", async (t) => {
  const { session, vault, calls } = fixture(t, [profile, profile], tokens());
  await session.restore();
  vault.clear = async () => {
    throw new Error("blocked");
  };
  await session.logout();
  await session.restore();
  assert.equal(session.snapshot().status, "locked");
  assert.equal(calls.length, 1);
});
test("a changed saved identity or role cannot switch the active session", async (t) => {
  const { session, vault, calls } = fixture(t, [profile], tokens());
  await session.restore();
  await vault.write(
    JSON.stringify({ ...tokens("support"), origin: apiConfig.baseUrl }),
  );
  await session.restore();
  assert.deepEqual(session.snapshot(), { status: "guest", error: "denied" });
  assert.equal(calls.length, 1);
});
test("expired sessions lock offline without contacting the backend", async (t) => {
  const { session, calls } = fixture(t, [profile], tokens());
  await session.restore();
  const { expiresAt } = session.snapshot();
  t.mock.method(Date, "now", () => expiresAt + 1);
  session.expireOffline();
  assert.deepEqual(session.snapshot(), { status: "locked", error: "network" });
  assert.equal(calls.length, 1);
});
test("a cancelled 401 cannot trigger token rotation", async (t) => {
  const deferred = Promise.withResolvers();
  const { session, calls } = fixture(
    t,
    [profile, () => deferred.promise],
    tokens(),
  );
  await session.restore();
  const controller = new AbortController();
  const read = session.courierRequest(profile.id, "courier/profile", {
    signal: controller.signal,
  });
  controller.abort();
  assert.equal(calls.at(-1).signal.aborted, true);
  deferred.resolve(new Response(null, { status: 401 }));
  await assert.rejects(read);
  assert.equal(calls.length, 2);
});
test("an offline lock discards a pending refresh even if transport ignores abort", async (t) => {
  const result = Promise.withResolvers();
  const started = Promise.withResolvers();
  const { session, calls } = fixture(
    t,
    [
      profile,
      () => {
        started.resolve();
        return result.promise;
      },
    ],
    tokens("courier", { accessTokenExpiresAt: expiry(90_000) }),
  );
  await session.restore();
  const { checkAt, expiresAt } = session.snapshot();
  assert.equal(checkAt, expiresAt - 15_000);
  let now = checkAt;
  t.mock.method(Date, "now", () => now);
  const pending = session.restore();
  await started.promise;
  assert.ok(calls.at(-1).url.endsWith("/auth/refresh"));
  now = expiresAt;
  session.expireOffline();
  assert.ok(calls.at(-1).signal.aborted);
  result.resolve(Response.json(tokens()));
  await pending;
  assert.deepEqual(session.snapshot(), { status: "locked", error: "network" });
  assert.equal(calls.length, 2);
});

const staffClientId = "123-staff.apps.googleusercontent.com";
const webClientId = "123-shopper.apps.googleusercontent.com";
const config = {
  enabled: true,
  staffClientId,
  webClientId,
  acceptedClientIds: [staffClientId, webClientId],
};
const sampleToken = (aud) =>
  "header." +
  Buffer.from(JSON.stringify({ aud })).toString("base64url") +
  ".signature";
const googleToken = sampleToken(staffClientId);

function picker(
  t,
  result = async () => ({
    type: "success",
    data: { idToken: "  " + googleToken + "  " },
  }),
) {
  const sdk = {
    configure: t.mock.fn(),
    checkPlayServices: t.mock.fn(async () => {}),
    presentExplicitSignIn: t.mock.fn(result),
    signOut: t.mock.fn(async () => {}),
  };
  return { sdk, google: createGoogleLogin(async () => sdk) };
}

test("disabled, missing, unaccepted or customer client IDs stop before the picker", async (t) => {
  for (const change of [
    { enabled: false },
    { staffClientId: null },
    { acceptedClientIds: [webClientId] },
    { staffClientId: webClientId },
  ]) {
    const { sdk, google } = picker(t);
    const { session, calls, read } = fixture(
      t,
      [{ ...config, ...change }],
      undefined,
      google,
    );
    await session.restore();
    await session.loginWithGoogle();
    assert.equal(session.snapshot().error, "googleUnavailable");
    assert.equal(sdk.configure.mock.callCount(), 0);
    assert.equal(calls.length, 1);
    assert.equal(read(), null);
    t.mock.restoreAll();
  }
});

for (const role of ["courier", "support"]) {
  test(
    role +
      " Google exchange requires /me before saving and uses normal session rotation",
    async (t) => {
      const { sdk, google } = picker(t);
      const me = { id: "staff-1", role, isActive: true };
      const { session, read, calls } = fixture(
        t,
        [
          config,
          tokens(role, {
            accessTokenExpiresAt: expiry(10000),
            idToken: googleToken,
          }),
          () => {
            assert.equal(read(), null);
            return Response.json(me);
          },
          tokens(role, { token: "rotated" }),
          me,
        ],
        undefined,
        google,
      );
      await session.restore();
      await Promise.all([
        session.loginWithGoogle(),
        session.loginWithGoogle(),
        session.login("ignored", "ignored"),
      ]);
      assert.equal(session.snapshot().user.role, role);
      assert.deepEqual(sdk.configure.mock.calls[0].arguments, [
        { webClientId: staffClientId },
      ]);
      assert.equal(sdk.checkPlayServices.mock.callCount(), 1);
      assert.equal(sdk.signOut.mock.callCount(), 1);
      assert.equal(calls[0].method, "GET");
      assert.equal(calls[1].method, "POST");
      assert.equal(calls[1].headers.Authorization, undefined);
      assert.deepEqual(JSON.parse(calls[1].body), {
        idToken: googleToken,
        platform: "android",
      });
      assert.ok(!read().includes(googleToken));
      await session.restore();
      assert.equal(JSON.parse(read()).token, "rotated");
      assert.deepEqual(
        calls.map((c) => new URL(c.url).pathname),
        [
          "/api/auth/google/config",
          "/api/auth/google",
          "/api/auth/me",
          "/api/auth/refresh",
          "/api/auth/me",
        ],
      );
      assert.equal(calls[4].headers.Authorization, "Bearer rotated");
      await session.logout();
      assert.equal(read(), null);
    },
  );
}

test("Google rejects customers, admins, mismatched and inactive staff", async (t) => {
  for (const [role, me] of [
    ["customer"],
    ["admin"],
    ["courier", { ...profile, isActive: false }],
    ["support", profile],
    ["courier", { ...profile, id: "another" }],
  ]) {
    const { google } = picker(t);
    const { session, read, calls } = fixture(
      t,
      [config, tokens(role), me],
      undefined,
      google,
    );
    await session.restore();
    await session.loginWithGoogle();
    assert.equal(session.snapshot().error, "denied");
    assert.equal(read(), null);
    assert.equal(calls.length, me ? 3 : 2);
    t.mock.restoreAll();
  }
});

test("cancelled picker, wrong audience, missing token and unavailable Play services never trigger a POST", async (t) => {
  for (const [result, error] of [
    [
      async () => ({
        type: "success",
        data: { idToken: sampleToken(webClientId) },
      }),
      "google",
    ],
    [async () => ({ type: "cancelled" }), undefined],
    [
      async () => {
        throw { code: "SIGN_IN_CANCELLED" };
      },
      undefined,
    ],
    [async () => ({ type: "success", data: { idToken: " " } }), "google"],
    [
      async () => {
        throw { code: "PLAY_SERVICES_NOT_AVAILABLE" };
      },
      "playServices",
    ],
  ]) {
    const { google } = picker(t, result);
    const { session, read, calls } = fixture(t, [config], undefined, google);
    await session.restore();
    await session.loginWithGoogle();
    assert.equal(session.snapshot().status, "guest");
    assert.equal(session.snapshot().error, error);
    assert.equal(calls.length, 1);
    assert.equal(read(), null);
    t.mock.restoreAll();
  }
});

test("logout aborts a pending Google exchange and ignores its late credentials", async (t) => {
  const started = Promise.withResolvers(),
    response = Promise.withResolvers();
  const { google } = picker(t);
  const { session, read, calls } = fixture(
    t,
    [
      config,
      () => {
        started.resolve();
        return response.promise;
      },
    ],
    undefined,
    google,
  );
  await session.restore();
  const login = session.loginWithGoogle();
  await started.promise;
  await session.logout();
  assert.equal(calls[1].signal.aborted, true);
  response.resolve(Response.json(tokens()));
  await login;
  assert.equal(session.snapshot().status, "guest");
  assert.equal(read(), null);
  assert.equal(calls.length, 2);
});

// The deployed schema leaves code open. These are synthetic cases exercising
// the failure categories and forward-compatible fallback.
test("Google failures use local copy and never leak server messages or retry for registration", async (t) => {
  for (const [status, suffix, error] of [
    [400, "ROLE_HINT_REQUIRED", "googleExisting"],
    [401, "EMAIL_NOT_VERIFIED", "googleUnverified"],
    [403, "ROLE_NOT_ALLOWED", "denied"],
    [403, "ACCOUNT_DISABLED", "googleInactive"],
    [409, "LINK_CONFLICT", "googleConflict"],
    [400, "CLIENT_INVALID", "googleUnavailable"],
    [401, "UNKNOWN", "google"],
    [200, "UNKNOWN", "google"],
  ]) {
    const { google } = picker(t);
    const { session, calls, read } = fixture(
      t,
      [
        config,
        () =>
          Response.json(
            { error: true, code: "STAFF_GOOGLE_" + suffix, message: "private" },
            { status },
          ),
      ],
      undefined,
      google,
    );
    await session.restore();
    await session.loginWithGoogle();
    assert.deepEqual(session.snapshot(), { status: "guest", error });
    assert.ok(en[messages[error]] && fa[messages[error]]);
    assert.equal(calls.length, 2);
    assert.equal(read(), null);
    t.mock.restoreAll();
  }
});
