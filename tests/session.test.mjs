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

function fixture(t, responses, saved) {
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
  return { session: createSession(vault), calls, vault, read: () => raw };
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
